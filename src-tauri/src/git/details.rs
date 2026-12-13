// Commit details for the drawer (docs/plans/completed/m4-details.md, Design → Rust command): metadata from
// `git show -s`, changed files from one `git diff-tree --raw --numstat` call.

use std::collections::HashSet;
use std::ffi::OsStr;
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use super::history::{SessionId, Shallow, changed, is_oid, read_shallow};
use super::process::{Limited, collect_limited, spawn_in_group, spawn_with_input};
use super::runner::{Git, GitOutput, spawn_error};
pub use super::slot::{Request, cancelled};
use super::slot::{Shutdown, Slot};
use crate::error::{AppError, AppResult, ErrorCode};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum FileKind {
    File,
    Exec,
    Symlink,
    Submodule,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum FileStatus {
    A,
    M,
    D,
    R,
    C,
    T,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangedFile {
    pub status: FileStatus,
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub similarity: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_kind: Option<FileKind>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_kind: Option<FileKind>,
    pub additions: Option<u64>,
    pub deletions: Option<u64>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub binary: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path_bytes: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_path_bytes: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Person {
    pub name: String,
    pub email: String,
    pub time: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Note {
    RenamesSkipped,
    LinesUnavailable,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitDetails {
    pub oid: String,
    pub parents: Vec<String>,
    pub author: Person,
    pub committer: Person,
    pub message: String,
    pub base: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub boundary: bool,
    pub files: Vec<ChangedFile>,
    pub total_files: usize,
    pub additions: Option<u64>,
    pub deletions: Option<u64>,
    pub notes: Vec<Note>,
}

#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub show_timeout: Duration,
    pub show_bytes: usize,
    pub diff_timeout: Duration,
    pub diff_bytes: usize,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            show_timeout: Duration::from_secs(10),
            show_bytes: 4 << 20,
            diff_timeout: Duration::from_secs(20),
            diff_bytes: 64 << 20,
        }
    }
}

const SHALLOW_PATH_BYTES: usize = 8192;
const MISSING_BATCH: usize = 500;
// The limit also covers stderr: a SHA-256 "bad object" line is longer than one OID (Codex msg-011).
const MISSING_STDERR: usize = 4096;
const SHOW_FORMAT: &str = "--format=%H%x00%P%x00%aN%x00%aE%x00%at%x00%cN%x00%cE%x00%ct%x00%B";

fn not_found() -> AppError {
    AppError::new(
        ErrorCode::CommitNotFound,
        "This commit is not in the repository. Refresh.",
    )
}

fn bad_format() -> AppError {
    AppError::new(
        ErrorCode::GitFailed,
        "Git returned commit details in an unknown format.",
    )
}

// A range of adjacent History rows (docs/plans/completed/multi-commit-diff.md, Design → Range rule):
// `commits` are the selected OIDs newest first, `oldest` the last one.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct RangeArg {
    pub oldest: String,
    pub commits: Vec<String>,
}

pub const NOT_ONE_LINE: &str =
    "The selected commits are not one line of history. Select all commits of a merged branch, or fewer commits.";
pub const RANGE_SHALLOW: &str = "The changes are not known: the selection reaches the end of this shallow clone.";

fn range_invalid(message: &str) -> AppError {
    AppError::new(ErrorCode::RangeInvalid, message)
}

fn bad_diff() -> AppError {
    AppError::new(ErrorCode::GitFailed, "Git returned a file list in an unknown format.")
}

// One details read at a time per slot (`drawer` or `tab`).
pub struct Details {
    slot: Slot,
    reader: Reader,
}

impl Default for Details {
    fn default() -> Self {
        Self::new(Reader::default())
    }
}

impl Details {
    pub fn new(reader: Reader) -> Self {
        Self {
            slot: Slot::default(),
            reader,
        }
    }

    pub fn close(&self, id: SessionId) -> AppResult<()> {
        self.slot.close(id)
    }

    #[cfg(test)]
    pub fn get(
        &self,
        git: &Git,
        id: SessionId,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
    ) -> AppResult<CommitDetails> {
        self.get_with(git, id, root, oid, parent, None)
    }

    pub fn get_with(
        &self,
        git: &Git,
        id: SessionId,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        range: Option<&RangeArg>,
    ) -> AppResult<CommitDetails> {
        self.slot
            .run(id, |req| self.reader.read_with(git, req, root, oid, parent, range))
    }

    #[cfg(test)]
    pub fn shutdown(&self) {
        super::slot::shutdown(self);
    }
}

impl Shutdown for Details {
    fn cancel_all(&self) {
        self.slot.cancel_all();
    }

    fn wait_until(&self, deadline: Instant) {
        self.slot.wait_until(deadline);
    }
}

#[cfg(test)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stage {
    ShallowRead,
    BeforeDiff,
    Collected,
}

#[cfg(test)]
pub type Hook = Box<dyn Fn(Stage, SessionId) + Send + Sync>;

pub struct Reader {
    limits: Limits,
    #[cfg(test)]
    hook: Option<Hook>,
}

impl Default for Reader {
    fn default() -> Self {
        Self::new(Limits::default())
    }
}

struct Meta {
    oid: String,
    parents: Vec<String>,
    author: Person,
    committer: Person,
    message: String,
}

impl Reader {
    pub fn new(limits: Limits) -> Self {
        Self {
            limits,
            #[cfg(test)]
            hook: None,
        }
    }

    #[cfg(test)]
    pub fn with_hook(mut self, hook: Hook) -> Self {
        self.hook = Some(hook);
        self
    }

    #[cfg(test)]
    pub fn read(
        &self,
        git: &Git,
        req: &Request,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
    ) -> AppResult<CommitDetails> {
        self.read_with(git, req, root, oid, parent, None)
    }

    // With a range, `oid` is the newest selected commit and `parent` the first parent of the
    // oldest one (`None`: the oldest is a root, compared with the empty tree).
    pub fn read_with(
        &self,
        git: &Git,
        req: &Request,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        range: Option<&RangeArg>,
    ) -> AppResult<CommitDetails> {
        let bad_range =
            range.is_some_and(|r| !is_oid(r.oldest.as_bytes()) || r.commits.iter().any(|c| !is_oid(c.as_bytes())));
        if !is_oid(oid.as_bytes()) || parent.is_some_and(|p| !is_oid(p.as_bytes())) || bad_range {
            return Err(AppError::new(ErrorCode::GitFailed, "This is not a commit ID."));
        }
        let meta = self.metadata(git, req, root, oid)?;
        if meta.oid != oid {
            return Err(bad_format());
        }
        let steps = self.steps(git, req, root);
        let boundary = match range {
            Some(r) => {
                steps.check_range(oid, parent, r, self.limits.diff_timeout)?;
                false
            }
            None => {
                check_base(&meta.parents, parent)?;
                meta.parents.is_empty() && steps.is_boundary(oid)?
            }
        };
        let mut details = CommitDetails {
            oid: meta.oid,
            parents: meta.parents,
            author: meta.author,
            committer: meta.committer,
            message: meta.message,
            base: parent.map(str::to_string),
            boundary,
            files: Vec::new(),
            total_files: 0,
            additions: Some(0),
            deletions: Some(0),
            notes: Vec::new(),
        };
        if boundary {
            return Ok(details);
        }
        #[cfg(test)]
        self.steps(git, req, root).at(Stage::BeforeDiff);
        let empty = match (range, parent) {
            (Some(_), None) => Some(steps.empty_tree()?),
            _ => None,
        };
        let (files, notes) = self.diff(git, req, root, oid, parent.or(empty.as_deref()))?;
        let unavailable = notes.contains(&Note::LinesUnavailable);
        details.total_files = files.len();
        details.additions = (!unavailable).then(|| files.iter().filter_map(|f| f.additions).sum());
        details.deletions = (!unavailable).then(|| files.iter().filter_map(|f| f.deletions).sum());
        details.files = files;
        details.notes = notes;
        Ok(details)
    }

    fn steps<'a>(&'a self, git: &'a Git, req: &'a Request, root: &'a Path) -> Steps<'a> {
        Steps {
            git,
            req,
            root,
            show_timeout: self.limits.show_timeout,
            show_bytes: self.limits.show_bytes,
            #[cfg(test)]
            hook: self.hook.as_ref(),
        }
    }

    fn metadata(&self, git: &Git, req: &Request, root: &Path, oid: &str) -> AppResult<Meta> {
        let out = self.steps(git, req, root).show(oid, SHOW_FORMAT)?;
        parse_meta(&out.stdout)
    }

    fn diff(
        &self,
        git: &Git,
        req: &Request,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
    ) -> AppResult<(Vec<ChangedFile>, Vec<Note>)> {
        let timeout = self.limits.diff_timeout;
        let run = |flags: &[&str]| -> AppResult<GitOutput> {
            let mut args = vec!["diff-tree", "-r", "-z"];
            args.extend_from_slice(flags);
            args.extend(["--no-ext-diff", "--no-textconv"]);
            match parent {
                Some(p) => args.extend(["--end-of-options", p, oid, "--"]),
                None => args.extend(["--root", "--no-commit-id", "--end-of-options", oid, "--"]),
            }
            self.steps(git, req, root)
                .run(&args, None, timeout, self.limits.diff_bytes)?
                .map_err(|e| match e {
                    Limited::TooLarge => {
                        AppError::new(ErrorCode::OutputTooLarge, "This commit changes too many files to show.")
                    }
                    e => git.limited_error(e, "diff-tree", timeout),
                })
        };
        let mut out = run(&["-M", "--raw", "--numstat"])?;
        let mut numstat = true;
        if out.status == 128
            && (out.stderr.contains("promisor remote") || out.stderr.contains("lazy fetching disabled"))
        {
            out = run(&["-M100%", "--raw"])?;
            numstat = false;
        }
        if out.status != 0 {
            return Err(
                AppError::new(ErrorCode::GitFailed, "Git cannot list the changed files.").with_detail(out.stderr),
            );
        }
        let files = parse_diff(&out.stdout, numstat)?;
        let mut notes = Vec::new();
        if out.stderr.contains("rename detection was skipped") {
            notes.push(Note::RenamesSkipped);
        }
        if !numstat {
            notes.push(Note::LinesUnavailable);
        }
        Ok((files, notes))
    }
}

pub(crate) fn check_base(parents: &[String], parent: Option<&str>) -> AppResult<()> {
    let ok = match parent {
        Some(p) => parents.iter().any(|x| x == p),
        None => parents.is_empty(),
    };
    if ok {
        Ok(())
    } else {
        Err(AppError::new(
            ErrorCode::GitFailed,
            "The comparison base is not a parent of this commit.",
        ))
    }
}

// The Git steps of one request that the drawer details and the file diff share: spawn under the
// request lock, the commit read, and the commit and base check.
pub(crate) struct Steps<'a> {
    pub git: &'a Git,
    pub req: &'a Request,
    pub root: &'a Path,
    pub show_timeout: Duration,
    pub show_bytes: usize,
    #[cfg(test)]
    pub hook: Option<&'a Hook>,
}

impl Steps<'_> {
    #[cfg(test)]
    pub fn at(&self, stage: Stage) {
        if let Some(h) = self.hook {
            h(stage, self.req.id);
        }
    }

    // Spawns under the request lock, so a cancel either comes first (no spawn) or finds the group
    // and kills it. A cancel that comes while or after the output is collected wins too.
    pub fn run<S: AsRef<OsStr>>(
        &self,
        args: &[S],
        input: Option<&[u8]>,
        timeout: Duration,
        max: usize,
    ) -> AppResult<Result<GitOutput, Limited>> {
        let (git, req) = (self.git, self.req);
        let cmd = git.command(self.root, args);
        let (child, pgid) = {
            let mut g = req.lock();
            if g.cancelled {
                return Err(cancelled());
            }
            let spawned = match input {
                Some(bytes) => spawn_with_input(cmd, bytes),
                None => spawn_in_group(cmd).map_err(Limited::Spawn),
            };
            let (child, pgid) = match spawned {
                Ok(c) => c,
                Err(Limited::Spawn(e)) => return Err(spawn_error(&e, &git.exe)),
                Err(e) => {
                    let what = args.first().map(|a| a.as_ref().to_string_lossy().into_owned());
                    return Err(git.limited_error(e, what.as_deref().unwrap_or(""), timeout));
                }
            };
            g.pid = Some(pgid);
            g.running = true;
            (child, pgid)
        };
        let collected = collect_limited(child, pgid, timeout, max, Some(&req.flag));
        {
            let mut g = req.lock();
            g.pid = None;
            g.running = false;
        }
        req.changed.notify_all();
        #[cfg(test)]
        self.at(Stage::Collected);
        if req.is_cancelled() || matches!(collected, Err(Limited::Cancelled)) {
            return Err(cancelled());
        }
        Ok(collected.map(GitOutput::from))
    }

    pub fn show(&self, oid: &str, format: &str) -> AppResult<GitOutput> {
        let spec = format!("{oid}^{{commit}}");
        let timeout = self.show_timeout;
        let out = self
            .run(
                &[
                    "show",
                    "-s",
                    "--no-show-signature",
                    "--no-notes",
                    "--no-renames",
                    "--encoding=UTF-8",
                    format,
                    "--end-of-options",
                    &spec,
                    "--",
                ],
                None,
                timeout,
                self.show_bytes,
            )?
            .map_err(|e| self.git.limited_error(e, "show", timeout))?;
        if out.status != 0 {
            let missing = ["bad object", "bad revision", "unknown revision", "expected commit type"];
            if missing.iter().any(|m| out.stderr.contains(m)) {
                return Err(not_found());
            }
            return Err(AppError::new(ErrorCode::GitFailed, "Git cannot read this commit.").with_detail(out.stderr));
        }
        Ok(out)
    }

    pub fn parents(&self, oid: &str) -> AppResult<Vec<String>> {
        let out = self.show(oid, "--format=%P")?;
        let text = out.stdout.strip_suffix(b"\n").unwrap_or(&out.stdout);
        parse_parents(text)
    }

    // A commit without parents is a root, or a shallow boundary whose parents are not in the
    // clone. The shallow file is read between two parent reads; a deepen in between (parents
    // appear, or the file changes) is `history_changed`, never a false root.
    pub fn is_boundary(&self, oid: &str) -> AppResult<bool> {
        let shallow = self.shallow()?;
        #[cfg(test)]
        self.at(Stage::ShallowRead);
        if !self.parents(oid)?.is_empty() {
            return Err(changed());
        }
        shallow.boundary(oid)
    }

    fn shallow(&self) -> AppResult<Shallow> {
        let timeout = self.show_timeout;
        let out = self
            .run(
                &["rev-parse", "--git-path", "shallow"],
                None,
                timeout,
                SHALLOW_PATH_BYTES,
            )?
            .map_err(|e| self.git.limited_error(e, "rev-parse", timeout))?;
        let text = out.stdout.strip_suffix(b"\n").unwrap_or(&out.stdout);
        if out.status != 0 || text.is_empty() || text.contains(&b'\n') {
            return Err(AppError::new(
                ErrorCode::GitFailed,
                "Git cannot find the shallow file of the repository.",
            )
            .with_detail(out.stderr));
        }
        read_shallow(
            self.root.join(PathBuf::from(OsStr::from_bytes(text))),
            #[cfg(test)]
            || {},
        )
    }

    // The range rule (docs/adr/005-range-comparison.md): no selected shallow boundary, `oldest`
    // is an ancestor of `newest`, and `rev-list newest ^oldest` is exactly the other selected
    // commits. Only a selection that fails these is `range_invalid`; Git errors keep their code.
    pub fn check_range(&self, newest: &str, base: Option<&str>, range: &RangeArg, timeout: Duration) -> AppResult<()> {
        let commits = &range.commits;
        let distinct: HashSet<&str> = commits.iter().map(String::as_str).collect();
        if commits.len() < 2
            || distinct.len() != commits.len()
            || commits[0] != newest
            || commits.last() != Some(&range.oldest)
        {
            return Err(range_invalid(NOT_ONE_LINE));
        }
        // The shallow snapshot comes first and must stay current through the graph reads, so a
        // deepen in between is `history_changed`, never a false root or a false verdict.
        let shallow = self.shallow()?;
        #[cfg(test)]
        self.at(Stage::ShallowRead);
        let still = || {
            if shallow.current()? == shallow.id {
                Ok(())
            } else {
                Err(changed())
            }
        };
        let oldest_parents = self.parents(&range.oldest)?;
        still()?;
        if base != oldest_parents.first().map(String::as_str) {
            return Err(AppError::new(
                ErrorCode::GitFailed,
                "The comparison base is not the first parent of the oldest selected commit.",
            ));
        }
        if shallow.any_of(commits)? {
            return Err(range_invalid(RANGE_SHALLOW));
        }
        if !self.is_ancestor(&range.oldest, newest)? {
            still()?;
            return Err(range_invalid(NOT_ONE_LINE));
        }
        let listed = self.rev_list(newest, &range.oldest, commits.len(), timeout)?;
        still()?;
        let same = listed.len() == commits.len() - 1
            && listed
                .iter()
                .all(|o| o != &range.oldest && distinct.contains(o.as_str()));
        if same {
            return Ok(());
        }
        // A supplied OID that is not in the repository is a missing commit (Retry), not a
        // selection of two lines.
        let found: HashSet<&str> = listed.iter().map(String::as_str).collect();
        let unmatched: Vec<&str> = commits[..commits.len() - 1]
            .iter()
            .map(String::as_str)
            .filter(|c| !found.contains(c))
            .collect();
        if self.any_missing(&unmatched)? {
            return Err(not_found());
        }
        Err(range_invalid(NOT_ONE_LINE))
    }

    // The OIDs go as arguments, not on stdin: `spawn_with_input` writes all input before the
    // output is read, and a macOS pipe can be much smaller than 16 KB, so a long list on stdin can
    // block both sides (Codex msg-009). `rev-list --no-walk` stops with "bad object" on a missing one.
    fn any_missing(&self, oids: &[&str]) -> AppResult<bool> {
        let timeout = self.show_timeout;
        for batch in oids.chunks(MISSING_BATCH) {
            let mut args = vec!["rev-list", "--no-walk"];
            args.extend_from_slice(batch);
            args.push("--");
            let out = self
                .run(&args, None, timeout, batch.len() * 65 + MISSING_STDERR)?
                .map_err(|e| self.git.limited_error(e, "rev-list", timeout))?;
            if out.status == 0 {
                continue;
            }
            if out.stderr.contains("bad object") {
                return Ok(true);
            }
            return Err(
                AppError::new(ErrorCode::GitFailed, "Git cannot check the selected commits.").with_detail(out.stderr),
            );
        }
        Ok(false)
    }

    pub fn is_ancestor(&self, ancestor: &str, of: &str) -> AppResult<bool> {
        let timeout = self.show_timeout;
        let out = self
            .run(
                &["merge-base", "--is-ancestor", ancestor, of],
                None,
                timeout,
                self.show_bytes,
            )?
            .map_err(|e| self.git.limited_error(e, "merge-base", timeout))?;
        match out.status {
            0 => Ok(true),
            1 => Ok(false),
            _ => Err(AppError::new(ErrorCode::GitFailed, "Git cannot compare the commits.").with_detail(out.stderr)),
        }
    }

    fn rev_list(&self, newest: &str, oldest: &str, max: usize, timeout: Duration) -> AppResult<Vec<String>> {
        let count = format!("--max-count={max}");
        let not = format!("^{oldest}");
        let out = self
            .run(&["rev-list", &count, newest, &not, "--"], None, timeout, max * 65 + 1)?
            .map_err(|e| self.git.limited_error(e, "rev-list", timeout))?;
        if out.status != 0 {
            return Err(
                AppError::new(ErrorCode::GitFailed, "Git cannot list the selected commits.").with_detail(out.stderr),
            );
        }
        out.stdout
            .split(|b| *b == b'\n')
            .filter(|l| !l.is_empty())
            .map(|l| {
                if is_oid(l) {
                    Ok(String::from_utf8_lossy(l).into_owned())
                } else {
                    Err(bad_format())
                }
            })
            .collect()
    }

    // The empty tree in the repository's object format (SHA-1 or SHA-256).
    pub fn empty_tree(&self) -> AppResult<String> {
        let timeout = self.show_timeout;
        let out = self
            .run(&["hash-object", "-t", "tree", "--stdin"], Some(&[][..]), timeout, 128)?
            .map_err(|e| self.git.limited_error(e, "hash-object", timeout))?;
        let text = out.stdout.strip_suffix(b"\n").unwrap_or(&out.stdout);
        if out.status != 0 || !is_oid(text) {
            return Err(AppError::new(ErrorCode::GitFailed, "Git cannot name the empty tree.").with_detail(out.stderr));
        }
        Ok(String::from_utf8_lossy(text).into_owned())
    }

    // The M4 commit and base check without the message and the file list: `oid` is a commit,
    // `parent` is one of its parents (or `None` for a root), and a shallow boundary is refused.
    pub fn check_commit(&self, oid: &str, parent: Option<&str>) -> AppResult<()> {
        let parents = self.parents(oid)?;
        check_base(&parents, parent)?;
        if parents.is_empty() && self.is_boundary(oid)? {
            return Err(AppError::new(
                ErrorCode::GitFailed,
                "The changes of this commit are not known (shallow clone).",
            ));
        }
        Ok(())
    }
}

fn parse_parents(text: &[u8]) -> AppResult<Vec<String>> {
    if text.is_empty() {
        return Ok(Vec::new());
    }
    text.split(|b| *b == b' ')
        .map(|p| {
            if is_oid(p) {
                Ok(String::from_utf8_lossy(p).into_owned())
            } else {
                Err(bad_format())
            }
        })
        .collect()
}

fn parse_meta(out: &[u8]) -> AppResult<Meta> {
    let fields: Vec<&[u8]> = out.splitn(9, |b| *b == 0).collect();
    let [oid, parents, an, ae, at, cn, ce, ct, body] = fields[..] else {
        return Err(bad_format());
    };
    if !is_oid(oid) {
        return Err(bad_format());
    }
    let text = |b: &[u8]| String::from_utf8_lossy(b).into_owned();
    let time = |b: &[u8]| -> AppResult<i64> {
        std::str::from_utf8(b)
            .ok()
            .and_then(|t| t.parse().ok())
            .ok_or_else(bad_format)
    };
    let mut end = body.len();
    while end > 0 && body[end - 1] == b'\n' {
        end -= 1;
    }
    Ok(Meta {
        oid: text(oid),
        parents: parse_parents(parents)?,
        author: Person {
            name: text(an),
            email: text(ae),
            time: time(at)?,
        },
        committer: Person {
            name: text(cn),
            email: text(ce),
            time: time(ct)?,
        },
        message: text(&body[..end]),
    })
}

fn kind(mode: &[u8]) -> AppResult<Option<FileKind>> {
    Ok(match mode {
        b"100644" | b"100664" => Some(FileKind::File),
        b"100755" => Some(FileKind::Exec),
        b"120000" => Some(FileKind::Symlink),
        b"160000" => Some(FileKind::Submodule),
        b"000000" => None,
        _ => return Err(bad_diff()),
    })
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

// Display text and, for a path that is not UTF-8, its bytes in hex (the identity).
fn path_text(bytes: &[u8]) -> (String, Option<String>) {
    match std::str::from_utf8(bytes) {
        Ok(s) => (s.to_string(), None),
        Err(_) => (String::from_utf8_lossy(bytes).into_owned(), Some(hex(bytes))),
    }
}

struct Raw<'a> {
    file: ChangedFile,
    paths: Vec<&'a [u8]>,
}

fn count(b: &[u8]) -> AppResult<Option<u64>> {
    if b == b"-" {
        return Ok(None);
    }
    std::str::from_utf8(b)
        .ok()
        .and_then(|t| t.parse().ok())
        .map(Some)
        .ok_or_else(bad_diff)
}

// `diff-tree -r -z --raw [--numstat]`: all raw records, then (with numstat) one numstat record
// per raw record in the same order. Paths are taken by position after their header, so a path
// that starts with `:` is never read as a header.
pub fn parse_diff(out: &[u8], numstat: bool) -> AppResult<Vec<ChangedFile>> {
    let mut tokens: Vec<&[u8]> = out.split(|b| *b == 0).collect();
    // `-z` ends every token with NUL, so the split leaves one empty token at the end.
    if tokens.pop() != Some(b"") {
        return Err(bad_diff());
    }
    let mut at = 0;
    let mut next = || -> AppResult<&[u8]> {
        let t = tokens.get(at).copied().ok_or_else(bad_diff);
        at += 1;
        t
    };
    let mut raws: Vec<Raw> = Vec::new();
    let mut tok = next().ok();
    while let Some(header) = tok.filter(|t| t.first() == Some(&b':')) {
        let fields: Vec<&[u8]> = header[1..].split(|b| *b == b' ').collect();
        let [old_mode, new_mode, old_oid, new_oid, status] = fields[..] else {
            return Err(bad_diff());
        };
        if !is_oid(old_oid) || !is_oid(new_oid) {
            return Err(bad_diff());
        }
        let (letter, score) = status.split_first().ok_or_else(bad_diff)?;
        let status = match letter {
            b'A' => FileStatus::A,
            b'M' => FileStatus::M,
            b'D' => FileStatus::D,
            b'R' => FileStatus::R,
            b'C' => FileStatus::C,
            b'T' => FileStatus::T,
            _ => return Err(bad_diff()),
        };
        let two = matches!(status, FileStatus::R | FileStatus::C);
        let similarity = if two {
            let s: u8 = std::str::from_utf8(score)
                .ok()
                .and_then(|s| s.parse().ok())
                .filter(|s| *s <= 100)
                .ok_or_else(bad_diff)?;
            Some(s)
        } else {
            if !score.is_empty() && !score.iter().all(u8::is_ascii_digit) {
                return Err(bad_diff());
            }
            None
        };
        let first = next()?;
        let paths = if two { vec![first, next()?] } else { vec![first] };
        if paths.iter().any(|p| p.is_empty()) {
            return Err(bad_diff());
        }
        let (path, path_bytes) = path_text(paths[paths.len() - 1]);
        let (old_path, old_path_bytes) = if two {
            let (p, b) = path_text(paths[0]);
            (Some(p), b)
        } else {
            (None, None)
        };
        raws.push(Raw {
            file: ChangedFile {
                status,
                path,
                old_path,
                similarity,
                old_kind: kind(old_mode)?,
                new_kind: kind(new_mode)?,
                additions: None,
                deletions: None,
                binary: false,
                path_bytes,
                old_path_bytes,
            },
            paths,
        });
        tok = next().ok();
    }

    let mut done = 0;
    if numstat {
        while let Some(t) = tok {
            let mut parts = t.splitn(3, |b| *b == b'\t');
            let (Some(add), Some(del), Some(path)) = (parts.next(), parts.next(), parts.next()) else {
                return Err(bad_diff());
            };
            let paths: Vec<&[u8]> = if path.is_empty() {
                vec![next()?, next()?]
            } else {
                vec![path]
            };
            let raw = raws.get_mut(done).ok_or_else(bad_diff)?;
            if raw.paths != paths {
                return Err(bad_diff());
            }
            let (add, del) = (count(add)?, count(del)?);
            let f = &mut raw.file;
            let sub = f.old_kind == Some(FileKind::Submodule) || f.new_kind == Some(FileKind::Submodule);
            if !sub {
                f.binary = add.is_none() || del.is_none();
                if !f.binary {
                    f.additions = add;
                    f.deletions = del;
                }
            }
            done += 1;
            tok = next().ok();
        }
        if done != raws.len() {
            return Err(bad_diff());
        }
    } else if tok.is_some() {
        return Err(bad_diff());
    }
    Ok(raws.into_iter().map(|r| r.file).collect())
}

#[cfg(test)]
#[path = "details_tests.rs"]
mod tests;

#[cfg(test)]
#[path = "details_range_tests.rs"]
mod range_tests;
