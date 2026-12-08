pub mod details;
// The commands come in M5a Task 2.
#[cfg_attr(not(test), allow(dead_code))]
pub mod file_diff;
pub mod history;
pub mod locate;
pub mod process;
pub mod refs;
pub mod repo;
pub mod runner;

pub use runner::Git;
