import type { Strings } from "./i18n";
import type { Lang, LangChoice, SaasSettings, SavedReport, ScanView, Status, Theme } from "./types";

/** The sidebar's destinations; a check's page is `check:<id>`. */
export type Screen =
  | "overview"
  | "risks"
  | "software"
  | "saas"
  | "reports"
  | "history"
  | "privacy"
  | "settings"
  | `check:${string}`;

/** What every page reads and can change, from App. */
export type AppContext = {
  s: Strings;
  lang: Lang;
  status: Status;
  scan: ScanView | null;
  scanning: boolean;
  saas: SaasSettings | null;
  saved: SavedReport[];
  busy: boolean;
  reportLang: Lang;
  /** Settings → Language; `lang` is what it resolves to. */
  langChoice: LangChoice;
  setLangChoice: (choice: LangChoice) => void;
  theme: Theme;
  go: (screen: Screen) => void;
  /** Bumped by Check for Updates… in the app menu; Settings checks when it changes. */
  updateCheckRequest: number;
  /** Runs a command that answers with the status. */
  run: (command: string, args?: Record<string, unknown>) => Promise<void>;
  refresh: () => Promise<void>;
  runScan: () => Promise<void>;
  /** Accepts a check's risk (Standard account, Device management). */
  acknowledgeCheck: (id: string) => Promise<void>;
  refreshScan: () => void;
  setSaas: (settings: SaasSettings) => void;
  setSaved: (saved: SavedReport[]) => void;
  setStatus: (status: Status) => void;
  setBusy: (busy: boolean) => void;
  setError: (error: string | null) => void;
  setReportLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
  restartToUpdate: () => void;
};
