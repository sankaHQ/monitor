//! Local-only, opt-in normalized context. No input values, titles, URLs or network clients.
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, fmt};
use uuid::Uuid;

pub mod collector;
#[cfg(target_os = "macos")]
mod macos;
pub mod store;
#[cfg(target_os = "windows")]
mod windows;
pub use collector::{Collector, SessionGate};
pub use store::{AppendOutcome, ContextCandidate, ContextStore};

pub const MAX_EVENT_BYTES: usize = 4096;
pub const MAX_STORE_BYTES: usize = 250 * 1024 * 1024;
pub const CAPTURE_DEADLINE_MS: u64 = 250;
pub const MAX_PENDING_EVENTS: usize = 1000;

#[derive(Debug)]
pub enum ContextError {
    Io(std::io::Error),
    Json(serde_json::Error),
    Invalid(&'static str),
    Encryption,
    Busy,
    Capacity,
}
impl fmt::Display for ContextError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        // Errors never format captured or user-authored content.
        f.write_str(match self {
            Self::Io(_) => "local context storage unavailable",
            Self::Json(_) => "invalid context encoding",
            Self::Invalid(reason) => reason,
            Self::Encryption => "context encryption or authentication failed",
            Self::Busy => "local context store already open",
            Self::Capacity => "local context capacity reached",
        })
    }
}
impl std::error::Error for ContextError {}
impl From<std::io::Error> for ContextError {
    fn from(e: std::io::Error) -> Self {
        Self::Io(e)
    }
}
impl From<serde_json::Error> for ContextError {
    fn from(e: serde_json::Error) -> Self {
        Self::Json(e)
    }
}
pub type Result<T> = std::result::Result<T, ContextError>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Gap {
    PermissionDenied,
    Excluded,
    PrivateOrUnknownBrowser,
    Locked,
    Capacity,
    Unsupported,
    Offline,
    InsufficientEvidence,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Action {
    Navigate,
    Read,
    Search,
    Create,
    Edit,
    Export,
    Import,
    Approve,
    Send,
    Unknown,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ObjectCategory {
    CrmRecord,
    Spreadsheet,
    Invoice,
    Message,
    File,
    Unknown,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Provenance {
    Observed,
    Inferred,
    UserConfirmed,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContextSettings {
    pub enabled: bool,
    pub paused: bool,
    pub allowed_app_ids: Vec<String>,
    pub allowed_domains: Vec<String>,
}
impl ContextSettings {
    pub fn allows_app(&self, app_id: &str) -> bool {
        self.enabled && !self.paused && self.allowed_app_ids.iter().any(|id| id == app_id)
    }
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContextEvent {
    pub id: Uuid,
    pub at: DateTime<Utc>,
    pub app_id: String,
    pub app_name: String,
    pub action: Action,
    pub object_category: ObjectCategory,
    pub provenance: Provenance,
    pub gap: Option<Gap>,
}
impl ContextEvent {
    pub fn coverage_gap(at: DateTime<Utc>, gap: Gap) -> Self {
        Self {
            id: Uuid::new_v4(),
            at,
            app_id: String::new(),
            app_name: String::new(),
            action: Action::Unknown,
            object_category: ObjectCategory::Unknown,
            provenance: Provenance::Observed,
            gap: Some(gap),
        }
    }
    pub fn validate(&self) -> Result<()> {
        if self.gap.is_some() {
            ensure(
                self.app_id.is_empty()
                    && self.app_name.is_empty()
                    && self.action == Action::Unknown
                    && self.object_category == ObjectCategory::Unknown,
                "gap must contain no app content",
            )?;
        } else {
            text(&self.app_id, 1, 200)?;
            text(&self.app_name, 1, 200)?;
        }
        ensure(
            serde_json::to_vec(self)?.len() <= MAX_EVENT_BYTES,
            "event too large",
        )
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContextStep {
    pub ordinal: u8,
    pub app_id: String,
    pub action: Action,
    pub object_category: ObjectCategory,
    pub provenance: Provenance,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContextEpisode {
    pub id: Uuid,
    pub day: NaiveDate,
    pub repeat_count: u16,
    pub extraction_version: u8,
    pub steps: Vec<ContextStep>,
    pub gaps: Vec<Gap>,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContextWorkflow {
    pub id: Uuid,
    pub name: String,
    pub purpose: String,
    pub app_ids: Vec<String>,
    pub steps: Vec<String>,
    pub exceptions: String,
    pub required_features: String,
    pub frequency_per_week: Option<f64>,
    pub minutes_per_run: Option<f64>,
    pub confirmed: bool,
    pub owns_custom_code: Option<bool>,
    pub episode_ids: Vec<Uuid>,
}
impl ContextWorkflow {
    pub fn validate(&self) -> Result<()> {
        text(&self.name, 1, 200)?;
        for s in [&self.purpose, &self.exceptions, &self.required_features] {
            text(s, 0, 1000)?;
        }
        ensure(
            self.app_ids.len() <= 30 && unique(self.app_ids.iter()),
            "invalid workflow apps",
        )?;
        for id in &self.app_ids {
            text(id, 1, 200)?;
        }
        ensure(
            !self.steps.is_empty() && self.steps.len() <= 30,
            "invalid workflow steps",
        )?;
        for s in &self.steps {
            text(s, 1, 500)?;
        }
        for (value, max) in [
            (self.frequency_per_week, 10000.0),
            (self.minutes_per_run, 10080.0),
        ] {
            ensure(
                value.is_none_or(|n| n.is_finite() && (0.0..=max).contains(&n)),
                "invalid workflow estimate",
            )?;
        }
        ensure(
            self.episode_ids.len() <= 50 && unique(self.episode_ids.iter()),
            "invalid workflow episodes",
        )
    }
}

fn ensure(ok: bool, reason: &'static str) -> Result<()> {
    if ok {
        Ok(())
    } else {
        Err(ContextError::Invalid(reason))
    }
}
fn text(s: &str, min: usize, max: usize) -> Result<()> {
    ensure(
        s.chars().count() <= max
            && s.trim().chars().count() >= min
            && !s.chars().any(|c| c.is_control()),
        "invalid context text",
    )
}
fn unique<T: Eq + std::hash::Hash>(values: impl IntoIterator<Item = T>) -> bool {
    let mut seen = HashSet::new();
    values.into_iter().all(|v| seen.insert(v))
}
