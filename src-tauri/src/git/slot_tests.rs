use super::*;
use crate::commands::{DetailsSlot, DetailsSlots};
use crate::git::Git;
use crate::git::file_diff::{FileDiffs, PathArg};
use crate::git::history::History;
use crate::git::runner::Version;
use crate::test_support::{cached_script, tempdir};
use std::path::Path;
use std::sync::Mutex;
use std::thread;

const A: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B: &str = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

fn sid(epoch: u64, seq: u64) -> SessionId {
    SessionId { epoch, seq }
}

// Every Git call writes its PID into `<dir>/pids` and sleeps, unless `<dir>/quick` exists; then
// `show` prints the parent B and the other calls fail at once.
fn slow_git() -> Git {
    Git::new(
        cached_script(
            "#!/bin/sh\nif [ -f \"$2/quick\" ]; then [ \"$3\" = show ] && echo bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; exit 2; fi\necho $$ >> \"$2/pids\"\nexec sleep 30\n",
        ),
        Version(2, 50, 0),
    )
}

fn pids(dir: &Path) -> Vec<libc::pid_t> {
    std::fs::read_to_string(dir.join("pids"))
        .unwrap_or_default()
        .lines()
        .filter_map(|l| l.parse().ok())
        .collect()
}

fn wait_pids(dir: &Path, n: usize) -> Vec<libc::pid_t> {
    let deadline = Instant::now() + Duration::from_secs(5);
    while pids(dir).len() < n {
        assert!(
            Instant::now() < deadline,
            "only {} of {n} processes started",
            pids(dir).len()
        );
        thread::sleep(Duration::from_millis(5));
    }
    pids(dir)
}

fn gone(pid: libc::pid_t) -> bool {
    unsafe { libc::kill(pid, 0) != 0 }
}

fn path() -> PathArg {
    PathArg {
        text: "f".into(),
        bytes: None,
    }
}

type Ended = thread::JoinHandle<(ErrorCode, Instant)>;

fn diff_read(diffs: &Arc<FileDiffs>, id: SessionId, dir: &Path) -> Ended {
    let (d, dir) = (diffs.clone(), dir.to_path_buf());
    thread::spawn(move || {
        let r = d.get(&slow_git(), id, &dir, A, Some(B), &path(), None);
        (r.map(|_| ()).unwrap_err().code, Instant::now())
    })
}

fn details_read(slots: &Arc<DetailsSlots>, slot: DetailsSlot, id: SessionId, dir: &Path) -> Ended {
    let (s, dir) = (slots.clone(), dir.to_path_buf());
    thread::spawn(move || {
        let r = s.get(slot).get(&slow_git(), id, &dir, A, Some(B));
        (r.map(|_| ()).unwrap_err().code, Instant::now())
    })
}

fn cancelled_by(handle: Ended, since: Instant, limit: Duration) {
    let (code, at) = handle.join().unwrap();
    assert_eq!(code, ErrorCode::Cancelled);
    assert!(
        at.duration_since(since) < limit,
        "ended after {:?}",
        at.duration_since(since)
    );
}

#[test]
fn a_newer_file_diff_cancels_an_older_slow_one_and_kills_its_group() {
    let diffs = Arc::new(FileDiffs::default());
    let slow = tempdir();
    let old = diff_read(&diffs, sid(1, 1), slow.path());
    let pid = wait_pids(slow.path(), 1)[0];
    let quick = tempdir();
    std::fs::write(quick.path().join("quick"), "").unwrap();
    let since = Instant::now();
    let err = diffs
        .get(&slow_git(), sid(1, 2), quick.path(), A, Some(B), &path(), None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed, "the newer read runs: {err:?}");
    cancelled_by(old, since, Duration::from_secs(1));
    assert!(gone(pid));
}

#[test]
fn close_file_diff_stops_a_slow_read() {
    let diffs = Arc::new(FileDiffs::default());
    let slow = tempdir();
    let old = diff_read(&diffs, sid(1, 1), slow.path());
    let pid = wait_pids(slow.path(), 1)[0];
    let since = Instant::now();
    diffs.close(sid(1, 2)).unwrap();
    cancelled_by(old, since, Duration::from_secs(1));
    assert!(gone(pid));
}

#[test]
fn the_slots_do_not_cancel_each_other() {
    let slots = Arc::new(DetailsSlots::default());
    let diffs = Arc::new(FileDiffs::default());
    let t = tempdir();
    let drawer = details_read(&slots, DetailsSlot::Drawer, sid(1, 1), t.path());
    let tab = details_read(&slots, DetailsSlot::Tab, sid(1, 2), t.path());
    let diff = diff_read(&diffs, sid(1, 3), t.path());
    let started = wait_pids(t.path(), 3);
    thread::sleep(Duration::from_millis(100));
    assert!(started.iter().all(|p| !gone(*p)), "all three reads still run");

    let since = Instant::now();
    slots.get(DetailsSlot::Tab).close(sid(1, 4)).unwrap();
    cancelled_by(tab, since, Duration::from_secs(1));
    thread::sleep(Duration::from_millis(100));
    assert!(!drawer.is_finished() && !diff.is_finished());

    let since = Instant::now();
    slots.get(DetailsSlot::Drawer).close(sid(1, 5)).unwrap();
    cancelled_by(drawer, since, Duration::from_secs(1));
    assert!(!diff.is_finished());
    let since = Instant::now();
    diffs.close(sid(1, 6)).unwrap();
    cancelled_by(diff, since, Duration::from_secs(1));
    assert!(started.iter().all(|p| gone(*p)));
}

#[test]
fn exit_cancels_slow_reads_in_all_four_slots_within_one_second() {
    let history = Arc::new(History::default());
    let slots = Arc::new(DetailsSlots::default());
    let diffs = Arc::new(FileDiffs::default());
    let t = tempdir();
    let (h, dir) = (history.clone(), t.path().to_path_buf());
    let hist = thread::spawn(move || {
        let r = h.start(&slow_git(), sid(1, 1), &dir, "HEAD");
        (r.map(|_| ()).unwrap_err().code, Instant::now())
    });
    let drawer = details_read(&slots, DetailsSlot::Drawer, sid(1, 2), t.path());
    let tab = details_read(&slots, DetailsSlot::Tab, sid(1, 3), t.path());
    let diff = diff_read(&diffs, sid(1, 4), t.path());
    let started = wait_pids(t.path(), 4);

    let since = Instant::now();
    crate::commands::shutdown(&history, &slots, &diffs);
    assert!(
        since.elapsed() < Duration::from_millis(1100),
        "took {:?}",
        since.elapsed()
    );
    for h in [drawer, tab, diff] {
        cancelled_by(h, since, Duration::from_secs(1));
    }
    let (code, at) = hist.join().unwrap();
    assert_eq!(code, ErrorCode::HistorySessionExpired);
    assert!(at.duration_since(since) < Duration::from_secs(1));
    assert!(started.iter().all(|p| gone(*p)));
    let err = diffs
        .get(&slow_git(), sid(9, 9), t.path(), A, Some(B), &path(), None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::Cancelled);
    assert_eq!(pids(t.path()).len(), 4, "no spawn after shutdown");
}

// A part whose processes are never reaped holds its wait until the deadline.
struct Stuck {
    log: Arc<Mutex<Vec<String>>>,
    name: &'static str,
}

impl Shutdown for Stuck {
    fn cancel_all(&self) {
        self.log.lock().unwrap().push(format!("cancel {}", self.name));
    }

    fn wait_until(&self, deadline: Instant) {
        self.log.lock().unwrap().push(format!("wait {}", self.name));
        thread::sleep(deadline.saturating_duration_since(Instant::now()));
    }
}

#[test]
fn all_parts_are_cancelled_first_and_share_one_deadline() {
    let log = Arc::new(Mutex::new(Vec::new()));
    let one = Stuck {
        log: log.clone(),
        name: "one",
    };
    let two = Stuck {
        log: log.clone(),
        name: "two",
    };
    let diffs = Arc::new(FileDiffs::default());
    let t = tempdir();
    let diff = diff_read(&diffs, sid(1, 1), t.path());
    wait_pids(t.path(), 1);
    let since = Instant::now();
    shutdown_all(&[&one, &two, &*diffs]);
    let took = since.elapsed();
    assert!(
        took >= Duration::from_millis(950) && took < Duration::from_millis(1200),
        "took {took:?}"
    );
    cancelled_by(diff, since, Duration::from_millis(300));
    assert_eq!(
        *log.lock().unwrap(),
        vec!["cancel one", "cancel two", "wait one", "wait two"]
    );
}
