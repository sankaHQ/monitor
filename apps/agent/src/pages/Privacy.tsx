import type { AppContext } from "../context";
import { CONTEXT_STRINGS, formatWhen } from "../i18n";
import { PageTitle, Row, Switch } from "../ui";

/// What leaves this computer (nothing), the optional update check, and what
/// the app reads and never reads.
export function PrivacyPage({ ctx }: { ctx: AppContext }) {
  const { s, lang, status, busy } = ctx;
  const t = s.privacy;
  return (
    <>
      <PageTitle icon="privacy">{s.nav.privacy}</PageTitle>
      <div className="box">
        <h3>{CONTEXT_STRINGS[lang].title}</h3>
        <p>{CONTEXT_STRINGS[lang].privacy}</p>
        <button className="button" onClick={() => ctx.go("history")}>
          {CONTEXT_STRINGS[lang].title}
        </button>
      </div>
      <dl className="facts">
        <dt>{t.leaves}</dt>
        <dd>{t.leavesNothing}</dd>
      </dl>
      <details className="more">
        <summary>{t.details}</summary>
        <p>{t.leavesLocalLong}</p>
      </details>

      <div className="list">
        <Row
          title={t.updateChecks}
          detail={
            status.updateChecksManagedOff
              ? t.managedOff
              : status.updateChecks
                ? status.updateCheckError
                  ? t.lastFailed(status.updateCheckError)
                  : t.updateHint(formatWhen(status.lastUpdateCheckAt, lang))
                : t.checksOff
          }
        >
          <Switch
            checked={status.updateChecks}
            label={t.updateChecks}
            disabled={busy || status.updateChecksManagedOff}
            onChange={(enabled) => ctx.run("set_update_checks", { enabled })}
          />
        </Row>
      </div>

      <div className="box">
        <h3>{t.readsTitle}</h3>
        <p>{t.readsShort}</p>
      </div>
      <div className="box">
        <h3>{t.neverTitle}</h3>
        <p>{t.neverShort}</p>
      </div>
      <details className="more">
        <summary>{t.details}</summary>
        <p>{t.readsTitle}</p>
        <ul>
          {t.reads.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>{t.neverTitle}</p>
        <ul>
          {t.never.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </>
  );
}
