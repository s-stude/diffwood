// The command that uses it comes in M4 Task 2.
#[cfg_attr(not(test), allow(dead_code))]
pub mod details;
pub mod history;
pub mod locate;
pub mod process;
pub mod refs;
pub mod repo;
pub mod runner;

pub use runner::Git;
