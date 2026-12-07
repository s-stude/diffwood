use std::io::{self, Read};
use std::os::unix::process::CommandExt;
use std::process::{Command, ExitStatus, Stdio};
use std::sync::mpsc;
use std::time::{Duration, Instant};

pub struct Captured {
    pub status: ExitStatus,
    pub stdout: Vec<u8>,
    pub stderr: Vec<u8>,
}

const AFTER_EXIT_GRACE: Duration = Duration::from_millis(200);

/// Runs a short probe with one deadline for the exit and the output.
/// The child gets its own process group; the group is killed at the end, so a background
/// descendant that holds stdout open cannot block the read. Output is read while the child
/// runs (no full-pipe stall) and only the first `cap` bytes of each stream are kept.
/// Returns `Ok(None)` on timeout.
pub fn run_with_deadline(mut cmd: Command, timeout: Duration, cap: usize) -> io::Result<Option<Captured>> {
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0);
    let mut child = cmd.spawn()?;
    let pgid = child.id() as libc::pid_t;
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
    // SAFETY: killpg only sends a signal; ESRCH (group already gone) is fine.
    unsafe {
        libc::killpg(pgid, libc::SIGKILL);
    }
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
}
