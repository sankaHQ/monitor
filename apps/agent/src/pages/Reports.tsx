import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppContext } from "../context";
import { formatWhen, LANGUAGE_NAMES } from "../i18n";
import type { Lang, ReportFormat, SavedReport } from "../types";
import { formatBytes, PageTitle, Row, Segmented } from "../ui";

const FORMATS: ReportFormat[] = ["xlsx", "html", "csv"];

/// Saving the scan to files (Excel ledger, one-page HTML, CSV) in a chosen
/// language, and the reports saved this session.
export function Reports({ ctx }: { ctx: AppContext }) {
  const { s, lang, scan, scanning, saved, reportLang } = ctx;
  const [saving, setSaving] = useState<ReportFormat | null>(null);

  const save = async (format: ReportFormat) => {
    setSaving(format);
    ctx.setError(null);
    try {
      const result = await invoke<SavedReport | null>("save_report", { format, lang: reportLang });
      if (result) ctx.setSaved(await invoke<SavedReport[]>("get_saved_reports"));
    } catch (err) {
      ctx.setError(String(err));
    } finally {
      setSaving(null);
    }
  };
  const reveal = (path: string) => invoke("reveal_report", { path }).catch((err) => ctx.setError(String(err)));
  const open = (path: string) => invoke("open_report", { path }).catch((err) => ctx.setError(String(err)));

  return (
    <>
      <PageTitle icon="reports">{s.nav.reports}</PageTitle>
      <div className="label">
        <span>{s.reports.save}</span>
        <Segmented<Lang>
          value={reportLang}
          label={s.reports.language}
          options={(Object.keys(LANGUAGE_NAMES) as Lang[]).map((code) => ({
            value: code,
            label: LANGUAGE_NAMES[code],
          }))}
          onChange={ctx.setReportLang}
        />
      </div>
      <div className="list">
        {FORMATS.map((format) => (
          <Row key={format} title={s.reports.formats[format].label} detail={s.reports.formats[format].hint}>
            <button className="button" onClick={() => save(format)} disabled={!scan || saving !== null || scanning}>
              {saving === format ? s.reports.saving : s.reports.saveButton}
            </button>
          </Row>
        ))}
      </div>

      {saved.length > 0 ? (
        <>
          <div className="label">{s.reports.saved}</div>
          <div className="list">
            {saved.map((report) => (
              <Row
                key={report.path}
                title={report.fileName}
                detail={`${formatBytes(report.sizeBytes)} · ${formatWhen(report.savedAt, lang)}`}
              >
                <button className="link" onClick={() => open(report.path)}>
                  {s.open}
                </button>
                <button className="link" onClick={() => reveal(report.path)}>
                  {s.reports.showInFolder}
                </button>
              </Row>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
