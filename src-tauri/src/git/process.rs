use std::io::{self, Read, Write};
use std::os::unix::process::CommandExt;
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, mpsc};
use std::time::{Duration, Instant};

#[derive(Debug)]
pub struct Captured {
    pub status: ExitStatus,
    pub stdout: Vec<u8>,
    pub stderr: Vec<u8>,
}

const AFTER_EXIT_GRACE: Duration = Duration::from_millis(200);

// Runs a short probe with one deadline for the exit and the output.
// The child gets its own process group; the group is killed at the end, so a background
// descendant that holds stdout open cannot block the read. Output is read while the child
// runs (no full-pipe stall) and only the first `cap` bytes of each stream are kept.
// Returns `Ok(None)` on timeout.
pub fn run_with_deadline(cmd: Command, timeout: Duration, cap: usize) -> io::Result<Option<Captured>> {
    let (mut child, pgid) = spawn_in_group(cmd)?;
    let deadline = Instant::now() + timeout;

    let (tx, rx) = mpsc::channel::<(u8, Vec<u8>)>();
    for (idx, stream) in [
        (0u8, child.stdout.take().map(|s| Box::new(s) as Box<dyn Read + Send>)),
        (1u8, child.stderr.take().map(|s| Box::new(s) as Box<dyn Read + Send>)),
    ] {
        let tx = tx.clone();
        std::thread::spawn(move || {
            let mut kept = Vec::new();
            if let Some(mut r) = stream {
                let mut chunk = [0u8; 8192];
                loop {
                    match r.read(&mut chunk) {
                        Ok(0) | Err(_) => break,
                        Ok(n) => {
                            let room = cap.saturating_sub(kept.len());
                            kept.extend_from_slice(&chunk[..n.min(room)]);
                        }
                    }
                }
            }
            let _ = tx.send((idx, kept));
        });
    }
    drop(tx);

    let status = loop {
        match child.try_wait()? {
            Some(s) => break Some(s),
            None if Instant::now() >= deadline => break None,
            None => std::thread::sleep(Duration::from_millis(10)),
        }
    };
    kill_group(pgid);
    let Some(status) = status else {
        let _ = child.wait();
        return Ok(None);
    };

    let mut out = [Vec::new(), Vec::new()];
    for _ in 0..2 {
        let wait = deadline.saturating_duration_since(Instant::now()).max(AFTER_EXIT_GRACE);
        match rx.recv_timeout(wait) {
            Ok((idx, buf)) => out[idx as usize] = buf,
            Err(_) => return Ok(None),
        }
    }
    let [stdout, stderr] = out;
    Ok(Some(Captured { status, stdout, stderr }))
}

static SPAWN_LOCK: Mutex<()> = Mutex::new(());

// On macOS, Rust std makes a pipe with pipe() and sets FD_CLOEXEC in a second step. A child
// that another thread spawns between the two steps inherits the pipe and holds it open, so a
// reader can wait for EOF until that unrelated child exits. Every spawn of this app goes
// through this function; it does not protect code that spawns or opens pipes without it.
pub fn spawn(cmd: &mut Command) -> io::Result<Child> {
    let _guard = SPAWN_LOCK.lock().unwrap_or_else(|p| p.into_inner());
    cmd.spawn()
}

pub fn spawn_in_group(mut cmd: Command) -> io::Result<(Child, libc::pid_t)> {
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0);
    let child = spawn(&mut cmd)?;
    let pgid = child.id() as libc::pid_t;
    Ok((child, pgid))
}

#[cfg(test)]
thread_local! {
    pub static FAIL_INPUT: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

// `spawn_in_group` with bytes on stdin. The input is small (below the pipe buffer), so it is
// written and stdin closed before the caller collects the output. A write error (the child
// closed stdin early) kills the group and reaps the child.
pub fn spawn_with_input(mut cmd: Command, input: &[u8]) -> Result<(Child, libc::pid_t), Limited> {
    cmd.stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0);
    let mut child = spawn(&mut cmd).map_err(Limited::Spawn)?;
    let pgid = child.id() as libc::pid_t;
    let mut stdin = child.stdin.take();
    let written = match stdin.as_mut() {
        Some(w) => w.write_all(input),
        None => Err(io::Error::other("stdin is not a pipe")),
    };
    #[cfg(test)]
    let written = written.and_then(|()| {
        if FAIL_INPUT.with(|f| f.get()) {
            Err(io::Error::other("forced input failure (test)"))
        } else {
            Ok(())
        }
    });
    drop(stdin);
    if let Err(e) = written {
        kill_group(pgid);
        let _ = child.wait();
        return Err(Limited::Input(e));
    }
    Ok((child, pgid))
}

pub fn kill_group(pgid: libc::pid_t) {
    // SAFETY: killpg only sends a signal; ESRCH (group already gone) is fine.
    unsafe {
        libc::killpg(pgid, libc::SIGKILL);
    }
}

#[derive(Debug)]
pub enum Limited {
    Spawn(io::Error),
    Timeout,
    TooLarge,
    Io(io::Error),
    Input(io::Error),
    Cancelled,
}

enum Chunk {
    Done(u8, Vec<u8>),
    TooLarge,
    Failed(io::Error),
}

// Runs a command whose whole output is the result (structured data, not a probe).
// Same process-group handling as `run_with_deadline`, but a stream larger than `max_bytes`
// or a read error is an error: a cut output must never look like a complete one.
pub fn run_limited(cmd: Command, timeout: Duration, max_bytes: usize) -> Result<Captured, Limited> {
    let (child, pgid) = spawn_in_group(cmd).map_err(Limited::Spawn)?;
    collect_limited(child, pgid, timeout, max_bytes, None)
}

// The output part of `run_limited`, for a child that the caller spawned with `spawn_in_group`
// (so the caller can register its group before anything else happens). A flag set by another
// thread stops it. The child is reaped on every path.
pub fn collect_limited(
    mut child: Child,
    pgid: libc::pid_t,
    timeout: Duration,
    max_bytes: usize,
    cancel: Option<&AtomicBool>,
) -> Result<Captured, Limited> {
    let deadline = Instant::now() + timeout;

    let (tx, rx) = mpsc::channel::<Chunk>();
    for (idx, stream) in [
        (0u8, child.stdout.take().map(|s| Box::new(s) as Box<dyn Read + Send>)),
        (1u8, child.stderr.take().map(|s| Box::new(s) as Box<dyn Read + Send>)),
    ] {
        let tx = tx.clone();
        std::thread::spawn(move || {
            let mut kept = Vec::new();
            if let Some(mut r) = stream {
                let mut chunk = [0u8; 8192];
                loop {
                    match r.read(&mut chunk) {
                        Ok(0) => break,
                        Ok(n) if kept.len() + n > max_bytes => {
                            let _ = tx.send(Chunk::TooLarge);
                            return;
                        }
                        Ok(n) => kept.extend_from_slice(&chunk[..n]),
                        Err(e) if e.kind() == io::ErrorKind::Interrupted => {}
                        Err(e) => {
                            let _ = tx.send(Chunk::Failed(e));
                            return;
                        }
                    }
                }
            }
            let _ = tx.send(Chunk::Done(idx, kept));
        });
    }
    drop(tx);

    let fail = |child: &mut Child, err: Limited| {
        kill_group(pgid);
        let _ = child.wait();
        Err(err)
    };

    let mut out = [None, None];
    let status = loop {
        match rx.try_recv() {
            Ok(Chunk::Done(idx, buf)) => out[idx as usize] = Some(buf),
            Ok(Chunk::TooLarge) => return fail(&mut child, Limited::TooLarge),
            Ok(Chunk::Failed(e)) => return fail(&mut child, Limited::Io(e)),
            Err(_) => {}
        }
        if cancel.is_some_and(|c| c.load(Ordering::SeqCst)) {
            return fail(&mut child, Limited::Cancelled);
        }
        match child.try_wait() {
            Ok(Some(s)) => break s,
            Ok(None) if Instant::now() >= deadline => return fail(&mut child, Limited::Timeout),
            Ok(None) => std::thread::sleep(Duration::from_millis(5)),
            Err(e) => return fail(&mut child, Limited::Io(e)),
        }
    };
    kill_group(pgid);

    while out.iter().any(Option::is_none) {
        let wait = deadline.saturating_duration_since(Instant::now()).max(AFTER_EXIT_GRACE);
        match rx.recv_timeout(wait) {
            Ok(Chunk::Done(idx, buf)) => out[idx as usize] = Some(buf),
            Ok(Chunk::TooLarge) => return Err(Limited::TooLarge),
            Ok(Chunk::Failed(e)) => return Err(Limited::Io(e)),
            Err(_) => return Err(Limited::Timeout),
        }
    }
    let [stdout, stderr] = out.map(Option::unwrap_or_default);
    Ok(Captured { status, stdout, stderr })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sh(script: &str) -> Command {
        let mut c = Command::new("/bin/sh");
        c.args(["-c", script]);
        c
    }

    #[test]
    fn returns_output_and_status() {
        let c = run_with_deadline(sh("echo out; echo err >&2; exit 3"), Duration::from_secs(5), 1024)
            .unwrap()
            .unwrap();
        assert_eq!(c.status.code(), Some(3));
        assert_eq!(c.stdout, b"out\n");
        assert_eq!(c.stderr, b"err\n");
    }

    #[test]
    fn times_out_when_the_child_hangs() {
        let start = Instant::now();
        assert!(
            run_with_deadline(sh("sleep 5"), Duration::from_millis(300), 1024)
                .unwrap()
                .is_none()
        );
        assert!(start.elapsed() < Duration::from_secs(2));
    }

    #[test]
    fn a_descendant_holding_stdout_does_not_block() {
        let start = Instant::now();
        let c = run_with_deadline(sh("sleep 5 & echo 'git version 2.50.0'"), Duration::from_secs(3), 1024)
            .unwrap()
            .unwrap();
        assert_eq!(c.stdout, b"git version 2.50.0\n");
        assert!(start.elapsed() < Duration::from_secs(2), "took {:?}", start.elapsed());
    }

    #[test]
    fn output_larger_than_the_pipe_buffer_does_not_stall() {
        let c = run_with_deadline(
            sh("echo first; head -c 400000 /dev/zero | tr '\\0' x; echo"),
            Duration::from_secs(5),
            64,
        )
        .unwrap()
        .unwrap();
        assert!(c.status.success());
        assert_eq!(c.stdout.len(), 64);
        assert!(c.stdout.starts_with(b"first\n"));
    }

    #[test]
    fn limited_returns_full_output_larger_than_the_pipe_buffer() {
        let c = run_limited(
            sh("echo first; head -c 400000 /dev/zero | tr '\\0' x; echo; echo err >&2"),
            Duration::from_secs(5),
            1 << 20,
        )
        .unwrap();
        assert!(c.status.success());
        assert_eq!(c.stdout.len(), 6 + 400000 + 1);
        assert_eq!(c.stderr, b"err\n");
    }

    #[test]
    fn limited_overflow_is_an_error_not_a_cut_output() {
        let start = Instant::now();
        let r = run_limited(
            sh("head -c 400000 /dev/zero | tr '\\0' x; sleep 5"),
            Duration::from_secs(10),
            100_000,
        );
        assert!(matches!(r, Err(Limited::TooLarge)), "{r:?}");
        assert!(start.elapsed() < Duration::from_secs(2), "took {:?}", start.elapsed());
    }

    #[test]
    fn limited_exact_size_is_not_an_overflow() {
        let c = run_limited(sh("printf abcd"), Duration::from_secs(5), 4).unwrap();
        assert_eq!(c.stdout, b"abcd");
    }

    #[test]
    fn limited_times_out_when_the_child_hangs() {
        let start = Instant::now();
        let r = run_limited(sh("echo partial; sleep 5"), Duration::from_millis(300), 1024);
        assert!(matches!(r, Err(Limited::Timeout)), "{r:?}");
        assert!(start.elapsed() < Duration::from_secs(2));
    }

    #[test]
    fn limited_a_descendant_holding_stdout_does_not_block() {
        let start = Instant::now();
        let c = run_limited(sh("sleep 5 & echo done"), Duration::from_secs(3), 1024).unwrap();
        assert_eq!(c.stdout, b"done\n");
        assert!(start.elapsed() < Duration::from_secs(2), "took {:?}", start.elapsed());
    }

    #[test]
    fn limited_missing_program_is_a_spawn_error() {
        let r = run_limited(Command::new("/nonexistent/x"), Duration::from_secs(1), 16);
        assert!(matches!(r, Err(Limited::Spawn(_))), "{r:?}");
    }

    #[test]
    fn cancel_flag_stops_and_reaps_the_child() {
        let flag = std::sync::Arc::new(AtomicBool::new(false));
        let f2 = flag.clone();
        let setter = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(200));
            f2.store(true, Ordering::SeqCst);
        });
        let start = Instant::now();
        let (child, pgid) = spawn_in_group(sh("sleep 5")).unwrap();
        let r = collect_limited(child, pgid, Duration::from_secs(10), 16, Some(&flag));
        setter.join().unwrap();
        assert!(matches!(r, Err(Limited::Cancelled)), "{r:?}");
        assert!(start.elapsed() < Duration::from_secs(2));
    }
}
