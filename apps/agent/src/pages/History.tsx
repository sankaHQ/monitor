import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppContext } from "../context";
import type {
  ContextCandidate,
  ContextHistory,
  ContextWorkflow,
} from "../types";
import { CONTEXT_STRINGS, contextLabel } from "../i18n";
import { Icon, PageTitle, Row, Segmented } from "../ui";

const APPS = [
  ["web:google-sheets", "Google Sheets (Chrome / Edge)"],
  ["com.apple.TextEdit", "TextEdit (macOS)"],
  ["notepad.exe", "Notepad (Windows)"],
] as const;

const toggle = (items: string[], value: string) =>
  items.includes(value) ? items.filter((v) => v !== value) : [...items, value];

const blank = (): ContextWorkflow => ({
  id: crypto.randomUUID(),
  name: "",
  purpose: "",
  appIds: [],
  steps: [],
  exceptions: "",
  requiredFeatures: "",
  frequencyPerWeek: null,
  minutesPerRun: null,
  confirmed: false,
  ownsCustomCode: null,
  episodeIds: [],
});

export function History({ ctx }: { ctx: AppContext }) {
  const t = CONTEXT_STRINGS[ctx.lang];
  const mounted = useRef(true);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const invokeCurrent = useCallback(
    async <T,>(command: string, args?: Record<string, unknown>): Promise<T> => {
      const result = await invoke<T>(command, args);
      if (!mounted.current) throw new Error("Unmounted");
      return result;
    },
    [],
  );
  const [history, setHistory] = useState<ContextHistory | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [ownLogin, setOwnLogin] = useState(false);
  const [erase, setErase] = useState(false);
  const [allowed, setAllowed] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<ContextWorkflow | null>(null);
  const [reviewCandidate, setReviewCandidate] =
    useState<ContextCandidate | null>(null);
  const [search, setSearch] = useState("");
  const [section, setSection] = useState<
    "activity" | "workflows" | "settings"
  >("activity");
  const pageRef = useRef<HTMLDivElement>(null);
  const taskHeading = useRef<HTMLHeadingElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editor && reviewCandidate) reviewHeading.current?.focus();
    if (!editor && wasEditing.current) taskHeading.current?.focus();
    wasEditing.current = !!editor;
  }, [!!editor]);
  useEffect(() => {
    pageRef.current?.closest("main")?.scrollTo({ top: 0 });
  }, [section, !!editor]);
  const initialized = useRef(false);
  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    const data = await invokeCurrent<ContextHistory>("get_context_history");
    setHistory(data);
    if (!initialized.current) {
      setAllowed(data.settings.allowedAppIds);
      setOwnLogin(data.ownOsLogin === true);
      initialized.current = true;
    }
  }, [invokeCurrent]);
  useEffect(() => {
    refresh().catch((e) => {
      if (mounted.current) setMessage(String(e));
    });
    const timer = setInterval(() => {
      if (!document.hidden) refresh().catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  async function run(action: () => Promise<unknown>) {
    if (!mounted.current) return;
    setBusy(true);
    setMessage("");
    setNotice("");
    try {
      await action();
      await refresh();
    } catch (e) {
      if (mounted.current) setMessage(String(e));
    } finally {
      if (mounted.current) {
        await refresh().catch(() => {});
        if (mounted.current) setBusy(false);
      }
    }
  }
  const settings = (enabled: boolean, paused: boolean) =>
    run(async () => {
      await invokeCurrent("set_context_settings", {
        settings: {
          enabled,
          paused,
          allowedAppIds: allowed,
          allowedDomains: allowed.includes("web:google-sheets")
            ? ["docs.google.com"]
            : [],
        },
        ownOsLogin: ownLogin,
      });
    });
  const appName = (id: string) => APPS.find(([key]) => key === id)?.[1] ?? id;
  const check = (
    label: string,
    value: boolean,
    change: () => void,
    detail?: string,
  ) => (
    <label className="row history-check">
      <input
        type="checkbox"
        checked={value}
        disabled={busy}
        onChange={change}
      />
      <span className="text">
        <b>{label}</b>
        {detail ? <span>{detail}</span> : null}
      </span>
    </label>
  );
  const field = (
    label: string,
    value: string,
    change: (s: string) => void,
    maxLength: number,
    multi = false,
  ) => (
    <label className="field">
      {label}
      {multi ? (
        <textarea
          className="input"
          autoFocus={label === t.name && !reviewCandidate}
          value={value}
          maxLength={maxLength}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          className="input"
          autoFocus={label === t.name && !reviewCandidate}
          value={value}
          maxLength={maxLength}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
  const candidateName = (candidate: ContextCandidate) =>
    `${[...new Set(candidate.steps.map((step) => appName(step.appId)))].join(" → ")}: ${candidate.steps.map((step) => contextLabel(ctx.lang, step.action)).join(" → ")}`.slice(
      0,
      200,
    );
  const startReview = (candidate: ContextCandidate) => {
    setReviewCandidate(candidate);
    setEditor({
      ...blank(),
      id: candidate.id,
      name: candidateName(candidate),
      appIds: [...new Set(candidate.steps.map((step) => step.appId))],
      steps: candidate.steps.map(
        (step) =>
          `${appName(step.appId)}: ${contextLabel(ctx.lang, step.action)}`,
      ),
      episodeIds: candidate.episodes
        .filter((episode) => !episode.gaps.includes("insufficient_evidence"))
        .map((episode) => episode.id),
    });
    setSection("workflows");
  };
  const pendingCount = history?.candidates.length ?? 0;
  const displayedEvents = (history?.events ?? [])
    .filter((event) =>
      `${event.appName} ${contextLabel(ctx.lang, event.action)} ${event.gap ? contextLabel(ctx.lang, event.gap) : ""}`
        .toLocaleLowerCase(ctx.lang)
        .includes(search.toLocaleLowerCase(ctx.lang)),
    )
    .slice(-100)
    .reverse();
  return (
    <div className="history-page" ref={pageRef}>
      <PageTitle icon="reports">{t.title}</PageTitle>
      <p className="history-intro">{t.intro}</p>
      <div className="history-status">
        <span role="status">
          <Icon name="lock" /> {history?.active ? t.active : t.paused}
        </span>
        <button className="link accent" onClick={() => setSection("settings")}>
          {t.manageCapture}
        </button>
      </div>
      <div className="history-navigation">
        <Segmented
          value={section}
          label={t.sections}
          options={[
            { value: "activity", label: t.activity },
            { value: "workflows", label: t.workflowsTab },
            { value: "settings", label: t.settingsTab },
          ]}
          onChange={setSection}
        />
      </div>
      {message || history?.error ? (
        <p className="error" role="alert">
          {message || history?.error}
        </p>
      ) : null}
      {notice ? (
        <p className="history-note" role="status">
          {notice}
        </p>
      ) : null}
      <div aria-busy={busy}>
        {section === "activity" ? (
          <section aria-label={t.activity}>
            {pendingCount > 0 ? (
              <div className="banner history-detected">
                <div className="text">
                  <b>{t.detectedCount(pendingCount)}</b>
                  <span>{t.detectedHint}</span>
                </div>
                <button
                  className="button primary"
                  onClick={() => setSection("workflows")}
                >
                  {t.reviewTasks}
                </button>
              </div>
            ) : null}
            <div className="history-heading">
              <h2>{t.events}</h2>
              <button
                className="button"
                disabled={busy}
                onClick={() => run(refresh)}
              >
                <Icon name="refresh" />
                {t.refresh}
              </button>
            </div>
            <p className="history-description">{t.eventsHint}</p>
            <div className="history-actions history-search">
              <input
                className="input"
                type="search"
                aria-label={t.searchActivity}
                placeholder={t.searchActivity}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button
                className="button"
                disabled={busy || !history}
                onClick={() =>
                  run(async () => {
                    const saved = await invokeCurrent<boolean>(
                      "export_context_history",
                    );
                    if (saved) setNotice(t.exported);
                  })
                }
              >
                {t.exportHistory}
              </button>
            </div>
            <p className="history-description">{t.exportHint}</p>
            {history?.gap ? (
              <p className="history-note">
                {contextLabel(ctx.lang, history.gap)}
              </p>
            ) : null}
            <div className="list">
              {!history?.events.length ? (
                <div className="history-empty">
                  <Icon name="reports" />
                  <h3>{t.noActivity}</h3>
                  <p>{t.noActivityHint}</p>
                  <button
                    className="button"
                    onClick={() => setSection("settings")}
                  >
                    {t.manageCapture}
                  </button>
                </div>
              ) : (
                displayedEvents.map((event) => (
                  <div key={event.id}>
                    {check(
                      event.gap
                        ? contextLabel(ctx.lang, event.gap)
                        : `${event.appName} — ${contextLabel(ctx.lang, event.action)}`,
                      selected.includes(event.id),
                      () => setSelected(toggle(selected, event.id)),
                      `${new Date(event.at).toLocaleString(ctx.lang)}${event.gap ? "" : ` · ${contextLabel(ctx.lang, event.provenance)}`}`,
                    )}
                  </div>
                ))
              )}
            </div>
            {history?.events.length && !displayedEvents.length ? (
              <p className="history-description">{t.noMatches}</p>
            ) : null}
            {selected.length ? (
              <div className="history-actions">
                <span className="history-description">
                  {t.selectedCount(selected.length)}
                </span>
                <button
                  className="button danger"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await invokeCurrent("delete_context_history", {
                        ids: selected,
                        workflowId: null,
                      });
                      setSelected([]);
                    })
                  }
                >
                  {t.deleteSelected}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
        {section === "workflows" ? (
          <section aria-label={t.workflowsTab}>
            {editor ? (
              <fieldset className="history-editor" disabled={busy}>
                <legend>
                  {reviewCandidate ? t.reviewTask : t.editWorkflow}
                </legend>
                {reviewCandidate ? (
                  <>
                    <h2 ref={reviewHeading} tabIndex={-1}>
                      {t.sameTask}
                    </h2>
                    <p className="history-description">
                      {t.repetitions(
                        reviewCandidate.repeatCount,
                        reviewCandidate.observedDays,
                      )}
                    </p>
                    <ol className="list history-task-steps">
                      {editor.steps.map((step, index) => (
                        <li className="row" key={index}>
                          <span className="history-step-number">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="history-description">{t.reviewExplanation}</p>
                    {reviewCandidate.evidenceExpired ? (
                      <p className="history-note">{t.expired}</p>
                    ) : null}
                  </>
                ) : (
                  <p className="history-description">{t.savedTaskHint}</p>
                )}
                <details className="more" open={!reviewCandidate || undefined}>
                  <summary>{t.adjustDetails}</summary>
                  {field(
                    t.name,
                    editor.name,
                    (name) => setEditor({ ...editor, name }),
                    200,
                  )}
                  {field(
                    t.purpose,
                    editor.purpose,
                    (purpose) => setEditor({ ...editor, purpose }),
                    1000,
                    true,
                  )}
                  <fieldset className="history-group">
                    <legend>{t.workflowApps}</legend>
                    <div className="list">
                      {APPS.map(([id, name]) => (
                        <div key={id}>
                          {check(name, editor.appIds.includes(id), () =>
                            setEditor({
                              ...editor,
                              appIds: toggle(editor.appIds, id),
                            }),
                          )}
                        </div>
                      ))}
                    </div>
                  </fieldset>
                  {field(
                    t.steps,
                    editor.steps.join("\n"),
                    (steps) =>
                      setEditor({ ...editor, steps: steps.split("\n") }),
                    15000,
                    true,
                  )}
                  {field(
                    t.exceptions,
                    editor.exceptions,
                    (exceptions) => setEditor({ ...editor, exceptions }),
                    1000,
                    true,
                  )}
                  {field(
                    t.required,
                    editor.requiredFeatures,
                    (requiredFeatures) =>
                      setEditor({ ...editor, requiredFeatures }),
                    1000,
                    true,
                  )}
                  <div className="history-columns">
                    <label className="field">
                      {t.frequency}
                      <input
                        className="input"
                        type="number"
                        min="0"
                        max="10000"
                        value={editor.frequencyPerWeek ?? ""}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            frequencyPerWeek:
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      {t.minutes}
                      <input
                        className="input"
                        type="number"
                        min="0"
                        max="10080"
                        value={editor.minutesPerRun ?? ""}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            minutesPerRun:
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                  <label className="field">
                    {t.customCode}
                    <select
                      className="input"
                      value={
                        editor.ownsCustomCode === null
                          ? "unknown"
                          : String(editor.ownsCustomCode)
                      }
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          ownsCustomCode:
                            e.target.value === "unknown"
                              ? null
                              : e.target.value === "true",
                        })
                      }
                    >
                      <option value="unknown">{t.unknown}</option>
                      <option value="true">{t.yes}</option>
                      <option value="false">{t.no}</option>
                    </select>
                  </label>
                  {!reviewCandidate ? (
                    <div className="list">
                      {check(t.confirmed, editor.confirmed, () =>
                        setEditor({ ...editor, confirmed: !editor.confirmed }),
                      )}
                    </div>
                  ) : null}
                </details>
                <div className="history-actions">
                  <button
                    className="button primary"
                    onClick={() =>
                      run(async () => {
                        await invokeCurrent("save_context_workflow", {
                          workflow: reviewCandidate
                            ? { ...editor, confirmed: true }
                            : editor,
                        });
                        setEditor(null);
                        setReviewCandidate(null);
                        setNotice(t.taskSaved);
                      })
                    }
                  >
                    {reviewCandidate ? t.confirmTask : t.save}
                  </button>
                  {reviewCandidate ? (
                    <button
                      className="button"
                      onClick={() =>
                        run(async () => {
                          await invokeCurrent("dismiss_context_candidate", {
                            id: reviewCandidate.id,
                          });
                          setEditor(null);
                          setReviewCandidate(null);
                          setNotice(t.dismissed);
                        })
                      }
                    >
                      {t.notTask}
                    </button>
                  ) : null}
                  <button
                    className="button"
                    onClick={() => {
                      setEditor(null);
                      setReviewCandidate(null);
                    }}
                  >
                    {ctx.s.cancel}
                  </button>
                </div>
              </fieldset>
            ) : (
              <>
                <div className="history-heading">
                  <h2 ref={taskHeading} tabIndex={-1}>
                    {t.candidates}
                  </h2>
                  <span className="tag">{t.pendingCount(pendingCount)}</span>
                </div>
                <p className="history-description">{t.workflowHint}</p>
                {!pendingCount ? (
                  <div className="list history-empty">
                    <Icon name="reports" />
                    <h3>{t.noCandidates}</h3>
                    <p>{t.insufficient}</p>
                    <button
                      className="button"
                      onClick={() => setSection("settings")}
                    >
                      {t.manageCapture}
                    </button>
                  </div>
                ) : null}
                {history?.candidates.map((candidate) => (
                  <div className="list" key={candidate.id}>
                    <Row
                      title={candidateName(candidate)}
                      detail={t.repetitions(
                        candidate.repeatCount,
                        candidate.observedDays,
                      )}
                      top
                    >
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={() => startReview(candidate)}
                      >
                        {t.useCandidate}
                      </button>
                    </Row>
                    <p className="history-note">{t.detectedHint}</p>
                  </div>
                ))}
                <h2 className="history-subheading">{t.workflows}</h2>
                <p className="history-description">{t.savedTaskHint}</p>
                <div className="list">
                  {!history?.workflows.length ? (
                    <div className="history-empty">
                      <p>{t.noWorkflows}</p>
                    </div>
                  ) : (
                    history.workflows.map((workflow) => (
                      <Row
                        key={workflow.id}
                        title={workflow.name}
                        detail={workflow.purpose}
                      >
                        <button
                          className="button"
                          disabled={busy}
                          aria-label={t.editNamed(workflow.name)}
                          onClick={() => {
                            setReviewCandidate(null);
                            setEditor(workflow);
                          }}
                        >
                          {t.edit}
                        </button>
                        <button
                          className="link history-danger"
                          disabled={busy}
                          aria-label={t.deleteNamed(workflow.name)}
                          onClick={() =>
                            run(async () => {
                              await invokeCurrent("delete_context_history", {
                                ids: null,
                                workflowId: workflow.id,
                              });
                            })
                          }
                        >
                          {t.delete}
                        </button>
                      </Row>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        ) : null}
        {section === "settings" ? (
          <section aria-label={t.settingsTab}>
            <h2 className="history-subheading">{t.captureApps}</h2>
            <p className="history-description">{t.captureHint}</p>
            <fieldset
              className="history-group"
              aria-label={t.captureApps}
              disabled={busy}
            >
              <div className="list">
                {APPS.map(([id, name]) => (
                  <div key={id}>
                    {check(name, allowed.includes(id), () => {
                      const next = toggle(allowed, id);
                      setAllowed(next);
                      if (history?.active)
                        void run(() =>
                          invokeCurrent("set_context_settings", {
                            settings: {
                              enabled: true,
                              paused: true,
                              allowedAppIds: next,
                              allowedDomains: next.includes("web:google-sheets")
                                ? ["docs.google.com"]
                                : [],
                            },
                            ownOsLogin: ownLogin,
                          }),
                        );
                    })}
                  </div>
                ))}
              </div>
              <div className="list">
                {check(
                  t.ownLogin,
                  ownLogin,
                  () => {
                    setOwnLogin(!ownLogin);
                    if (ownLogin) void settings(false, true);
                  },
                  t.ownLoginHint,
                )}
              </div>
              <div className="history-actions">
                <button
                  className="button primary"
                  disabled={!ownLogin || !allowed.length || history?.active}
                  onClick={() => settings(true, false)}
                >
                  {t.enable}
                </button>
                <button
                  className="button"
                  disabled={!history?.active}
                  onClick={() => settings(true, true)}
                >
                  {t.pause}
                </button>
                <button
                  className="button"
                  onClick={() => settings(false, true)}
                >
                  {t.off}
                </button>
              </div>
            </fieldset>
            <section
              className="history-recurring"
              aria-labelledby="browser-setup-title"
            >
              <h3 id="browser-setup-title">{t.register}</h3>
              <p>{t.registration}</p>
              <ol>
                <li>{t.installExtension}</li>
                <li>{t.connectExtension}</li>
                <li>{t.enableExtension}</li>
              </ol>
              <div className="history-actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    run(() => invokeCurrent("open_context_browser_extension"))
                  }
                >
                  {t.extensionStore}
                </button>
                {["chrome", "edge"].map((browser) => (
                  <button
                    className="button"
                    key={browser}
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await invokeCurrent<string>(
                          "register_context_browser_host",
                          { browser },
                        );
                        setMessage(t.browserConnected);
                      })
                    }
                  >
                    {browser === "chrome" ? t.connectChrome : t.connectEdge}
                  </button>
                ))}
              </div>
            </section>
            <details className="more">
              <summary>{t.secureStorage}</summary>
              <p>{t.secureStorageHint}</p>
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await invokeCurrent("restore_context_storage");
                    setMessage(t.storageRestored);
                  })
                }
              >
                {t.restoreStorage}
              </button>
            </details>
            <details className="more">
              <summary>{t.permissions}</summary>
              <p>{t.support}</p>
              <p>{t.permission}</p>
            </details>
            <details className="more">
              <summary>{t.privacyTitle}</summary>
              <p>{t.privacy}</p>
            </details>
            <details className="more">
              <summary>{t.eraseTitle}</summary>
              <p>{t.eraseHint}</p>
              <div className="list">
                {check(t.eraseConfirm, erase, () => setErase(!erase))}
              </div>
              <button
                className="button danger"
                disabled={busy || !erase}
                onClick={() =>
                  run(async () => {
                    await invokeCurrent("delete_context_history", {
                      ids: null,
                      workflowId: null,
                    });
                    setSelected([]);
                    setErase(false);
                  })
                }
              >
                {t.erase}
              </button>
            </details>
          </section>
        ) : null}
      </div>
      {busy ? (
        <p className="history-description" role="status">
          {t.working}
        </p>
      ) : null}
    </div>
  );
}
