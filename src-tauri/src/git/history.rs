// One history session = one streaming `git log` process (see docs/plans/completed/m2-history.md, Design).
// Calls carry an intent `(epoch, seq)`; only a call newer than every call seen so far changes
// the slot, so a late call of an old page or an old action cannot cancel newer work.

use std::collections::{HashSet, VecDeque};
use std::ffi::OsStr;
use std::fs::{File, Metadata};
use std::io::{self, BufRead, BufReader, Read};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStderr, ChildStdout};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use super::process::{Limited, collect_limited, kill_group, spawn_in_group};
use super::runner::{Git, GitOutput, spawn_error};
use crate::error::{AppError, AppResult, ErrorCode};

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub struct SessionId {
    pub epoch: u64,
    pub seq: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Commit {
    pub oid: String,
    pub parents: Vec<String>,
    pub author: String,
    pub time: i64,
    pub subject: String,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub boundary: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CommitPage {
    pub commits: Vec<Commit>,
    pub done: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct HistorySession {
    pub session: SessionId,
    pub oid: String,
}

#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub resolve_timeout: Duration,
    pub page_timeout: Duration,
    pub record_bytes: usize,
    pub queue_records: usize,
    pub queue_bytes: usize,
    pub page_bytes: usize,
    pub max_page: usize,
    pub exit_grace: Duration,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            resolve_timeout: Duration::from_secs(15),
            page_timeout: Duration::from_secs(20),
            record_bytes: 64 << 10,
            queue_records: 2000,
            queue_bytes: 8 << 20,
            page_bytes: 4 << 20,
            max_page: 2000,
            exit_grace: Duration::from_secs(1),
        }
    }
}

const STDERR_KEEP: usize = 64 << 10;
const STDERR_LATE: Duration = Duration::from_millis(200);
const SUPERVISOR_TICK: Duration = Duration::from_millis(20);
const LOG_FORMAT: &str = "--format=tformat:%H%x00%P%x00%aN%x00%at%x00%s";
const RESOLVE_BYTES: usize = 8192;
const SHALLOW_BYTES: u64 = 16 << 20;

pub fn expired() -> AppError {
    AppError::new(
        ErrorCode::HistorySessionExpired,
        "This history list is out of date. Load it again.",
    )
}

fn busy() -> AppError {
    AppError::new(ErrorCode::HistoryBusy, "A page of this history is loading already.")
}

fn too_large() -> AppError {
    AppError::new(
        ErrorCode::OutputTooLarge,
        "A commit in this history is too large to show.",
    )
}

pub(crate) fn changed() -> AppError {
    AppError::new(
        ErrorCode::HistoryChanged,
        "The repository changed while its history was read. Retry.",
    )
}

fn bad_record() -> AppError {
    AppError::new(
        ErrorCode::GitFailed,
        "Git returned a history record in an unknown format.",
    )
}

#[derive(Default)]
struct Inner {
    published: bool,
    cancelled: bool,
    resolving: bool,
    spawned: bool,
    pid: Option<libc::pid_t>,
    child_pid: Option<libc::pid_t>,
    queue: VecDeque<(Commit, usize)>,
    queued_bytes: usize,
    position: usize,
    in_flight: bool,
    producer_waiting: bool,
    stdout_eof: bool,
    stderr: Vec<u8>,
    stderr_closed: bool,
    exit: Option<bool>,
    end: Option<Result<(), AppError>>,
    terminal: Option<AppError>,
    supervisor_done: bool,
}

impl Inner {
    // The end state needs the exit status, the end of stdout and the end (or the give-up) of stderr.
    fn finalize(&mut self) {
        if self.end.is_some() || !self.stdout_eof || !self.stderr_closed {
            return;
        }
        let Some(success) = self.exit else {
            return;
        };
        self.end = Some(if self.cancelled {
            Err(expired())
        } else if !success {
            Err(AppError::new(ErrorCode::GitFailed, "Git cannot list the history.")
                .with_detail(String::from_utf8_lossy(&self.stderr)))
        } else {
            Ok(())
        });
    }
}

struct Session {
    id: SessionId,
    cancel_flag: AtomicBool,
    state: Mutex<Inner>,
    changed: Condvar,
}

impl Session {
    fn new(id: SessionId) -> Self {
        Self {
            id,
            cancel_flag: AtomicBool::new(false),
            state: Mutex::new(Inner::default()),
            changed: Condvar::new(),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.state.lock().unwrap_or_else(|p| p.into_inner())
    }

    fn wait<'a>(&self, g: MutexGuard<'a, Inner>, timeout: Duration) -> MutexGuard<'a, Inner> {
        match self.changed.wait_timeout(g, timeout) {
            Ok((g, _)) => g,
            Err(p) => p.into_inner().0,
        }
    }

    fn cancel_locked(&self, g: &mut Inner) {
        g.cancelled = true;
        g.queue = VecDeque::new();
        g.queued_bytes = 0;
        self.cancel_flag.store(true, Ordering::SeqCst);
        if let Some(pid) = g.pid {
            kill_group(pid);
        }
    }

    // Takes only the short state lock: a waiting page releases it inside `wait`.
    fn cancel(&self) {
        let mut g = self.lock();
        self.cancel_locked(&mut g);
        drop(g);
        self.changed.notify_all();
    }

    // No process of this session is left: the resolve is reaped and the log (if any) too.
    fn finished(g: &Inner) -> bool {
        !g.resolving && (!g.spawned || g.supervisor_done)
    }

    fn fail_locked(&self, g: &mut Inner, err: AppError) {
        if g.end.is_none() {
            g.end = Some(Err(err));
        }
    }

    fn wait_until(&self, limit: Duration, done: impl Fn(&Inner) -> bool) {
        let deadline = Instant::now() + limit;
        let mut g = self.lock();
        while !done(&g) {
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return;
            }
            g = self.wait(g, left);
        }
    }
}

#[derive(Default)]
struct Slot {
    latest: Option<SessionId>,
    session: Option<Arc<Session>>,
    // Cancelled sessions whose processes may still run; kept until they are reaped, so that
    // shutdown can wait for them too.
    retired: Vec<Arc<Session>>,
    shutting_down: bool,
}

impl Slot {
    fn retire(&mut self, session: Arc<Session>) {
        session.cancel();
        self.retired.retain(|s| !Session::finished(&s.lock()));
        self.retired.push(session);
    }
}

// The identity of the shallow file. Git replaces the file with a rename (or removes it), so a
// different device, inode, size or mtime means another file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum FileId {
    Missing,
    Present {
        dev: u64,
        ino: u64,
        size: u64,
        mtime_ns: i128,
    },
}

impl FileId {
    fn of(m: &Metadata) -> Self {
        FileId::Present {
            dev: m.dev(),
            ino: m.ino(),
            size: m.size(),
            mtime_ns: i128::from(m.mtime()) * 1_000_000_000 + i128::from(m.mtime_nsec()),
        }
    }
}

// The shallow file as this session read it. A commit is a boundary when it is listed here and
// Git printed no parents for it; the file must still be the same one at that moment.
pub(crate) struct Shallow {
    path: PathBuf,
    pub(crate) id: FileId,
    oids: HashSet<String>,
}

impl Shallow {
    pub(crate) fn current(&self) -> AppResult<FileId> {
        match std::fs::metadata(&self.path) {
            Ok(m) => Ok(FileId::of(&m)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(FileId::Missing),
            Err(e) => Err(shallow_error(&e)),
        }
    }

    // One snapshot check for many OIDs.
    pub(crate) fn any_of(&self, oids: &[String]) -> AppResult<bool> {
        if self.current()? != self.id {
            return Err(changed());
        }
        Ok(oids.iter().any(|o| self.oids.contains(o)))
    }

    pub(crate) fn boundary(&self, oid: &str) -> AppResult<bool> {
        if self.current()? != self.id {
            return Err(changed());
        }
        Ok(self.oids.contains(oid))
    }
}

fn shallow_error(e: &io::Error) -> AppError {
    AppError::new(ErrorCode::GitFailed, "Cannot read the shallow file of the repository.").with_detail(e.to_string())
}

pub(crate) fn read_shallow(path: PathBuf, #[cfg(test)] opened: impl FnOnce()) -> AppResult<Shallow> {
    let mut file = match File::open(&path) {
        Ok(f) => f,
        Err(e) if e.kind() == io::ErrorKind::NotFound => {
            return Ok(Shallow {
                path,
                id: FileId::Missing,
                oids: HashSet::new(),
            });
        }
        Err(e) => return Err(shallow_error(&e)),
    };
    #[cfg(test)]
    opened();
    let before = FileId::of(&file.metadata().map_err(|e| shallow_error(&e))?);
    let mut bytes = Vec::new();
    (&mut file)
        .take(SHALLOW_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| shallow_error(&e))?;
    if bytes.len() as u64 > SHALLOW_BYTES {
        return Err(AppError::new(
            ErrorCode::OutputTooLarge,
            "The shallow file of the repository is too large.",
        ));
    }
    let after = FileId::of(&file.metadata().map_err(|e| shallow_error(&e))?);
    if before != after {
        return Err(changed());
    }
    let mut oids = HashSet::new();
    for line in bytes.split(|b| *b == b'\n') {
        if line.is_empty() {
            continue;
        }
        if !is_oid(line) {
            return Err(AppError::new(
                ErrorCode::GitFailed,
                "The shallow file of the repository has an unknown format.",
            ));
        }
        oids.insert(String::from_utf8_lossy(line).into_owned());
    }
    Ok(Shallow { path, id: before, oids })
}

#[cfg(test)]
#[derive(Default)]
pub struct Hooks {
    pub before_resolve: Option<Box<dyn Fn(SessionId) + Send + Sync>>,
    pub shallow_opened: Option<Box<dyn Fn(SessionId) + Send + Sync>>,
    pub before_spawn: Option<Box<dyn Fn(SessionId) + Send + Sync>>,
    pub before_publish: Option<Box<dyn Fn(SessionId) + Send + Sync>>,
}

pub struct History {
    epochs: AtomicU64,
    slot: Mutex<Slot>,
    limits: Limits,
    #[cfg(test)]
    hooks: Hooks,
    #[cfg(test)]
    all: Mutex<Vec<Arc<Session>>>,
}

impl Default for History {
    fn default() -> Self {
        Self::new(Limits::default())
    }
}

impl History {
    pub fn new(limits: Limits) -> Self {
        Self {
            epochs: AtomicU64::new(0),
            slot: Mutex::new(Slot::default()),
            limits,
            #[cfg(test)]
            hooks: Hooks::default(),
            #[cfg(test)]
            all: Mutex::default(),
        }
    }

    #[cfg(test)]
    pub fn with_hooks(mut self, hooks: Hooks) -> Self {
        self.hooks = hooks;
        self
    }

    fn slot(&self) -> MutexGuard<'_, Slot> {
        self.slot.lock().unwrap_or_else(|p| p.into_inner())
    }

    // No other effect: a late call from a page that is gone cannot cancel anything.
    pub fn epoch(&self) -> u64 {
        self.epochs.fetch_add(1, Ordering::SeqCst) + 1
    }

    fn claim(slot: &mut Slot, id: SessionId) -> AppResult<()> {
        if slot.shutting_down || slot.latest.is_some_and(|latest| id <= latest) {
            return Err(expired());
        }
        slot.latest = Some(id);
        if let Some(old) = slot.session.take() {
            slot.retire(old);
        }
        Ok(())
    }

    pub fn close(&self, id: SessionId) -> AppResult<()> {
        Self::claim(&mut self.slot(), id)
    }

    pub fn start(&self, git: &Git, id: SessionId, root: &Path, rev: &str) -> AppResult<HistorySession> {
        let session = Arc::new(Session::new(id));
        #[cfg(test)]
        self.all.lock().unwrap().push(session.clone());
        {
            let mut slot = self.slot();
            Self::claim(&mut slot, id)?;
            slot.session = Some(session.clone());
        }
        let result = self.start_owned(git, &session, root, rev);
        if result.is_err() {
            let mut slot = self.slot();
            if slot.session.as_ref().is_some_and(|s| Arc::ptr_eq(s, &session)) {
                slot.session = None;
            }
            slot.retire(session);
        }
        result
    }

    fn start_owned(&self, git: &Git, session: &Arc<Session>, root: &Path, rev: &str) -> AppResult<HistorySession> {
        let id = session.id;
        #[cfg(test)]
        if let Some(hook) = &self.hooks.before_resolve {
            hook(id);
        }
        let (shallow_path, oid) = self.resolve(git, session, root, rev)?;
        let shallow = read_shallow(
            root.join(shallow_path),
            #[cfg(test)]
            || {
                if let Some(hook) = &self.hooks.shallow_opened {
                    hook(id);
                }
            },
        )?;
        #[cfg(test)]
        if let Some(hook) = &self.hooks.before_spawn {
            hook(id);
        }

        {
            let mut g = session.lock();
            if g.cancelled {
                return Err(expired());
            }
            let cmd = git.command(
                root,
                &[
                    "log",
                    "-z",
                    "--topo-order",
                    "--no-show-signature",
                    LOG_FORMAT,
                    &oid,
                    "--",
                ],
            );
            let (child, pid) = spawn_in_group(cmd).map_err(|e| spawn_error(&e, &git.exe))?;
            g.pid = Some(pid);
            g.child_pid = Some(pid);
            g.spawned = true;
            drop(g);
            start_threads(session.clone(), child, shallow, self.limits);
        }

        #[cfg(test)]
        if let Some(hook) = &self.hooks.before_publish {
            hook(id);
        }

        let slot = self.slot();
        let mine = !slot.shutting_down
            && slot.latest == Some(id)
            && slot.session.as_ref().is_some_and(|s| Arc::ptr_eq(s, session));
        let mut g = session.lock();
        if !mine || g.cancelled {
            return Err(expired());
        }
        g.published = true;
        Ok(HistorySession { session: id, oid })
    }

    // Returns the shallow-file path (relative to `root` or absolute) and the commit OID.
    fn resolve(&self, git: &Git, session: &Session, root: &Path, rev: &str) -> AppResult<(PathBuf, String)> {
        let spec = format!("{rev}^{{commit}}");
        let timeout = self.limits.resolve_timeout;
        let cmd = git.command(
            root,
            &[
                "rev-parse",
                "--git-path",
                "shallow",
                "-q",
                "--verify",
                "--end-of-options",
                &spec,
            ],
        );
        // Spawned under the state lock: a cancel before this point spawns nothing, and a cancel
        // after it finds the group in `pid` and kills it at once.
        let (child, pgid) = {
            let mut g = session.lock();
            if g.cancelled {
                return Err(expired());
            }
            let (child, pgid) = spawn_in_group(cmd).map_err(|e| spawn_error(&e, &git.exe))?;
            g.pid = Some(pgid);
            g.resolving = true;
            (child, pgid)
        };
        let collected = collect_limited(child, pgid, timeout, RESOLVE_BYTES, Some(&session.cancel_flag));
        {
            let mut g = session.lock();
            g.pid = None;
            g.resolving = false;
        }
        session.changed.notify_all();
        let out = match collected {
            Ok(c) => GitOutput::from(c),
            Err(Limited::Cancelled) => return Err(expired()),
            Err(e) => return Err(git.limited_error(e, "rev-parse", timeout)),
        };
        match out.status {
            0 => {
                let text = out.stdout.strip_suffix(b"\n").unwrap_or(&out.stdout);
                let lines: Vec<&[u8]> = text.split(|b| *b == b'\n').collect();
                let (Some(path), Some(oid)) = (lines.first(), lines.last()) else {
                    return Err(bad_record());
                };
                if lines.len() != 2 || path.is_empty() || !is_oid(oid) {
                    return Err(bad_record());
                }
                Ok((
                    PathBuf::from(OsStr::from_bytes(path)),
                    String::from_utf8_lossy(oid).into_owned(),
                ))
            }
            1 => Err(AppError::new(
                ErrorCode::RefNotFound,
                format!("The branch {} no longer exists. Refresh.", short_name(rev)),
            )),
            _ => Err(
                AppError::new(ErrorCode::GitFailed, format!("Git cannot read {}.", short_name(rev)))
                    .with_detail(out.stderr),
            ),
        }
    }

    pub fn page(&self, id: SessionId, cursor: usize, limit: usize) -> AppResult<CommitPage> {
        let session = {
            let slot = self.slot();
            match &slot.session {
                Some(s) if s.id == id => s.clone(),
                _ => return Err(expired()),
            }
        };
        let limits = self.limits;
        let limit = limit.clamp(1, limits.max_page);
        let deadline = Instant::now() + limits.page_timeout;

        let mut g = session.lock();
        if let Some(e) = &g.terminal {
            return Err(e.clone());
        }
        if !g.published || g.cancelled {
            return Err(expired());
        }
        if g.in_flight || cursor != g.position {
            return Err(busy());
        }
        g.in_flight = true;

        let mut commits = Vec::new();
        let mut bytes = 0;
        let result = loop {
            if g.cancelled {
                break Err(expired());
            }
            if let Some(Err(e)) = &g.end {
                break Err(e.clone());
            }
            let mut took = false;
            while commits.len() < limit && bytes < limits.page_bytes {
                let Some((c, n)) = g.queue.pop_front() else {
                    break;
                };
                g.queued_bytes -= n;
                bytes += n;
                commits.push(c);
                took = true;
            }
            if took {
                session.changed.notify_all();
            }
            if commits.len() >= limit || bytes >= limits.page_bytes {
                break Ok(false);
            }
            if matches!(g.end, Some(Ok(()))) {
                break Ok(true);
            }
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                break Err(AppError::new(
                    ErrorCode::GitTimeout,
                    format!(
                        "Git did not answer in {} seconds.",
                        limits.page_timeout.as_secs().max(1)
                    ),
                ));
            }
            g = session.wait(g, left);
        };
        g.in_flight = false;
        match result {
            Ok(done) => {
                g.position += commits.len();
                Ok(CommitPage { commits, done })
            }
            Err(e) => {
                if e.code != ErrorCode::HistorySessionExpired {
                    g.terminal = Some(e.clone());
                    session.cancel_locked(&mut g);
                    drop(g);
                    session.changed.notify_all();
                }
                Err(e)
            }
        }
    }

    // Cancels the active, pending and retired sessions and waits, within one budget, until
    // their processes are reaped.
    #[cfg(test)]
    pub fn shutdown(&self) {
        super::slot::shutdown(self);
    }
}

impl super::slot::Shutdown for History {
    // No new sessions; the active one joins the retired ones, and all are cancelled.
    fn cancel_all(&self) {
        let sessions: Vec<Arc<Session>> = {
            let mut slot = self.slot();
            slot.shutting_down = true;
            if let Some(s) = slot.session.take() {
                slot.retired.push(s);
            }
            slot.retired.clone()
        };
        for s in &sessions {
            s.cancel();
        }
    }

    fn wait_until(&self, deadline: Instant) {
        let sessions = self.slot().retired.clone();
        for s in &sessions {
            s.wait_until(deadline.saturating_duration_since(Instant::now()), Session::finished);
        }
    }
}

fn short_name(rev: &str) -> &str {
    ["refs/heads/", "refs/remotes/", "refs/tags/"]
        .iter()
        .find_map(|p| rev.strip_prefix(p))
        .unwrap_or(rev)
}

pub(crate) fn is_oid(s: &[u8]) -> bool {
    (s.len() == 40 || s.len() == 64) && s.iter().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(b))
}

fn start_threads(session: Arc<Session>, mut child: Child, shallow: Shallow, limits: Limits) {
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let s = session.clone();
    std::thread::spawn(move || read_stdout(&s, stdout, &shallow, limits));
    let s = session.clone();
    std::thread::spawn(move || read_stderr(&s, stderr));
    std::thread::spawn(move || supervise(&session, child, limits));
}

fn read_stdout(session: &Session, stdout: Option<ChildStdout>, shallow: &Shallow, limits: Limits) {
    let mut reader = stdout.map(|s| BufReader::with_capacity(64 << 10, s));
    loop {
        let next = match reader.as_mut() {
            Some(r) => read_record(r, limits.record_bytes),
            None => Ok(Next::End),
        };
        // Checked before the record is queued, outside the state lock (one stat per root).
        let next = match next {
            Ok(Next::Record(mut c, size)) if c.parents.is_empty() => shallow.boundary(&c.oid).map(|b| {
                c.boundary = b;
                Next::Record(c, size)
            }),
            other => other,
        };
        let mut g = session.lock();
        match next {
            Ok(Next::Record(commit, size)) => {
                if size > limits.queue_bytes {
                    session.fail_locked(&mut g, too_large());
                }
                while !g.cancelled
                    && g.end.is_none()
                    && (g.queue.len() >= limits.queue_records || g.queued_bytes + size > limits.queue_bytes)
                {
                    g.producer_waiting = true;
                    g = match session.changed.wait(g) {
                        Ok(g) => g,
                        Err(p) => p.into_inner(),
                    };
                }
                g.producer_waiting = false;
                if g.cancelled || g.end.is_some() {
                    g.stdout_eof = true;
                    break;
                }
                g.queue.push_back((commit, size));
                g.queued_bytes += size;
            }
            Ok(Next::End) => {
                g.stdout_eof = true;
                g.finalize();
                break;
            }
            // Known to be incomplete: fail now, the supervisor stops the child.
            Ok(Next::Cut) => {
                session.fail_locked(
                    &mut g,
                    AppError::new(ErrorCode::GitFailed, "Git output ended in the middle of a commit."),
                );
                g.stdout_eof = true;
                break;
            }
            Err(e) => {
                if g.end.is_none() {
                    g.end = Some(Err(e));
                }
                g.stdout_eof = true;
                break;
            }
        }
        drop(g);
        session.changed.notify_all();
    }
    session.changed.notify_all();
}

fn read_stderr(session: &Session, stderr: Option<ChildStderr>) {
    if let Some(mut r) = stderr {
        let mut chunk = [0u8; 8192];
        loop {
            match r.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    let mut g = session.lock();
                    let room = STDERR_KEEP.saturating_sub(g.stderr.len());
                    g.stderr.extend_from_slice(&chunk[..n.min(room)]);
                }
                Err(e) if e.kind() == io::ErrorKind::Interrupted => {}
                Err(e) => {
                    let mut g = session.lock();
                    session.fail_locked(
                        &mut g,
                        AppError::new(ErrorCode::GitFailed, "Cannot read the output of git log.")
                            .with_detail(e.to_string()),
                    );
                    break;
                }
            }
        }
    }
    let mut g = session.lock();
    g.stderr_closed = true;
    g.finalize();
    drop(g);
    session.changed.notify_all();
}

// Owns and reaps the child. It never joins a reader: it waits on the state with timeouts.
fn supervise(session: &Session, mut child: Child, limits: Limits) {
    let pid = child.id() as libc::pid_t;
    let success = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.success(),
            Ok(None) => {}
            Err(_) => {
                kill_group(pid);
                let _ = child.wait();
                break false;
            }
        }
        let g = session.lock();
        if g.cancelled || g.end.is_some() {
            drop(g);
            kill_group(pid);
            let _ = child.wait();
            break false;
        }
        drop(session.wait(g, SUPERVISOR_TICK));
    };
    {
        let mut g = session.lock();
        g.exit = Some(success);
        g.finalize();
    }
    session.changed.notify_all();

    // A descendant in the group can still hold a pipe after Git exits.
    session.wait_until(limits.exit_grace, |g| {
        g.cancelled || g.end.is_some() || (g.stdout_eof && g.stderr_closed)
    });
    kill_group(pid);
    session.wait_until(STDERR_LATE, |g| g.stderr_closed);

    let mut g = session.lock();
    g.pid = None;
    g.stderr_closed = true;
    g.finalize();
    g.supervisor_done = true;
    drop(g);
    session.changed.notify_all();
}

#[derive(Debug, PartialEq, Eq)]
pub enum Next {
    Record(Commit, usize),
    End,
    Cut,
}

// Reads one NUL-terminated five-field record. The record limit is checked before more bytes
// are copied, so a huge field is refused without reading it into memory.
pub fn read_record<R: BufRead>(r: &mut R, limit: usize) -> AppResult<Next> {
    let mut fields: Vec<Vec<u8>> = Vec::with_capacity(5);
    let mut cur = Vec::new();
    let mut total = 0usize;
    while fields.len() < 5 {
        let buf = match r.fill_buf() {
            Ok(b) => b,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            Err(e) => {
                return Err(
                    AppError::new(ErrorCode::GitFailed, "Cannot read the output of git log.")
                        .with_detail(e.to_string()),
                );
            }
        };
        if buf.is_empty() {
            return Ok(if fields.is_empty() && cur.is_empty() {
                Next::End
            } else {
                Next::Cut
            });
        }
        let nul = buf.iter().position(|b| *b == 0);
        let take = nul.unwrap_or(buf.len());
        // The record size counts its NUL terminators too.
        if total + fields.len() + take + usize::from(nul.is_some()) > limit {
            return Err(too_large());
        }
        cur.extend_from_slice(&buf[..take]);
        total += take;
        r.consume(take + usize::from(nul.is_some()));
        if nul.is_some() {
            fields.push(std::mem::take(&mut cur));
        }
    }
    Ok(Next::Record(parse_fields(&fields)?, total + 5))
}

fn parse_fields(f: &[Vec<u8>]) -> AppResult<Commit> {
    let [oid, parents, author, time, subject] = f else {
        return Err(bad_record());
    };
    if !is_oid(oid) {
        return Err(bad_record());
    }
    let parents = if parents.is_empty() {
        Vec::new()
    } else {
        parents
            .split(|b| *b == b' ')
            .map(|p| {
                if is_oid(p) {
                    Ok(String::from_utf8_lossy(p).into_owned())
                } else {
                    Err(bad_record())
                }
            })
            .collect::<AppResult<Vec<_>>>()?
    };
    let time = std::str::from_utf8(time)
        .ok()
        .and_then(|t| t.parse::<i64>().ok())
        .ok_or_else(bad_record)?;
    Ok(Commit {
        oid: String::from_utf8_lossy(oid).into_owned(),
        parents,
        author: String::from_utf8_lossy(author).into_owned(),
        time,
        subject: String::from_utf8_lossy(subject).into_owned(),
        boundary: false,
    })
}

#[cfg(test)]
#[path = "history_tests.rs"]
mod tests;
