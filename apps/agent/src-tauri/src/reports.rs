//! The local scan in the app: scan this device, show the risks and the SaaS
//! in use, and save the Excel ledger, the CSV or the one-page report where
//! the person chooses.
//! Sends nothing anywhere: saving writes one file that the person picked in
//! the system's save dialog (which also spares macOS's folder-access prompt).

use std::path::{Path, PathBuf};

use chrono::{DateTime, NaiveDate, Utc};
use monitor_findings::{LifecycleStatus, Severity};
use monitor_posture::PostureCheckId;
use monitor_report::copy;
use monitor_report::{DeviceRecord, Lang, ReportCounts, ScanReport};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt as _;
use tauri_plugin_opener::OpenerExt as _;

use crate::agent::AgentState;
use crate::cli::{self, Format};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FindingView {
    /// The failed check behind a device finding, so the app can link to it.
    pub check: Option<PostureCheckId>,
    pub severity: Severity,
    pub severity_label: &'static str,
    pub area_label: &'static str,
    pub title: String,
    pub evidence: String,
    pub fix: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckView {
    pub id: PostureCheckId,
    /// The short name the sidebar shows; `label` is the full one.
    pub name: &'static str,
    pub label: &'static str,
    pub why: &'static str,
    pub pass: Option<bool>,
    /// After the person's acknowledgement (acks.rs): pass, attention, fail or
    /// unknown. `pass` stays the check's own result.
    pub state: crate::acks::CheckState,
    pub result_label: &'static str,
    pub ack: crate::acks::AckView,
    pub detail: Option<String>,
    /// For a failed check: its finding's severity and fix.
    pub severity: Option<Severity>,
    pub severity_label: Option<&'static str>,
    pub fix: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SoftwareView {
    pub name: String,
    pub version: Option<String>,
    pub publisher: Option<String>,
    pub status: Option<LifecycleStatus>,
    pub status_label: &'static str,
    /// Past or near the end of support, or outdated.
    pub flagged: bool,
    pub support_ends_on: Option<String>,
    pub successor: Option<String>,
}

/// A SaaS as the app shows it. No web addresses: the record has none.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaasView {
    pub key: String,
    pub product: String,
    pub vendor: String,
    pub category_label: &'static str,
    pub ai: bool,
    pub found_from: &'static str,
    pub sources: String,
    pub allowed: Option<bool>,
    pub allowed_label: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaasCheckView {
    /// The browser check ran with this scan.
    pub browser_check: bool,
    pub browsers: Vec<monitor_saas::history::BrowserResult>,
    pub browser_summary: String,
    pub allowlist_summary: String,
    pub catalog_verified_on: Option<NaiveDate>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OsSupportView {
    pub status: LifecycleStatus,
    pub label: &'static str,
    pub support_ends_on: String,
}

/// A scan as the app shows it, worded in the report language.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanView {
    pub lang: Lang,
    pub report_id: String,
    pub scanned_at: DateTime<Utc>,
    pub catalog_verified_on: Option<NaiveDate>,
    pub device: DeviceRecord,
    pub os_name: String,
    pub os_support: Option<OsSupportView>,
    pub counts: ReportCounts,
    pub findings: Vec<FindingView>,
    pub checks: Vec<CheckView>,
    pub software: Vec<SoftwareView>,
    pub saas: Vec<SaasView>,
    pub saas_check: SaasCheckView,
}

pub fn scan_view(report: &ScanReport, lang: Lang, policy: &crate::acks::Policy) -> ScanView {
    // A check passing because the person acknowledged it is no longer a risk.
    let mut report = report.clone();
    let accepted = crate::acks::accepted(&report, policy);
    report
        .findings
        .retain(|finding| finding.check.is_none_or(|id| !accepted.contains(&id)));
    let report = &report;
    let platform = report.device.platform.as_str();
    ScanView {
        lang,
        report_id: report.report_id.clone(),
        scanned_at: report.scanned_at,
        catalog_verified_on: report.catalog_verified_on,
        device: report.device.clone(),
        os_name: copy::os_name(&report.device),
        os_support: report.os_lifecycle.as_ref().map(|os| OsSupportView {
            status: os.status,
            label: copy::lifecycle_status(os.status, lang),
            support_ends_on: os.support_ends_on.clone(),
        }),
        counts: {
            let mut counts = report.counts();
            counts.checks_passed += accepted.len();
            counts.checks_failed -= accepted.len();
            counts
        },
        findings: report
            .findings
            .iter()
            .map(|finding| FindingView {
                check: finding.check,
                severity: finding.severity,
                severity_label: copy::severity(finding.severity, lang),
                area_label: copy::area(finding.area, lang),
                title: copy::headline(finding, lang),
                evidence: copy::evidence(finding, lang),
                fix: copy::fix(finding, platform, lang),
            })
            .collect(),
        checks: report
            .checks
            .iter()
            .map(|check| {
                let finding = report.findings.iter().find(|f| f.check == Some(check.id));
                let (state, ack) = crate::acks::evaluate(check.id, check.pass, policy);
                CheckView {
                    id: check.id,
                    name: copy::check_name(check.id, platform, lang),
                    label: copy::check_label(check.id, platform, lang),
                    why: copy::check_why(check.id, platform, lang),
                    pass: check.pass,
                    state,
                    result_label: copy::check_result(check.pass, lang),
                    ack,
                    detail: check
                        .detail
                        .as_deref()
                        .map(|detail| copy::check_detail(detail, lang)),
                    severity: finding.map(|f| f.severity),
                    severity_label: finding.map(|f| copy::severity(f.severity, lang)),
                    fix: finding.map(|f| copy::fix(f, platform, lang)),
                }
            })
            .collect(),
        software: report
            .software
            .iter()
            .map(|record| {
                let lifecycle = record.lifecycle.as_ref();
                let flagged = lifecycle.is_some_and(|l| l.status != LifecycleStatus::Supported);
                SoftwareView {
                    name: record.item.name.clone(),
                    version: record.item.version.clone(),
                    publisher: record.item.publisher.clone(),
                    status: lifecycle.map(|l| l.status),
                    status_label: copy::software_status(lifecycle, lang),
                    flagged,
                    support_ends_on: lifecycle.map(|l| l.support_ends_on.clone()),
                    successor: lifecycle
                        .filter(|_| flagged)
                        .map(|l| copy::successor(l, lang).to_string())
                        .filter(|s| !s.is_empty()),
                }
            })
            .collect(),
        saas: report
            .saas
            .iter()
            .map(|record| SaasView {
                key: record.key.clone(),
                product: record.product.clone(),
                vendor: record.vendor.clone(),
                category_label: copy::saas_category(record.category, lang),
                ai: record.ai,
                found_from: copy::saas_found_from(record, lang),
                sources: copy::saas_sources(&record.desktop_apps, record.browser.as_ref(), lang),
                allowed: record.allowed,
                allowed_label: copy::saas_allowed(record.allowed, lang),
            })
            .collect(),
        saas_check: SaasCheckView {
            browser_check: report.saas_check.browsers.is_some(),
            browsers: report.saas_check.browsers.clone().unwrap_or_default(),
            browser_summary: copy::browser_check(report.saas_check.browsers.as_deref(), lang),
            allowlist_summary: copy::allowlist_line(&report.saas_check, lang),
            catalog_verified_on: report.saas_check.catalog_verified_on,
        },
    }
}

/// A report file the person saved from this app in this session.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedReport {
    pub path: PathBuf,
    pub file_name: String,
    pub format: &'static str,
    pub size_bytes: u64,
    pub saved_at: DateTime<Utc>,
    pub report_id: String,
}

/// Scans this device now (a few seconds; longer with the browser check on)
/// and shows it in `lang`.
#[tauri::command]
pub async fn scan_device(app: AppHandle, lang: Lang) -> Result<ScanView, String> {
    let state: State<'_, AgentState> = app.state();
    let _one_scan = state.scan_lock.lock().await;
    let report = crate::checks::scan_now(&app).await?;
    crate::checks::record_scan(&app, &report).await;
    crate::acks::note_scan(&app, &report).await;
    let view = scan_view(&report, lang, &crate::acks::policy(&app).await);
    *state.last_scan.lock().await = Some(report);
    crate::tray::refresh(&app).await;
    Ok(view)
}

/// Scans from the tray: keeps the result for the window, which reloads it on
/// the scan event, in the person's language there.
pub async fn scan_in_background(app: &AppHandle) -> Result<(), String> {
    let state: State<'_, AgentState> = app.state();
    {
        let _one_scan = state.scan_lock.lock().await;
        let report = crate::checks::scan_now(app).await?;
        crate::checks::record_scan(app, &report).await;
        crate::acks::note_scan(app, &report).await;
        *state.last_scan.lock().await = Some(report);
    }
    let _ = app.emit(crate::saas::SCAN_EVENT, ());
    crate::tray::refresh(app).await;
    Ok(())
}

/// The latest scan of this session in `lang`, if there is one.
#[tauri::command]
pub async fn get_scan(app: AppHandle, lang: Lang) -> Option<ScanView> {
    let policy = crate::acks::policy(&app).await;
    let state: State<'_, AgentState> = app.state();
    let report = state.last_scan.lock().await;
    report
        .as_ref()
        .map(|report| scan_view(report, lang, &policy))
}

fn parse_format(format: &str) -> Result<Format, String> {
    match format {
        "xlsx" => Ok(Format::Xlsx),
        "csv" => Ok(Format::Csv),
        "html" => Ok(Format::Html),
        other => Err(format!("unknown report format {other:?}")),
    }
}

fn filter_label(format: Format, lang: Lang) -> &'static str {
    match (format, lang) {
        (Format::Xlsx, Lang::En) => "Excel workbook",
        (Format::Xlsx, Lang::Ja) => "Excel ブック",
        (Format::Csv, _) => "CSV",
        (Format::Html, Lang::En) => "Web page (print to PDF)",
        (Format::Html, Lang::Ja) => "Web ページ（PDF に印刷できます）",
    }
}

/// Saves the latest scan as `format` where the person chooses. `None` when
/// they cancel the dialog.
#[tauri::command]
pub async fn save_report(
    app: AppHandle,
    format: String,
    lang: Lang,
) -> Result<Option<SavedReport>, String> {
    let format = parse_format(&format)?;
    let state: State<'_, AgentState> = app.state();
    let report = state
        .last_scan
        .lock()
        .await
        .clone()
        .ok_or("scan this computer first")?;
    let bytes = cli::encode(&report, format, lang)?;
    let suggested = format!("{}.{}", report.file_stem(), format.extension());
    let mut dialog = app
        .dialog()
        .file()
        .set_file_name(&suggested)
        .add_filter(filter_label(format, lang), &[format.extension()]);
    if let Ok(documents) = app.path().document_dir() {
        dialog = dialog.set_directory(documents);
    }
    let Some(chosen) = tauri::async_runtime::spawn_blocking(move || dialog.blocking_save_file())
        .await
        .map_err(|err| err.to_string())?
    else {
        return Ok(None);
    };
    let path = chosen
        .into_path()
        .map_err(|err| format!("cannot save there: {err}"))?;
    let path = with_extension(path, format.extension());
    let write_path = path.clone();
    let size_bytes = bytes.len() as u64;
    tauri::async_runtime::spawn_blocking(move || cli::write_whole(&write_path, &bytes))
        .await
        .map_err(|err| err.to_string())?
        .map_err(|err| format!("cannot save {}: {err}", path.display()))?;
    let saved = SavedReport {
        file_name: path
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default(),
        path,
        format: format.extension(),
        size_bytes,
        saved_at: Utc::now(),
        report_id: report.report_id.clone(),
    };
    let mut saved_reports = state.saved_reports.lock().await;
    saved_reports.retain(|existing| existing.path != saved.path);
    saved_reports.insert(0, saved.clone());
    Ok(Some(saved))
}

/// A name typed without the extension still gets it.
fn with_extension(path: PathBuf, extension: &str) -> PathBuf {
    let has = path
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case(extension));
    if has {
        path
    } else {
        let mut name = path.into_os_string();
        name.push(".");
        name.push(extension);
        PathBuf::from(name)
    }
}

#[tauri::command]
pub async fn get_saved_reports(app: AppHandle) -> Vec<SavedReport> {
    app.state::<AgentState>().saved_reports.lock().await.clone()
}

/// Only files this app saved can be shown or opened from the window.
async fn saved_path(app: &AppHandle, path: &Path) -> Result<PathBuf, String> {
    app.state::<AgentState>()
        .saved_reports
        .lock()
        .await
        .iter()
        .find(|saved| saved.path == path)
        .map(|saved| saved.path.clone())
        .ok_or_else(|| "this report is no longer in the list".to_string())
}

#[tauri::command]
pub async fn reveal_report(app: AppHandle, path: PathBuf) -> Result<(), String> {
    let path = saved_path(&app, &path).await?;
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn open_report(app: AppHandle, path: PathBuf) -> Result<(), String> {
    let path = saved_path(&app, &path).await?;
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|err| err.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_typed_name_gets_the_formats_extension() {
        for (typed, extension, saved) in [
            ("/r/PC_1.xlsx", "xlsx", "/r/PC_1.xlsx"),
            ("/r/PC_1.XLSX", "xlsx", "/r/PC_1.XLSX"),
            ("/r/PC_1", "xlsx", "/r/PC_1.xlsx"),
            ("/r/PC_1.csv", "html", "/r/PC_1.csv.html"),
        ] {
            assert_eq!(
                with_extension(PathBuf::from(typed), extension),
                PathBuf::from(saved)
            );
        }
    }
}
