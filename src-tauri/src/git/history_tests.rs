use super::*;
use crate::git::runner::Version;
use crate::test_support::{git, sh, tempdir};
use std::collections::HashMap;
use std::io::Cursor;
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;
use std::thread;

const A: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B: &str = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

fn sid(epoch: u64, seq: u64) -> SessionId {
    SessionId { epoch, seq }
}

fn short(page_timeout_ms: u64) -> Limits {
    Limits {
        page_timeout: Duration::from_millis(page_timeout_ms),
        ..Limits::default()
    }
}

fn record(oid: &str, parents: &str, subject: &[u8]) -> Vec<u8> {
    let mut r = format!("{oid}\0{parents}\0Ann\x001700000000\0").into_bytes();
    r.extend_from_slice(subject);
    r.push(0);
    r
}

fn hex_oid(i: usize) -> String {
    format!("{i:040x}")
}

fn linear_repo(n: usize) -> tempfile::TempDir {
    let t = tempdir();
    sh(t.path(), &["init", "-q"]);
    for i in 1..=n {
        sh(t.path(), &["commit", "-q", "--allow-empty", "-m", &format!("c{i}")]);
    }
    t
}

fn log_oids(dir: &Path, rev: &str) -> Vec<String> {
    sh(dir, &["log", "--topo-order", "--format=%H", rev])
        .lines()
        .map(str::to_string)
        .collect()
}

fn root(dir: &Path) -> PathBuf {
    std::fs::canonicalize(dir).unwrap()
}

// A fake Git: `$1 $2` are `-C <dir>` (kept in `$dir`), `$3` is the subcommand. Scripts are kept by content in
// `tmp/rust-tests/fakes`: macOS checks each new executable on its first start (about 170 ms,
// one at a time), so new scripts in every run slow down the timing tests of other modules.
fn fake_git(_dir: &Path, rev_parse: &str, log: &str) -> Git {
    use std::hash::{Hash, Hasher};
    let body = format!(
        "#!/bin/sh\ndir=\"$2\"\nshift 2\ncase \"$1\" in\n  rev-parse) {rev_parse} ;;\n  log) {log} ;;\n  *) exit 2 ;;\nesac\n"
    );
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    body.hash(&mut hasher);
    let dir = crate::test_support::test_root().join("fakes");
    std::fs::create_dir_all(&dir).unwrap();
    let exe = dir.join(format!("git-{:016x}", hasher.finish()));
    if std::fs::read_to_string(&exe).ok().as_deref() != Some(body.as_str()) {
        static N: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let tmp = dir.join(format!(
            ".new-{}-{}",
            std::process::id(),
            N.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::write(&tmp, &body).unwrap();
        std::fs::set_permissions(&tmp, std::fs::Permissions::from_mode(0o755)).unwrap();
        std::fs::rename(&tmp, &exe).unwrap();
    }
    Git::new(exe, Version(2, 50, 0))
}

fn fake_log(dir: &Path, log: &str) -> Git {
    fake_git(dir, &format!("echo {A}"), log)
}

// Returns the path as the fake script sees it: the file lies in the `-C` folder (`$dir`),
// so the script text, and with it the cached script, is the same in every run.
fn data_file(dir: &Path, name: &str, bytes: &[u8]) -> String {
    std::fs::write(dir.join(name), bytes).unwrap();
    format!("\"$dir/{name}\"")
}

fn drain(h: &History, id: SessionId, limit: usize) -> Vec<(usize, bool)> {
    let mut shape = Vec::new();
    let mut cursor = 0;
    loop {
        let page = h.page(id, cursor, limit).unwrap();
        cursor += page.commits.len();
        shape.push((page.commits.len(), page.done));
        if page.done {
            return shape;
        }
    }
}

fn all_oids(h: &History, id: SessionId, limit: usize) -> Vec<String> {
    all_oids_from(h, id, 0, limit)
}

fn all_oids_from(h: &History, id: SessionId, from: usize, limit: usize) -> Vec<String> {
    let mut oids = Vec::new();
    loop {
        let page = h.page(id, from + oids.len(), limit).unwrap();
        oids.extend(page.commits.into_iter().map(|c| c.oid));
        if page.done {
            return oids;
        }
    }
}

fn session_of(h: &History, id: SessionId) -> Arc<Session> {
    h.all.lock().unwrap().iter().find(|s| s.id == id).unwrap().clone()
}

fn wait_for(what: &str, cond: impl Fn() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(5);
    while !cond() {
        assert!(Instant::now() < deadline, "timed out waiting for {what}");
        thread::sleep(Duration::from_millis(5));
    }
}

// Every spawned child is reaped: a zombie still answers kill(pid, 0).
fn assert_all_reaped(h: &History) {
    for s in h.all.lock().unwrap().iter() {
        if s.lock().spawned {
            s.wait_until(Duration::from_secs(3), |g| g.supervisor_done);
            let g = s.lock();
            assert!(g.supervisor_done, "supervisor of {:?} did not end", s.id);
            let pid = g.child_pid.unwrap();
            let alive = unsafe { libc::kill(pid, 0) } == 0;
            assert!(!alive, "child {pid} of {:?} is not reaped", s.id);
        }
    }
}

fn is_active(h: &History, id: SessionId) -> bool {
    h.slot()
        .session
        .as_ref()
        .is_some_and(|s| s.id == id && s.lock().published)
}

// (entered, open)
#[derive(Default)]
struct Gate {
    state: Mutex<(bool, bool)>,
    cv: Condvar,
}

impl Gate {
    fn pass(&self) {
        let mut g = self.state.lock().unwrap();
        g.0 = true;
        self.cv.notify_all();
        while !g.1 {
            g = self.cv.wait(g).unwrap();
        }
    }
    fn open(&self) {
        self.state.lock().unwrap().1 = true;
        self.cv.notify_all();
    }
    fn wait_entered(&self) {
        let mut g = self.state.lock().unwrap();
        while !g.0 {
            g = self.cv.wait(g).unwrap();
        }
    }
}

type Gates = Arc<HashMap<SessionId, Arc<Gate>>>;

fn gates(ids: &[SessionId]) -> Gates {
    Arc::new(ids.iter().map(|id| (*id, Arc::new(Gate::default()))).collect())
}

fn gate_hook(g: &Gates) -> Option<Box<dyn Fn(SessionId) + Send + Sync>> {
    let g = g.clone();
    Some(Box::new(move |id| {
        if let Some(gate) = g.get(&id) {
            gate.pass();
        }
    }))
}

// Pure record parser.

#[test]
fn parses_records_and_the_end() {
    let mut bytes = record(A, &format!("{B} {B}"), b"merge");
    bytes.extend(record(B, "", b"root"));
    let mut r = Cursor::new(bytes);
    let Next::Record(c, _) = read_record(&mut r, 1 << 16).unwrap() else {
        panic!()
    };
    assert_eq!(c.parents, vec![B.to_string(), B.to_string()]);
    assert_eq!(
        (c.author.as_str(), c.time, c.subject.as_str()),
        ("Ann", 1_700_000_000, "merge")
    );
    let Next::Record(c, _) = read_record(&mut r, 1 << 16).unwrap() else {
        panic!()
    };
    assert!(c.parents.is_empty());
    assert_eq!(read_record(&mut r, 1 << 16).unwrap(), Next::End);
}

#[test]
fn sha256_oids_are_accepted() {
    let long = "c".repeat(64);
    let mut r = Cursor::new(record(&long, &long, b"s"));
    assert!(matches!(read_record(&mut r, 1 << 16).unwrap(), Next::Record(..)));
}

#[test]
fn a_cut_record_is_reported() {
    let mut bytes = record(A, "", b"one");
    bytes.extend_from_slice(format!("{B}\0\0Ann\0").as_bytes());
    let mut r = Cursor::new(bytes);
    assert!(matches!(read_record(&mut r, 1 << 16).unwrap(), Next::Record(..)));
    assert_eq!(read_record(&mut r, 1 << 16).unwrap(), Next::Cut);
}

#[test]
fn a_record_over_the_limit_is_too_large_and_never_cut() {
    let mut r = Cursor::new(record(A, "", &vec![b'x'; 100 << 10]));
    assert_eq!(
        read_record(&mut r, 64 << 10).unwrap_err().code,
        ErrorCode::OutputTooLarge
    );
    let mut r = Cursor::new(vec![b'y'; 70 << 10]);
    assert_eq!(
        read_record(&mut r, 64 << 10).unwrap_err().code,
        ErrorCode::OutputTooLarge
    );
}

#[test]
fn bad_fields_are_git_failed() {
    for bytes in [
        record("xyz", "", b"s"),
        record(A, "short", b"s"),
        format!("{A}\0\0Ann\0notatime\0s\0").into_bytes(),
    ] {
        let mut r = Cursor::new(bytes);
        assert_eq!(read_record(&mut r, 1 << 16).unwrap_err().code, ErrorCode::GitFailed);
    }
}

#[test]
fn non_utf8_subject_is_lossy_text() {
    let mut r = Cursor::new(record(A, "", b"caf\xff"));
    let Next::Record(c, _) = read_record(&mut r, 1 << 16).unwrap() else {
        panic!()
    };
    assert_eq!(c.subject, "caf\u{fffd}");
}

// Sessions with real Git.

#[test]
fn linear_history_in_pages_of_two_is_the_topo_order_list() {
    let t = linear_repo(5);
    let h = History::default();
    let s = h.start(&git(), sid(1, 1), &root(t.path()), "HEAD").unwrap();
    assert_eq!(s.oid, sh(t.path(), &["rev-parse", "HEAD"]));
    assert_eq!(all_oids(&h, s.session, 2), log_oids(t.path(), "HEAD"));
    assert_all_reaped(&h);
}

#[test]
fn pages_of_two_have_the_expected_shape() {
    let t = linear_repo(4);
    let h = History::default();
    let s = h.start(&git(), sid(1, 1), &root(t.path()), "refs/heads/main").unwrap();
    assert_eq!(drain(&h, s.session, 2), vec![(2, false), (2, false), (0, true)]);
    let t1 = linear_repo(5);
    let s = h.start(&git(), sid(1, 2), &root(t1.path()), "HEAD").unwrap();
    assert_eq!(drain(&h, s.session, 2), vec![(2, false), (2, false), (1, true)]);
    assert_all_reaped(&h);
}

#[test]
fn a_ref_that_moves_between_pages_keeps_the_old_list() {
    let t = linear_repo(4);
    let before = log_oids(t.path(), "main");
    let h = History::default();
    let s = h.start(&git(), sid(1, 1), &root(t.path()), "refs/heads/main").unwrap();
    let first = h.page(s.session, 0, 2).unwrap();
    sh(t.path(), &["commit", "-q", "--allow-empty", "-m", "new"]);
    let mut oids: Vec<_> = first.commits.into_iter().map(|c| c.oid).collect();
    loop {
        let p = h.page(s.session, oids.len(), 2).unwrap();
        oids.extend(p.commits.into_iter().map(|c| c.oid));
        if p.done {
            break;
        }
    }
    assert_eq!(oids, before);
    let s2 = h.start(&git(), sid(1, 2), &root(t.path()), "refs/heads/main").unwrap();
    let top = h.page(s2.session, 0, 1).unwrap();
    assert_eq!(top.commits[0].oid, sh(t.path(), &["rev-parse", "main"]));
    assert_ne!(top.commits[0].oid, before[0]);
    assert_all_reaped(&h);
}

#[test]
fn unborn_head_is_ref_not_found_and_detached_head_works() {
    let t = tempdir();
    sh(t.path(), &["init", "-q"]);
    let h = History::default();
    let err = h.start(&git(), sid(1, 1), &root(t.path()), "HEAD").unwrap_err();
    assert_eq!(err.code, ErrorCode::RefNotFound);
    let err = h
        .start(&git(), sid(1, 2), &root(t.path()), "refs/heads/gone")
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::RefNotFound);
    assert!(err.message.contains("gone"));

    let d = linear_repo(3);
    sh(d.path(), &["checkout", "-q", "--detach", "HEAD~1"]);
    let s = h.start(&git(), sid(1, 3), &root(d.path()), "HEAD").unwrap();
    assert_eq!(all_oids(&h, s.session, 10), log_oids(d.path(), "HEAD"));
    assert_all_reaped(&h);
}

#[test]
fn merge_parents_are_full_oids_and_come_later() {
    let t = tempdir();
    sh(t.path(), &["init", "-q"]);
    sh(t.path(), &["commit", "-q", "--allow-empty", "-m", "base"]);
    sh(t.path(), &["switch", "-q", "-c", "side"]);
    sh(t.path(), &["commit", "-q", "--allow-empty", "-m", "side"]);
    sh(t.path(), &["switch", "-q", "main"]);
    sh(t.path(), &["commit", "-q", "--allow-empty", "-m", "main2"]);
    sh(t.path(), &["merge", "-q", "--no-ff", "-m", "merge", "side"]);
    let h = History::default();
    let s = h.start(&git(), sid(1, 1), &root(t.path()), "refs/heads/main").unwrap();
    let merge = h.page(s.session, 0, 1).unwrap().commits.remove(0);
    assert_eq!(merge.subject, "merge");
    assert_eq!(merge.parents.len(), 2);
    let rest = all_oids_from(&h, s.session, 1, 1);
    for p in &merge.parents {
        assert_eq!(p.len(), 40);
        assert!(rest.contains(p), "parent {p} comes on a later page");
    }
    assert_all_reaped(&h);
}

#[test]
fn wrong_cursor_is_busy_and_unknown_or_replaced_sessions_expire() {
    let t = linear_repo(3);
    let h = History::default();
    let s = h.start(&git(), sid(1, 1), &root(t.path()), "HEAD").unwrap();
    assert_eq!(h.page(s.session, 1, 2).unwrap_err().code, ErrorCode::HistoryBusy);
    assert_eq!(
        h.page(sid(9, 9), 0, 2).unwrap_err().code,
        ErrorCode::HistorySessionExpired
    );
    h.page(s.session, 0, 1).unwrap();
    h.start(&git(), sid(1, 2), &root(t.path()), "HEAD").unwrap();
    assert_eq!(
        h.page(s.session, 1, 1).unwrap_err().code,
        ErrorCode::HistorySessionExpired
    );
    assert_all_reaped(&h);
}

#[test]
fn a_waiting_page_wakes_when_its_session_is_replaced() {
    let t = tempdir();
    let slow = fake_log(t.path(), "sleep 5");
    let h = Arc::new(History::default());
    let s = h.start(&slow, sid(1, 1), t.path(), "HEAD").unwrap();
    let h2 = h.clone();
    let waiter = thread::spawn(move || {
        let start = Instant::now();
        (h2.page(s.session, 0, 10), start.elapsed())
    });
    wait_for("page in flight", || session_of(&h, sid(1, 1)).lock().in_flight);
    h.close(sid(1, 2)).unwrap();
    let (r, took) = waiter.join().unwrap();
    assert_eq!(r.unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(took < Duration::from_secs(2), "took {took:?}");
    assert_all_reaped(&h);
}

#[test]
fn history_epoch_has_no_side_effect() {
    let t = linear_repo(2);
    let h = History::default();
    let e = h.epoch();
    h.close(sid(e, 0)).unwrap();
    let s = h.start(&git(), sid(e, 1), &root(t.path()), "HEAD").unwrap();
    let e2 = h.epoch();
    assert!(e2 > e);
    assert!(is_active(&h, s.session));
    assert_eq!(all_oids(&h, s.session, 10).len(), 2);
    assert_all_reaped(&h);
}

#[test]
fn calls_of_a_reloaded_page_cannot_cancel_the_new_page() {
    let t = linear_repo(3);
    let h = History::default();
    let e1 = h.epoch();
    h.close(sid(e1, 0)).unwrap();
    let e2 = h.epoch();
    h.close(sid(e2, 0)).unwrap();
    let s = h.start(&git(), sid(e2, 1), &root(t.path()), "HEAD").unwrap();

    let late = h.start(&git(), sid(e1, 15), &root(t.path()), "HEAD").unwrap_err();
    assert_eq!(late.code, ErrorCode::HistorySessionExpired);
    assert!(is_active(&h, s.session));
    assert_eq!(h.close(sid(e1, 15)).unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(is_active(&h, s.session));
    h.epoch();
    assert!(is_active(&h, s.session));
    assert_eq!(all_oids(&h, s.session, 2).len(), 3);
    assert_all_reaped(&h);
}

#[test]
fn large_valid_records_return_short_pages_at_the_byte_budget() {
    let t = tempdir();
    let subject = vec![b's'; 32 << 10];
    let mut bytes = Vec::new();
    for i in 0..600 {
        bytes.extend(record(&hex_oid(i), "", &subject));
    }
    let file = data_file(t.path(), "big.log", &bytes);
    let fake = fake_log(t.path(), &format!("cat {file}"));
    let h = History::default();
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    let shape = drain(&h, s.session, 500);
    let total: usize = shape.iter().map(|(n, _)| n).sum();
    assert_eq!(total, 600);
    assert!(shape.len() >= 5, "{shape:?}");
    for (n, done) in &shape[..shape.len() - 1] {
        assert!(!done);
        assert!(*n < 500 && *n > 100, "{shape:?}");
    }
    assert!(shape.last().unwrap().1);
    assert_all_reaped(&h);
}

#[test]
fn a_newer_start_cancels_a_pending_resolve_and_kills_rev_parse() {
    let t = tempdir();
    let slow_resolve = fake_git(t.path(), &format!("sleep 5; echo {A}"), "true");
    let quick = fake_log(t.path(), "true");
    let h = Arc::new(History::default());
    let h2 = h.clone();
    let root = t.path().to_path_buf();
    let pending = thread::spawn(move || {
        let start = Instant::now();
        (h2.start(&slow_resolve, sid(1, 1), &root, "HEAD"), start.elapsed())
    });
    thread::sleep(Duration::from_millis(300));
    let b = h.start(&quick, sid(1, 2), t.path(), "HEAD").unwrap();
    let (r, took) = pending.join().unwrap();
    assert_eq!(r.unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(took < Duration::from_secs(2), "rev-parse was not killed: {took:?}");
    assert!(is_active(&h, b.session));
    assert_all_reaped(&h);
}

#[test]
fn gated_resolve_older_start_finishing_last_does_not_win() {
    let t = linear_repo(3);
    let g = gates(&[sid(1, 1)]);
    let h = Arc::new(History::default().with_hooks(Hooks {
        before_resolve: gate_hook(&g),
        before_publish: None,
    }));
    let h2 = h.clone();
    let r = root(t.path());
    let r2 = r.clone();
    let a = thread::spawn(move || h2.start(&git(), sid(1, 1), &r2, "HEAD"));
    g[&sid(1, 1)].wait_entered();
    let b = h.start(&git(), sid(1, 2), &r, "HEAD").unwrap();
    g[&sid(1, 1)].open();
    assert_eq!(a.join().unwrap().unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(is_active(&h, b.session));
    assert_eq!(h.close(sid(1, 1)).unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(is_active(&h, b.session));
    assert_eq!(all_oids(&h, b.session, 2).len(), 3);
    assert_all_reaped(&h);
}

#[test]
fn gated_resolve_close_then_newer_start_leaves_only_the_newest() {
    let t = linear_repo(2);
    let g = gates(&[sid(1, 1)]);
    let h = Arc::new(History::default().with_hooks(Hooks {
        before_resolve: gate_hook(&g),
        before_publish: None,
    }));
    let h2 = h.clone();
    let r = root(t.path());
    let r2 = r.clone();
    let a = thread::spawn(move || h2.start(&git(), sid(1, 1), &r2, "HEAD"));
    g[&sid(1, 1)].wait_entered();
    h.close(sid(1, 2)).unwrap();
    let b = h.start(&git(), sid(1, 3), &r, "HEAD").unwrap();
    g[&sid(1, 1)].open();
    assert_eq!(a.join().unwrap().unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(is_active(&h, b.session));
    assert_eq!(h.slot().latest, Some(sid(1, 3)));
    assert_all_reaped(&h);
}

#[test]
fn a_newer_intent_between_spawn_and_publish_kills_the_unpublished_log() {
    let t = tempdir();
    let fake = fake_log(t.path(), "sleep 5");
    let g = gates(&[sid(1, 1)]);
    let h = Arc::new(History::default().with_hooks(Hooks {
        before_resolve: None,
        before_publish: gate_hook(&g),
    }));
    let h2 = h.clone();
    let f2 = fake.clone();
    let r = t.path().to_path_buf();
    let a = thread::spawn(move || h2.start(&f2, sid(1, 1), &r, "HEAD"));
    g[&sid(1, 1)].wait_entered();
    assert!(session_of(&h, sid(1, 1)).lock().spawned);
    h.close(sid(1, 2)).unwrap();
    g[&sid(1, 1)].open();
    assert_eq!(a.join().unwrap().unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(h.slot().session.is_none());
    assert_all_reaped(&h);
}

#[test]
fn shutdown_cancels_a_held_resolve_and_an_unpublished_log() {
    let t = tempdir();
    let fake = fake_log(t.path(), "sleep 5");
    for publish in [false, true] {
        let g = gates(&[sid(1, 1)]);
        let hooks = if publish {
            Hooks {
                before_resolve: None,
                before_publish: gate_hook(&g),
            }
        } else {
            Hooks {
                before_resolve: gate_hook(&g),
                before_publish: None,
            }
        };
        let h = Arc::new(History::default().with_hooks(hooks));
        let h2 = h.clone();
        let f2 = fake.clone();
        let r = t.path().to_path_buf();
        let a = thread::spawn(move || h2.start(&f2, sid(1, 1), &r, "HEAD"));
        g[&sid(1, 1)].wait_entered();
        let start = Instant::now();
        h.shutdown();
        assert!(start.elapsed() < Duration::from_millis(1500));
        g[&sid(1, 1)].open();
        assert_eq!(a.join().unwrap().unwrap_err().code, ErrorCode::HistorySessionExpired);
        assert_eq!(session_of(&h, sid(1, 1)).lock().spawned, publish);
        assert_eq!(
            h.start(&fake, sid(1, 2), t.path(), "HEAD").unwrap_err().code,
            ErrorCode::HistorySessionExpired
        );
        assert_all_reaped(&h);
    }
}

#[test]
fn shutdown_ends_a_running_session() {
    let t = tempdir();
    let h = History::default();
    let s = h
        .start(&fake_log(t.path(), "sleep 5"), sid(1, 1), t.path(), "HEAD")
        .unwrap();
    h.shutdown();
    assert!(session_of(&h, s.session).lock().supervisor_done);
    assert_all_reaped(&h);
}

#[test]
fn a_parse_error_fails_at_once_while_git_still_runs() {
    let t = tempdir();
    let file = data_file(t.path(), "bad.log", b"garbage\0x\0y\0z\0w\0");
    let h = History::default();
    let s = h
        .start(
            &fake_log(t.path(), &format!("cat {file}; sleep 5")),
            sid(1, 1),
            t.path(),
            "HEAD",
        )
        .unwrap();
    let start = Instant::now();
    assert_eq!(h.page(s.session, 0, 10).unwrap_err().code, ErrorCode::GitFailed);
    assert!(start.elapsed() < Duration::from_secs(2));
    assert_all_reaped(&h);
}

#[test]
fn two_concurrent_pages_with_one_cursor_move_the_position_once() {
    let t = tempdir();
    let file = data_file(t.path(), "one.log", &record(A, "", b"one"));
    let fake = fake_log(t.path(), &format!("sleep 1; cat {file}"));
    let h = Arc::new(History::default());
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    let h2 = h.clone();
    let first = thread::spawn(move || h2.page(s.session, 0, 10));
    wait_for("first page in flight", || session_of(&h, sid(1, 1)).lock().in_flight);
    assert_eq!(h.page(s.session, 0, 10).unwrap_err().code, ErrorCode::HistoryBusy);
    let page = first.join().unwrap().unwrap();
    assert_eq!(page.commits.len(), 1);
    assert_eq!(session_of(&h, sid(1, 1)).lock().position, 1);
    assert_eq!(h.page(s.session, 0, 10).unwrap_err().code, ErrorCode::HistoryBusy);
    assert!(h.page(s.session, 1, 10).unwrap().done);
    assert_all_reaped(&h);
}

#[test]
fn fake_git_failures_are_errors_never_short_pages() {
    let t = tempdir();
    let mut cut = record(A, "", b"one");
    cut.extend_from_slice(format!("{B}\0\0Ann\0").as_bytes());
    let cut = data_file(t.path(), "cut.log", &cut);
    let big = data_file(t.path(), "big.log", &record(A, "", &vec![b'x'; 100 << 10]));
    let one = data_file(t.path(), "one.log", &record(A, "", b"one"));
    let cases: Vec<(String, ErrorCode)> = vec![
        (format!("cat {cut}"), ErrorCode::GitFailed),
        (
            format!("cat {one}; echo 'fatal: bad object' >&2; exit 1"),
            ErrorCode::GitFailed,
        ),
        ("sleep 5".into(), ErrorCode::GitTimeout),
        (format!("cat {one}; exec 1>&-; sleep 5"), ErrorCode::GitTimeout),
        (format!("cat {big}"), ErrorCode::OutputTooLarge),
        ("head -c 70000 /dev/zero | tr '\\0' a".into(), ErrorCode::OutputTooLarge),
        ("printf abc".into(), ErrorCode::GitFailed),
    ];
    for (i, (log, code)) in cases.into_iter().enumerate() {
        let h = History::new(short(600));
        let fake = fake_log(t.path(), &log);
        let s = h.start(&fake, sid(1, i as u64 + 1), t.path(), "HEAD").unwrap();
        let start = Instant::now();
        let err = h.page(s.session, 0, 10).unwrap_err();
        assert_eq!(err.code, code, "{log}: {err:?}");
        assert!(start.elapsed() < Duration::from_secs(3), "{log}");
        if log.contains("exit 1") {
            assert!(err.detail.as_deref().unwrap_or("").contains("fatal: bad object"));
        }
        assert_eq!(h.page(s.session, 0, 10).unwrap_err(), err, "terminal: {log}");
        assert_all_reaped(&h);
    }
}

#[test]
fn a_timeout_after_a_partial_page_makes_the_session_terminal() {
    let t = tempdir();
    let mut two = record(A, "", b"one");
    two.extend(record(B, "", b"two"));
    let file = data_file(t.path(), "two.log", &two);
    let h = History::new(short(500));
    let fake = fake_log(t.path(), &format!("cat {file}; sleep 5"));
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    assert_eq!(h.page(s.session, 0, 1).unwrap().commits.len(), 1);
    let err = h.page(s.session, 1, 10).unwrap_err();
    assert_eq!(err.code, ErrorCode::GitTimeout);
    assert_eq!(h.page(s.session, 1, 10).unwrap_err(), err);
    assert_eq!(h.page(s.session, 2, 10).unwrap_err(), err);
    assert_all_reaped(&h);
}

#[test]
fn a_descendant_holding_stderr_does_not_hold_the_page() {
    let t = tempdir();
    let file = data_file(t.path(), "one.log", &record(A, "", b"one"));
    let h = History::default();
    let fake = fake_log(t.path(), &format!("sleep 5 >/dev/null & cat {file}"));
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    let start = Instant::now();
    let page = h.page(s.session, 0, 10).unwrap();
    assert!(page.done);
    assert_eq!(page.commits.len(), 1);
    assert!(start.elapsed() < Duration::from_secs(3), "{:?}", start.elapsed());
    assert_all_reaped(&h);
}

#[test]
fn cancel_with_a_full_queue_and_no_consumer_ends_everything() {
    let t = tempdir();
    let many: Vec<u8> = (0..3000).flat_map(|i| record(&hex_oid(i), "", b"one")).collect();
    let file = data_file(t.path(), "many.log", &many);
    let h = History::default();
    let fake = fake_log(t.path(), &format!("cat {file}; sleep 5"));
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    let session = session_of(&h, s.session);
    wait_for("full queue", || session.lock().queue.len() >= 2000);
    h.close(sid(1, 2)).unwrap();
    assert_all_reaped(&h);
    wait_for("stdout reader end", || session.lock().stdout_eof);
}

#[test]
fn empty_output_is_one_empty_done_page() {
    let t = tempdir();
    let h = History::default();
    let s = h
        .start(&fake_log(t.path(), "true"), sid(1, 1), t.path(), "HEAD")
        .unwrap();
    assert_eq!(drain(&h, s.session, 10), vec![(0, true)]);
    assert_all_reaped(&h);
}

#[test]
fn non_utf8_subject_from_git_is_lossy() {
    let t = tempdir();
    let file = data_file(t.path(), "l.log", &record(A, "", b"caf\xe9"));
    let h = History::default();
    let s = h
        .start(&fake_log(t.path(), &format!("cat {file}")), sid(1, 1), t.path(), "HEAD")
        .unwrap();
    let page = h.page(s.session, 0, 10).unwrap();
    assert_eq!(page.commits[0].subject, "caf\u{fffd}");
    assert_all_reaped(&h);
}

// 50 000 commits, a merge every 50. Run: cargo test --release -- --ignored history_50k --nocapture
#[test]
#[ignore]
fn history_50k() {
    let dir = crate::test_support::test_root().join("../fixtures/history-50k");
    if !dir.join(".git").exists() {
        std::fs::create_dir_all(&dir).unwrap();
        sh(&dir, &["init", "-q"]);
        let mut stream = String::new();
        let mut side = 0;
        for i in 1..=50_000usize {
            if i % 50 == 0 {
                side += 1;
                stream.push_str(&format!(
                    "commit refs/heads/side\nmark :{}\ncommitter Side <s@e> {} +0000\ndata 7\nside {:02}\nfrom :{}\nM 644 inline side.txt\ndata 2\n{}\n\n",
                    100_000 + side,
                    1_700_000_000 + i,
                    side % 100,
                    i - 1,
                    side % 10
                ));
            }
            let msg = format!("commit {i}");
            stream.push_str(&format!(
                "commit refs/heads/main\nmark :{i}\ncommitter Main <m@e> {} +0000\ndata {}\n{msg}\n",
                1_700_000_000 + i,
                msg.len()
            ));
            if i > 1 {
                stream.push_str(&format!("from :{}\n", i - 1));
            }
            if i % 50 == 0 {
                stream.push_str(&format!("merge :{}\n", 100_000 + side));
            }
            stream.push_str(&format!(
                "M 644 inline f.txt\ndata {}\n{i}\n\n",
                i.to_string().len() + 1
            ));
        }
        let mut cmd = std::process::Command::new("git");
        cmd.args(["fast-import", "--quiet"])
            .current_dir(&dir)
            .env("GIT_CEILING_DIRECTORIES", crate::test_support::test_root().join(".."))
            .stdin(std::process::Stdio::piped());
        let mut child = crate::git::process::spawn(&mut cmd).unwrap();
        use std::io::Write;
        child.stdin.take().unwrap().write_all(stream.as_bytes()).unwrap();
        assert!(child.wait().unwrap().success());
        sh(&dir, &["reset", "-q", "--hard", "main"]);
    }
    let dir = root(&dir);
    let h = History::default();
    let start = Instant::now();
    let s = h.start(&git(), sid(1, 1), &dir, "refs/heads/main").unwrap();
    let mut cursor = 0;
    let mut page_no = 0;
    loop {
        let t = Instant::now();
        let p = h.page(s.session, cursor, 500).unwrap();
        page_no += 1;
        cursor += p.commits.len();
        if page_no == 1 || page_no == 50 {
            println!("page {page_no}: {:?} (since start {:?})", t.elapsed(), start.elapsed());
        }
        if p.done {
            break;
        }
    }
    println!("whole walk: {cursor} commits in {:?}, {page_no} pages", start.elapsed());
    assert_eq!(cursor, 51_000);
    assert_all_reaped(&h);
}

// Batch 1 review (Codex chat-002 msg-003).

#[test]
fn shutdown_kills_and_reaps_a_running_resolve_before_it_returns() {
    let t = tempdir();
    let pid_file = t.path().join("resolve.pid");
    let fake = fake_git(
        t.path(),
        &format!("echo $$ > \"$dir/resolve.pid\"; sleep 30; echo {A}"),
        "true",
    );
    let h = Arc::new(History::default());
    let h2 = h.clone();
    let r = t.path().to_path_buf();
    let pending = thread::spawn(move || h2.start(&fake, sid(1, 1), &r, "HEAD"));
    wait_for("resolve pid", || {
        std::fs::read_to_string(&pid_file).is_ok_and(|s| !s.trim().is_empty())
    });
    let pid: i32 = std::fs::read_to_string(&pid_file).unwrap().trim().parse().unwrap();
    h.shutdown();
    let alive_on_return = unsafe { libc::kill(pid, 0) } == 0;
    let result = pending.join().unwrap();
    assert_eq!(result.unwrap_err().code, ErrorCode::HistorySessionExpired);
    assert!(
        !alive_on_return,
        "shutdown returned before resolve was killed and reaped"
    );
}

#[test]
fn shutdown_reaps_the_resolve_of_a_replaced_session() {
    let t = tempdir();
    let pid_file = t.path().join("old.pid");
    let slow = fake_git(
        t.path(),
        &format!("echo $$ > \"$dir/old.pid\"; sleep 30; echo {A}"),
        "true",
    );
    let quick = fake_log(t.path(), "sleep 30");
    let g = gates(&[sid(1, 2)]);
    let h = Arc::new(History::default().with_hooks(Hooks {
        before_resolve: gate_hook(&g),
        before_publish: None,
    }));
    let h2 = h.clone();
    let r = t.path().to_path_buf();
    let old = thread::spawn(move || h2.start(&slow, sid(1, 1), &r, "HEAD"));
    wait_for("old resolve pid", || {
        std::fs::read_to_string(&pid_file).is_ok_and(|s| !s.trim().is_empty())
    });
    let pid: i32 = std::fs::read_to_string(&pid_file).unwrap().trim().parse().unwrap();
    let h3 = h.clone();
    let r = t.path().to_path_buf();
    let newer = thread::spawn(move || h3.start(&quick, sid(1, 2), &r, "HEAD"));
    g[&sid(1, 2)].wait_entered();
    h.shutdown();
    let alive_on_return = unsafe { libc::kill(pid, 0) } == 0;
    g[&sid(1, 2)].open();
    let _ = old.join().unwrap();
    let _ = newer.join().unwrap();
    assert!(!alive_on_return, "the replaced session's resolve outlived shutdown");
    assert_all_reaped(&h);
}

#[test]
fn a_start_cancelled_before_its_resolve_spawns_no_process() {
    let t = tempdir();
    let pid_file = t.path().join("never.pid");
    let fake = fake_git(t.path(), &format!("echo $$ > \"$dir/never.pid\"; echo {A}"), "true");
    let g = gates(&[sid(1, 1)]);
    let h = Arc::new(History::default().with_hooks(Hooks {
        before_resolve: gate_hook(&g),
        before_publish: None,
    }));
    let h2 = h.clone();
    let r = t.path().to_path_buf();
    let a = thread::spawn(move || h2.start(&fake, sid(1, 1), &r, "HEAD"));
    g[&sid(1, 1)].wait_entered();
    h.shutdown();
    g[&sid(1, 1)].open();
    assert_eq!(a.join().unwrap().unwrap_err().code, ErrorCode::HistorySessionExpired);
    thread::sleep(Duration::from_millis(100));
    assert!(!pid_file.exists(), "rev-parse was spawned after the cancel");
}

#[test]
fn a_stderr_read_error_is_not_success() {
    let s = Session::new(sid(1, 1));
    {
        let mut g = s.lock();
        g.stdout_eof = true;
        g.exit = Some(true);
    }
    let dir = std::fs::File::open(env!("CARGO_MANIFEST_DIR")).unwrap();
    let fd: std::os::fd::OwnedFd = dir.into();
    read_stderr(&s, Some(ChildStderr::from(fd)));
    let g = s.lock();
    assert!(
        matches!(&g.end, Some(Err(e)) if e.code == ErrorCode::GitFailed),
        "stderr I/O error was accepted as EOF"
    );
}

#[test]
fn a_cut_record_fails_before_the_child_exits() {
    let t = tempdir();
    let h = History::new(short(3000));
    let fake = fake_log(t.path(), "printf abc; exec 1>&-; sleep 5");
    let s = h.start(&fake, sid(1, 1), t.path(), "HEAD").unwrap();
    let start = Instant::now();
    let err = h.page(s.session, 0, 10).unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed, "{err:?}");
    assert!(start.elapsed() < Duration::from_secs(1), "{:?}", start.elapsed());
    assert_all_reaped(&h);
}

#[test]
fn the_queue_stays_within_its_byte_limit() {
    let t = tempdir();
    let data: Vec<u8> = (0..5).flat_map(|i| record(&hex_oid(i), "", &vec![b'x'; 700])).collect();
    let file = data_file(t.path(), "queue.log", &data);
    let h = History::new(Limits {
        queue_bytes: 1500,
        ..Limits::default()
    });
    let s = h
        .start(
            &fake_log(t.path(), &format!("cat {file}; sleep 5")),
            sid(1, 1),
            t.path(),
            "HEAD",
        )
        .unwrap();
    let session = session_of(&h, s.session);
    wait_for("producer waits for room", || session.lock().producer_waiting);
    let (len, used) = {
        let g = session.lock();
        (g.queue.len(), g.queued_bytes)
    };
    assert_eq!(len, 1);
    assert!(used <= 1500, "{used}");
    assert_eq!(h.page(s.session, 0, 2).unwrap().commits.len(), 2);
    h.close(sid(1, 2)).unwrap();
    assert_all_reaped(&h);
}

#[test]
fn a_queue_limit_below_one_record_is_an_error_not_a_hang() {
    let t = tempdir();
    let file = data_file(t.path(), "one.log", &record(A, "", &vec![b'x'; 700]));
    let h = History::new(Limits {
        queue_bytes: 100,
        page_timeout: Duration::from_secs(3),
        ..Limits::default()
    });
    let s = h
        .start(&fake_log(t.path(), &format!("cat {file}")), sid(1, 1), t.path(), "HEAD")
        .unwrap();
    let start = Instant::now();
    assert_eq!(h.page(s.session, 0, 2).unwrap_err().code, ErrorCode::OutputTooLarge);
    assert!(start.elapsed() < Duration::from_secs(1));
    assert_all_reaped(&h);
}

#[test]
fn the_record_limit_counts_the_nul_bytes() {
    let head = format!("{A}\0\0Ann\x001700000000\0").len();
    let exact = record(A, "", &vec![b's'; 1000 - head - 1]);
    assert_eq!(exact.len(), 1000);
    let mut r = Cursor::new(exact);
    let Next::Record(_, size) = read_record(&mut r, 1000).unwrap() else {
        panic!()
    };
    assert_eq!(size, 1000);
    let mut r = Cursor::new(record(A, "", &vec![b's'; 1000 - head]));
    assert_eq!(read_record(&mut r, 1000).unwrap_err().code, ErrorCode::OutputTooLarge);
}
