use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    GitNotFound,
    GitUnusable,
    PathNotFound,
    NotADirectory,
    PermissionDenied,
    NotARepository,
    DubiousOwnership,
    BareRepository,
    PartialCloneUnsupported,
    GitFailed,
    GitTimeout,
    OutputTooLarge,
    RefNotFound,
    HistorySessionExpired,
    HistoryBusy,
    HistoryChanged,
    CommitNotFound,
    RangeInvalid,
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, thiserror::Error)]
#[error("{message}")]
pub struct AppError {
    pub code: ErrorCode,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl AppError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            detail: None,
        }
    }

    pub fn with_detail(mut self, detail: impl Into<String>) -> Self {
        let detail = detail.into();
        let detail = detail.trim();
        if !detail.is_empty() {
            self.detail = Some(detail.to_string());
        }
        self
    }
}

pub type AppResult<T> = Result<T, AppError>;
