// Shapes the Rust commands return (camelCase serde).

export type Lang = "en" | "ja";

/** Settings → Language: the system's language (English when it isn't Japanese), or a fixed one. */
export type LangChoice = "system" | Lang;

export type Theme = "system" | "light" | "dark";

export type Status = {
  agentVersion: string;
  device: {
    platform: string;
    osVersion: string;
    osEdition: string | null;
    hostname: string;
    serialNumber: string | null;
    deviceModel: string | null;
  };
  launchAtLogin: boolean;
  updateChecks: boolean;
  updateChecksManagedOff: boolean;
  lastUpdateCheckAt: string | null;
  updateCheckError: string | null;
  /** A newer version is downloaded and installs on restart. */
  updateReady: UpdateInfo | null;
  /** This launch is the first after an update. */
  justUpdated: UpdateInfo | null;
  /** No version of the app ran here before: open on the welcome screen. */
  firstRun: boolean;
};

export type UpdateInfo = { version: string; notes: string | null };

export type CheckId =
  | "disk_encryption"
  | "firewall"
  | "gatekeeper"
  | "screen_lock"
  | "os_update"
  | "automatic_updates"
  | "antivirus"
  | "local_admin"
  | "device_management"
  | "secure_boot"
  | "system_integrity";

export type Severity = "high" | "medium" | "low";
export type LifecycleStatus = "ended" | "ending" | "supported";

export type ScanView = {
  lang: Lang;
  reportId: string;
  scannedAt: string;
  catalogVerifiedOn: string | null;
  device: {
    hostname: string;
    platform: string;
    osVersion: string;
    osEdition: string | null;
    deviceModel: string | null;
    serialNumber: string | null;
  };
  osName: string;
  osSupport: { status: LifecycleStatus; label: string; supportEndsOn: string } | null;
  counts: {
    high: number;
    medium: number;
    low: number;
    checksPassed: number;
    checksFailed: number;
    checksUnknown: number;
    programs: number;
    programsPastSupport: number;
    programsAssessed: number;
    programsNotAssessed: number;
  };
  findings: {
    /** The failed check behind a device finding. */
    check: CheckId | null;
    severity: Severity;
    severityLabel: string;
    areaLabel: string;
    title: string;
    evidence: string;
    fix: string;
  }[];
  checks: ScanCheck[];
  software: {
    name: string;
    version: string | null;
    publisher: string | null;
    status: LifecycleStatus | null;
    statusLabel: string;
    flagged: boolean;
    supportEndsOn: string | null;
    successor: string | null;
  }[];
  saas: SaasItem[];
  saasCheck: {
    browserCheck: boolean;
    browsers: BrowserResult[];
    browserSummary: string;
    allowlistSummary: string;
    catalogVerifiedOn: string | null;
  };
};

export type CheckState = "pass" | "attention" | "fail" | "unknown";

/** A check whose risk the person can accept (Standard account, Device management). */
export type CheckAck = {
  canAcknowledge: boolean;
  acknowledgedAt: string | null;
  /** Passing because it was acknowledged, until then. */
  validUntil: string | null;
  /** Needs attention now; fails at this time unless acknowledged. */
  dueAt: string | null;
};

export type ScanCheck = {
  id: CheckId;
  /** The short name the sidebar shows. */
  name: string;
  label: string;
  why: string;
  pass: boolean | null;
  /** After the person's acknowledgement; `pass` stays the check's own result. */
  state: CheckState;
  ack: CheckAck;
  resultLabel: string;
  detail: string | null;
  /** For a failed check: its finding's severity and fix. */
  severity: Severity | null;
  severityLabel: string | null;
  fix: string | null;
};

/** A SaaS this computer uses. It carries no web addresses. */
export type SaasItem = {
  key: string;
  product: string;
  vendor: string;
  categoryLabel: string;
  ai: boolean;
  foundFrom: string;
  sources: string;
  allowed: boolean | null;
  allowedLabel: string;
};

export type BrowserResult = {
  browser: "chrome" | "edge" | "firefox" | "safari";
  status: "read" | "not_found" | "needs_full_disk_access" | "unreadable";
  profiles: number;
};

export type CheckSchedule = "daily" | "weekly";

/** A risk a regular check found that the scan before it did not have. */
export type LocalNudge = {
  id: string;
  at: string;
  severity: Severity;
  saas: boolean;
  titleEn: string;
  titleJa: string;
  fixEn: string;
  fixJa: string;
};

export type SaasSettings = {
  browserCheck: boolean;
  allowlist: {
    origin: "command_line" | "machine" | "app" | null;
    name: string | null;
    allowed: number;
    unknown: string[];
    error: string | null;
    machinePath: string | null;
    chosen: boolean;
    summary: string;
  };
  schedule: CheckSchedule | null;
  lastScheduledCheckAt: string | null;
  nudges: LocalNudge[];
  catalogVerifiedOn: string;
};

export type ReportFormat = "xlsx" | "csv" | "html";

export type SavedReport = {
  path: string;
  fileName: string;
  format: ReportFormat;
  sizeBytes: number;
  savedAt: string;
  reportId: string;
};

export type ContextAction =
  | "navigate"
  | "read"
  | "search"
  | "create"
  | "edit"
  | "export"
  | "import"
  | "approve"
  | "send"
  | "unknown";
export type ContextGap =
  | "permission_denied"
  | "excluded"
  | "private_or_unknown_browser"
  | "locked"
  | "capacity"
  | "unsupported"
  | "offline"
  | "insufficient_evidence";
export type ContextSettings = {
  enabled: boolean;
  paused: boolean;
  allowedAppIds: string[];
  allowedDomains: string[];
};
export type ContextStep = {
  ordinal: number;
  appId: string;
  action: ContextAction;
  objectCategory: "crm_record" | "spreadsheet" | "invoice" | "message" | "file" | "unknown";
  provenance: "observed" | "inferred" | "user_confirmed";
};
export type ContextEvent = Omit<ContextStep, "ordinal"> & {
  id: string;
  at: string;
  appName: string;
  gap: ContextGap | null;
};
export type ContextEpisode = {
  id: string;
  day: string;
  repeatCount: number;
  extractionVersion: 1;
  steps: ContextStep[];
  gaps: ContextGap[];
};
export type ContextWorkflow = {
  id: string;
  name: string;
  purpose: string;
  appIds: string[];
  steps: string[];
  exceptions: string;
  requiredFeatures: string;
  frequencyPerWeek: number | null;
  minutesPerRun: number | null;
  confirmed: boolean;
  ownsCustomCode: boolean | null;
  episodeIds: string[];
};
export type ContextCandidate = {
  id: string;
  steps: ContextStep[];
  eventIds: string[];
  episodes: ContextEpisode[];
  observedDays: number;
  repeatCount: number;
  evidenceExpired: boolean;
};
export type ContextHistory = {
  ownOsLogin: boolean;
  settings: ContextSettings;
  active: boolean;
  events: ContextEvent[];
  candidates: ContextCandidate[];
  episodes: ContextEpisode[];
  workflows: ContextWorkflow[];
  error: string | null;
  gap: ContextGap | null;
};
