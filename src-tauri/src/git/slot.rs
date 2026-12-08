// The request slot of M4 (docs/plans/completed/m4-details.md, Design → Request order and cancel), shared
// by the drawer details, the tab details and the file diff (docs/plans/completed/m5a-diff.md, Request
// slots). Only an intent newer than every intent seen so far claims a slot; it cancels the
// current read at once.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use super::history::SessionId;
use super::process::kill_group;
use crate::error::{AppError, AppResult, ErrorCode};

pub const SHUTDOWN_WAIT: Duration = Duration::from_secs(1);

pub fn cancelled() -> AppError {
    AppError::new(ErrorCode::Cancelled, "A newer request replaced this one.")
}

#[derive(Default)]
pub(crate) struct ReqState {
    pub cancelled: bool,
    pub pid: Option<libc::pid_t>,
    pub running: bool,
}

// One read. A cancel sets the flag (so `collect_limited` stops) and kills the process group that
// runs at that moment; a spawn happens only under the state lock and only while the request is
// not cancelled.
pub struct Request {
    // Read by the test hook only.
    #[cfg_attr(not(test), allow(dead_code))]
    pub(crate) id: SessionId,
    pub(crate) flag: AtomicBool,
    state: Mutex<ReqState>,
    pub(crate) changed: Condvar,
}

impl Request {
    pub fn new(id: SessionId) -> Self {
        Self {
            id,
            flag: AtomicBool::new(false),
            state: Mutex::new(ReqState::default()),
            changed: Condvar::new(),
        }
    }

    pub(crate) fn lock(&self) -> MutexGuard<'_, ReqState> {
        self.state.lock().unwrap_or_else(|p| p.into_inner())
    }

    pub fn cancel(&self) {
        let mut g = self.lock();
        g.cancelled = true;
        self.flag.store(true, Ordering::SeqCst);
        if let Some(pid) = g.pid {
            kill_group(pid);
        }
    }

    pub fn is_cancelled(&self) -> bool {
        self.lock().cancelled
    }

    // No process of this request is left (its last child is reaped).
    fn idle(&self) -> bool {
        !self.lock().running
    }

    fn wait_idle(&self, deadline: Instant) {
        let mut g = self.lock();
        while g.running {
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return;
            }
            g = match self.changed.wait_timeout(g, left) {
                Ok((g, _)) => g,
                Err(p) => p.into_inner().0,
            };
        }
    }
}

#[derive(Default)]
struct State {
    latest: Option<SessionId>,
    current: Option<Arc<Request>>,
    // Cancelled requests whose process may still be reaped; shutdown waits for them too.
    retired: Vec<Arc<Request>>,
    shutting_down: bool,
}

#[derive(Default)]
pub struct Slot {
    state: Mutex<State>,
}

impl Slot {
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|p| p.into_inner())
    }

    fn claim(state: &mut State, id: SessionId) -> AppResult<()> {
        if state.shutting_down || state.latest.is_some_and(|latest| id <= latest) {
            return Err(cancelled());
        }
        state.latest = Some(id);
        if let Some(old) = state.current.take() {
            old.cancel();
            state.retired.retain(|r| !r.idle());
            state.retired.push(old);
        }
        Ok(())
    }

    pub fn close(&self, id: SessionId) -> AppResult<()> {
        Self::claim(&mut self.state(), id)
    }

    // Claims the slot for `id` and runs `read` as its current request. A read that was cancelled
    // meanwhile ends as `cancelled`, whatever it returned.
    pub fn run<T>(&self, id: SessionId, read: impl FnOnce(&Request) -> AppResult<T>) -> AppResult<T> {
        let req = Arc::new(Request::new(id));
        {
            let mut state = self.state();
            Self::claim(&mut state, id)?;
            state.current = Some(req.clone());
        }
        let result = read(&req);
        {
            let mut state = self.state();
            if state.current.as_ref().is_some_and(|r| Arc::ptr_eq(r, &req)) {
                state.current = None;
            }
        }
        if req.is_cancelled() {
            return Err(cancelled());
        }
        result
    }
}

// App exit: every part first stops new work and cancels what runs, then all wait with one shared
// deadline (Design → Request slots, Exit).
pub trait Shutdown {
    fn cancel_all(&self);
    fn wait_until(&self, deadline: Instant);
}

impl Shutdown for Slot {
    // No new claims; the current read joins the retired ones, and all are cancelled.
    fn cancel_all(&self) {
        let all: Vec<Arc<Request>> = {
            let mut state = self.state();
            state.shutting_down = true;
            if let Some(r) = state.current.take() {
                state.retired.push(r);
            }
            state.retired.clone()
        };
        for r in &all {
            r.cancel();
        }
    }

    fn wait_until(&self, deadline: Instant) {
        let all = self.state().retired.clone();
        for r in &all {
            r.wait_idle(deadline);
        }
    }
}

pub fn shutdown_all(parts: &[&dyn Shutdown]) {
    let deadline = Instant::now() + SHUTDOWN_WAIT;
    for p in parts {
        p.cancel_all();
    }
    for p in parts {
        p.wait_until(deadline);
    }
}

#[cfg(test)]
pub fn shutdown(part: &dyn Shutdown) {
    shutdown_all(&[part]);
}

#[cfg(test)]
#[path = "slot_tests.rs"]
mod tests;
