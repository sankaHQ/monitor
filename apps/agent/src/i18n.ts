import type { Lang, Theme } from "./types";

// The app's words in each language. One line per row; longer explanations
// live in "Why this matters" and the Privacy page's details.

export type Strings = {
  appName: string;
  appWord: string;
  loading: string;
  never: string;
  cancel: string;
  open: string;
  dismiss: string;
  nav: {
    overview: string;
    risks: string;
    checks: string;
    inventory: string;
    monitor: string;
    software: string;
    saas: string;
    reports: string;
    privacy: string;
    settings: string;
  };
  foot: {
    updateReady: (version: string) => string;
    restart: string;
  };
  banners: {
    updateReady: (version: string) => string;
    updateReadyHint: string;
    restartNow: string;
    justUpdated: (version: string) => string;
    newSince: string;
  };
  overview: {
    scanning: string;
    scanningHint: string;
    notScanned: string;
    verdict: (risks: number) => string;
    summary: (passed: number, checks: number, past: number, assessed: number, unknown: number) => string;
    scanAgain: string;
    scanningButton: string;
    lastScan: string;
    risks: string;
    riskCounts: (high: number, medium: number, low: number) => string;
    programs: string;
    programCounts: (programs: number, past: number, assessed: number, unknown: number) => string;
    device: string;
    os: string;
    osSupport: string;
    notAssessed: string;
    version: string;
    needsAttention: string;
    noRisks: string;
    today: string;
  };
  risks: {
    none: string;
    fix: (fix: string) => string;
  };
  check: {
    lastCheck: string;
    status: string;
    passing: string;
    failing: string;
    unknown: string;
    attention: string;
    rerun: string;
    checking: string;
    found: string;
    why: string;
    howToFix: string;
    ack: {
      title: string;
      button: string;
      adminDue: (due: string) => string;
      adminFailing: string;
      adminAccepted: (at: string, until: string) => string;
      mdmOptional: string;
      mdmAccepted: (at: string) => string;
    };
  };
  software: {
    search: (count: number) => string;
    all: (count: number) => string;
    flagged: (count: number) => string;
    nothing: string;
    nothingFlagged: string;
    supportEnded: (date: string) => string;
    supportEnds: (date: string) => string;
    replaceWith: (successor: string) => string;
    footer: (date: string) => string;
    empty: string;
  };
  saas: {
    browserCheck: string;
    browserHint: string;
    browserDetails: string;
    thisScan: (summary: string) => string;
    safariHint: string;
    allowlist: string;
    allowlistNone: string;
    machineInUse: string;
    chooseFile: string;
    stopUsing: string;
    allowlistError: (error: string) => string;
    machinePath: (path: string) => string;
    all: (count: number) => string;
    notAllowed: (count: number) => string;
    noneNotAllowed: string;
    none: string;
    footer: (date: string) => string;
    empty: string;
    ai: string;
  };
  reports: {
    save: string;
    language: string;
    formats: Record<"xlsx" | "html" | "csv", { label: string; hint: string }>;
    saveButton: string;
    saving: string;
    saved: string;
    showInFolder: string;
    noScan: string;
  };
  privacy: {
    leaves: string;
    leavesNothing: string;
    updateChecks: string;
    updateHint: (at: string) => string;
    checksOff: string;
    managedOff: string;
    lastFailed: (error: string) => string;
    details: string;
    leavesLocalLong: string;
    readsTitle: string;
    readsShort: string;
    reads: string[];
    neverTitle: string;
    neverShort: string;
    never: string[];
  };
  settings: {
    appearance: string;
    themes: Record<Theme, string>;
    regular: string;
    regularHint: string;
    off: string;
    daily: string;
    weekly: string;
    lastRegular: (at: string) => string;
    launchAtLogin: string;
    launchHint: string;
    reportLanguage: string;
    language: string;
    languageSystem: string;
    version: (version: string) => string;
    upToDate: (at: string) => string;
    downloaded: (version: string) => string;
    checkNow: string;
    checking: string;
    restartToUpdate: string;
  };
  first: {
    title: string;
    body: string;
    nothingLeaves: string;
    steps: string[];
    seeResults: string;
  };
};

export const STRINGS: Record<Lang, Strings> = {
  en: {
    appName: "Sanka Monitor",
    appWord: "Monitor",
    loading: "Loading…",
    never: "never",
    cancel: "Cancel",
    open: "Open",
    dismiss: "Dismiss",
    nav: {
      overview: "Overview",
      risks: "Risks",
      checks: "Security checks",
      inventory: "Inventory",
      monitor: "Sanka Monitor",
      software: "Software",
      saas: "SaaS",
      reports: "Reports",
      privacy: "Privacy",
      settings: "Settings",
    },
    foot: {
      updateReady: (version) => `Update ready (${version})`,
      restart: "Restart",
    },
    banners: {
      updateReady: (version) => `Sanka Monitor ${version} is ready.`,
      updateReadyHint: "It installs when the app restarts.",
      restartNow: "Restart now",
      justUpdated: (version) => `Updated to Sanka Monitor ${version}.`,
      newSince: "New since the last scan",
    },
    overview: {
      scanning: "Scanning this computer…",
      scanningHint: "This takes a few seconds.",
      notScanned: "Not scanned yet",
      verdict: (risks) =>
        risks === 0 ? "No risks found in assessed checks" : risks === 1 ? "1 risk to review" : `${risks} risks to review`,
      summary: (passed, checks, past, assessed, unknown) =>
        `${passed} of ${checks} checks passing · ${past} past support / ${assessed} assessed · ${unknown} not assessed`,
      scanAgain: "Scan again",
      scanningButton: "Scanning…",
      lastScan: "Last scan",
      risks: "Risks",
      riskCounts: (high, medium, low) => `${high} high · ${medium} medium · ${low} low`,
      programs: "Programs",
      programCounts: (programs, past, assessed, unknown) => `${programs} installed · ${assessed} assessed (${past} past support) · ${unknown} not assessed`,
      device: "Device",
      os: "OS version",
      osSupport: "Support not assessed",
      notAssessed: "Not assessed",
      version: "Version",
      needsAttention: "Needs attention",
      noRisks:
        "No risks found in completed checks. Items marked Not assessed remain unknown; this is not a safety guarantee.",
      today: "Today",
    },
    risks: {
      none: "No risks found in the last scan.",
      fix: (fix) => `Fix: ${fix}`,
    },
    check: {
      lastCheck: "Last check",
      status: "Status",
      passing: "Passing",
      failing: "Failing",
      unknown: "Can't tell",
      attention: "Needs attention",
      rerun: "Re-run check",
      checking: "Checking…",
      found: "Found",
      why: "Why this matters",
      howToFix: "How to fix",
      ack: {
        title: "Your choice",
        button: "Acknowledge risk",
        adminDue: (due) =>
          `You can accept the risk of working as an administrator, a week at a time. Acknowledge it by ${due}, or this check fails.`,
        adminFailing:
          "Acknowledge the risk to keep working as an administrator for another week, or switch to a standard account.",
        adminAccepted: (at, until) =>
          `You accepted this risk on ${at}. It needs your acknowledgement again on ${until}.`,
        mdmOptional:
          "Device management is optional. If this computer doesn't need it, acknowledge the risk and this check shows as needing attention instead of failing.",
        mdmAccepted: (at) => `You acknowledged on ${at} that this computer isn't managed.`,
      },
    },
    software: {
      search: (count) => `Search ${count} programs`,
      all: (count) => `All ${count}`,
      flagged: (count) => `Past or near end of support · ${count}`,
      nothing: "No programs match.",
      nothingFlagged: "No programs past or near the end of support.",
      supportEnded: (date) => `Support ended ${date}`,
      supportEnds: (date) => `Support ends ${date}`,
      replaceWith: (successor) => `Replace with ${successor}`,
      footer: (date) =>
        `Support dates from the catalog bundled in the app, checked ${date}. Programs it doesn't know show as not assessed.`,
      empty: "Scan this computer to list its programs.",
    },
    saas: {
      browserCheck: "Browser check",
      browserHint: "Finds web apps in Chrome, Edge and Firefox history. Keeps only the last day used.",
      browserDetails:
        "Off unless you turn it on. When it's on, each scan reads the history of Chrome, Edge and Firefox on this computer, and Safari's only if this Mac already gives Sanka Monitor Full Disk Access (the app never asks for it). It matches each site's name against Sanka Monitor's list of business SaaS. For each SaaS it finds, it keeps only the last day you used it and on how many of the last 30 days. Web addresses, page titles and the rest of your history are not stored, are never written to a report and never leave this computer. Turning it off deletes the results.",
      thisScan: (summary) => `This scan: ${summary}`,
      safariHint:
        "macOS lets an app read Safari's history only with Full Disk Access. Sanka Monitor doesn't ask for it, because that permission opens every file on this Mac.",
      allowlist: "Allowlist",
      allowlistNone: "None. Choose your company's file to mark SaaS as allowed or not.",
      machineInUse: "Your company's file, placed by device management",
      chooseFile: "Choose file…",
      stopUsing: "Stop using",
      allowlistError: (error) => `The allowlist couldn't be read, so no SaaS is judged: ${error}`,
      machinePath: (path) => `Device management places the company's file at ${path}.`,
      all: (count) => `All ${count}`,
      notAllowed: (count) => `Not allowed · ${count}`,
      noneNotAllowed: "No SaaS outside the allowlist.",
      none: "No SaaS from Sanka Monitor's catalog was found on this computer.",
      footer: (date) =>
        `SaaS catalog checked ${date}. Only business SaaS in the catalog are matched; a site it doesn't list is never recorded.`,
      empty: "Scan this computer first.",
      ai: "AI",
    },
    reports: {
      save: "Save a report",
      language: "Report language",
      formats: {
        xlsx: { label: "IT asset ledger", hint: "Excel (.xlsx): devices, software, SaaS, risks and checks" },
        html: { label: "One-page risk report", hint: "HTML: opens in a browser, prints on one A4 page" },
        csv: { label: "CSV", hint: "One row per record, for merging" },
      },
      saveButton: "Save…",
      saving: "Saving…",
      saved: "Saved on this computer",
      showInFolder: "Show in folder",
      noScan: "Scan this computer first.",
    },
    privacy: {
      leaves: "Leaves this computer",
      leavesNothing: "Nothing",
      updateChecks: "Check for updates every hour",
      updateHint: (at) => `Sends nothing about this computer · last checked ${at}`,
      checksOff: "Off: install new versions yourself",
      managedOff: "Turned off by your company's device management",
      lastFailed: (error) => `Last check failed: ${error}`,
      details: "Details",
      leavesLocalLong:
        "Sanka Monitor runs 100% locally on this computer. Scans, software, SaaS detections, reports and Work History never leave this computer and are never uploaded anywhere. The only network request this app makes is the optional update check, when enabled: it downloads the latest version manifest from release.sanka.com and sends nothing about this computer.",
      readsTitle: "What Sanka Monitor reads",
      readsShort: "Security settings and installed apps. Browser history only when the browser check is on.",
      reads: [
        "Security settings: disk encryption, firewall, Gatekeeper or SmartScreen, screen lock, OS updates, automatic updates, antivirus, admin rights, device management, Secure Boot or System Integrity Protection",
        "Installed apps and programs: name, version and publisher",
        "Device identity: model, OS version and edition, computer name, serial number",
        "Only if you turn on the browser check: your browsers' history on this computer, to find the business SaaS you use",
      ],
      neverTitle: "What it never collects",
      neverShort: "Files, keystrokes, the screen, window titles and web addresses.",
      never: [
        "Window titles or document names",
        "Web addresses, page titles or browsing history: even with the browser check on, they are never stored, written to a report or sent",
        "Screen contents, screenshots, or recordings",
        "Keystrokes or clipboard contents",
        "Where programs are installed, or the files on this computer",
        "How long any app was used",
      ],
    },
    settings: {
      appearance: "Appearance",
      themes: { system: "System", light: "Light", dark: "Dark" },
      regular: "Regular checks",
      regularHint: "Scan again and tell me when something new appears. Nothing is sent.",
      off: "Off",
      daily: "Daily",
      weekly: "Weekly",
      lastRegular: (at) => `Last regular check: ${at}`,
      launchAtLogin: "Open at login",
      launchHint: "Keeps regular checks running in the menu bar",
      reportLanguage: "Report language",
      language: "Language",
      languageSystem: "System",
      version: (version) => `Sanka Monitor ${version}`,
      upToDate: (at) => `Up to date · checked ${at}`,
      downloaded: (version) => `Version ${version} is downloaded`,
      checkNow: "Check for updates",
      checking: "Checking…",
      restartToUpdate: "Restart to update",
    },
    first: {
      title: "Check this computer for IT risks",
      body: "Sanka Monitor reads this computer's security settings and programs and checks them against vendor support dates.",
      nothingLeaves: "Everything runs locally on this computer. No scan data leaves this computer.",
      steps: ["Security settings", "Installed programs", "Vendor support dates", "SaaS from desktop apps"],
      seeResults: "See results",
    },
  },
  ja: {
    appName: "Sanka Monitor",
    appWord: "Monitor",
    loading: "読み込み中…",
    never: "なし",
    cancel: "キャンセル",
    open: "開く",
    dismiss: "閉じる",
    nav: {
      overview: "概要",
      risks: "リスク",
      checks: "セキュリティチェック",
      inventory: "インベントリ",
      monitor: "Sanka Monitor",
      software: "ソフトウェア",
      saas: "SaaS",
      reports: "レポート",
      privacy: "プライバシー",
      settings: "設定",
    },
    foot: {
      updateReady: (version) => `アップデートの準備完了（${version}）`,
      restart: "再起動",
    },
    banners: {
      updateReady: (version) => `Sanka Monitor ${version} の準備ができました。`,
      updateReadyHint: "アプリを再起動するとインストールされます。",
      restartNow: "今すぐ再起動",
      justUpdated: (version) => `Sanka Monitor ${version} にアップデートしました。`,
      newSince: "前回のスキャン以降の新しいリスク",
    },
    overview: {
      scanning: "このPCをスキャンしています…",
      scanningHint: "数秒かかります。",
      notScanned: "まだスキャンしていません",
      verdict: (risks) => (risks === 0 ? "判定済みの項目にリスクは見つかりませんでした" : `確認が必要なリスク：${risks}件`),
      summary: (passed, checks, past, assessed, unknown) =>
        `チェック ${checks}件中 ${passed}件が合格 · 判定済み ${assessed}件中 ${past}件がサポート終了 · 未判定 ${unknown}件`,
      scanAgain: "もう一度スキャン",
      scanningButton: "スキャン中…",
      lastScan: "前回のスキャン",
      risks: "リスク",
      riskCounts: (high, medium, low) => `高 ${high}・中 ${medium}・低 ${low}`,
      programs: "ソフトウェア",
      programCounts: (programs, past, assessed, unknown) => `${programs}件 · 判定済み ${assessed}件（サポート終了 ${past}件）· 未判定 ${unknown}件`,
      device: "デバイス",
      os: "OSのバージョン",
      osSupport: "サポート状況は未判定",
      notAssessed: "未判定",
      version: "バージョン",
      needsAttention: "対応が必要",
      noRisks:
        "判定済みの項目にリスクは見つかりませんでした。未判定の項目は状況が不明であり、安全を保証するものではありません。",
      today: "今日",
    },
    risks: {
      none: "前回のスキャンでリスクは見つかりませんでした。",
      fix: (fix) => `対応方法：${fix}`,
    },
    check: {
      lastCheck: "前回のチェック",
      status: "状態",
      passing: "合格",
      failing: "不合格",
      unknown: "判定できません",
      attention: "要対応",
      rerun: "もう一度チェック",
      checking: "チェック中…",
      found: "検出内容",
      why: "このチェックが必要な理由",
      howToFix: "対応方法",
      ack: {
        title: "あなたの判断",
        button: "リスクを承認する",
        adminDue: (due) =>
          `管理者アカウントで作業するリスクは、1週間ずつ承認できます。${due}までに承認しないと、このチェックは不合格になります。`,
        adminFailing:
          "管理者アカウントでの作業を続ける場合は、リスクを承認してください（1週間有効）。または標準アカウントに切り替えてください。",
        adminAccepted: (at, until) => `${at}にこのリスクを承認しました。${until}に再度の承認が必要です。`,
        mdmOptional:
          "デバイス管理（MDM）は任意です。このコンピューターに必要ない場合はリスクを承認すると、このチェックは不合格ではなく要対応と表示されます。",
        mdmAccepted: (at) => `${at}に、このコンピューターがデバイス管理されていないことを承認しました。`,
      },
    },
    software: {
      search: (count) => `${count}件のソフトウェアを検索`,
      all: (count) => `すべて ${count}`,
      flagged: (count) => `サポート終了・終了間近 · ${count}`,
      nothing: "一致するソフトウェアはありません。",
      nothingFlagged: "サポート終了・終了間近のソフトウェアはありません。",
      supportEnded: (date) => `${date}にサポート終了`,
      supportEnds: (date) => `${date}にサポート終了予定`,
      replaceWith: (successor) => `移行先：${successor}`,
      footer: (date) =>
        `サポート期限はアプリに同梱したカタログによるもので、確認日は${date}です。カタログにないソフトウェアは未判定と表示されます。`,
      empty: "このPCをスキャンすると、ソフトウェアが一覧表示されます。",
    },
    saas: {
      browserCheck: "ブラウザーの確認",
      browserHint: "Chrome、Edge、Firefoxの閲覧履歴からWebアプリを見つけます。残すのは最終利用日だけです。",
      browserDetails:
        "オンにしない限り行いません。オンにすると、スキャンのたびにこのPCのChrome、Edge、Firefoxの閲覧履歴を読み取ります。Safariは、このMacでSanka Monitorにフルディスクアクセスがすでに許可されている場合だけ読み取ります（アプリから許可を求めることはありません）。サイト名をSanka MonitorのビジネスSaaSの一覧と照合し、見つかったSaaSごとに、最後に使った日と、直近30日のうち使った日数だけを残します。URL、ページのタイトル、その他の閲覧履歴は保存せず、レポートにも書き込まず、このPCの外に出しません。オフにすると、結果を削除します。",
      thisScan: (summary) => `このスキャン：${summary}`,
      safariHint:
        "macOSでは、フルディスクアクセスを許可したアプリだけがSafariの閲覧履歴を読み取れます。この許可はMac内のすべてのファイルを開けるようにするため、Sanka Monitorからは求めません。",
      allowlist: "許可リスト",
      allowlistNone: "なし。会社のファイルを選ぶと、SaaSが許可されているかを判定します。",
      machineInUse: "デバイス管理で配布された会社のファイル",
      chooseFile: "ファイルを選択…",
      stopUsing: "使用をやめる",
      allowlistError: (error) => `許可リストを読み取れないため、SaaSを判定していません：${error}`,
      machinePath: (path) => `デバイス管理で配布する場合の場所：${path}`,
      all: (count) => `すべて ${count}`,
      notAllowed: (count) => `未許可 · ${count}`,
      noneNotAllowed: "許可リストにないSaaSはありません。",
      none: "このPCでは、Sanka MonitorのカタログにあるSaaSは見つかりませんでした。",
      footer: (date) =>
        `SaaSカタログの確認日：${date}。カタログにあるビジネスSaaSだけを照合し、カタログにないサイトは記録しません。`,
      empty: "先にこのPCをスキャンしてください。",
      ai: "AI",
    },
    reports: {
      save: "レポートを保存",
      language: "レポートの言語",
      formats: {
        xlsx: { label: "IT資産台帳", hint: "Excel（.xlsx）：デバイス、ソフトウェア、SaaS、リスク、チェック結果" },
        html: { label: "1ページのリスクレポート", hint: "HTML：ブラウザーで開き、A4 1ページで印刷できます" },
        csv: { label: "CSV", hint: "1行1レコード。複数のPCをまとめるときに使います" },
      },
      saveButton: "保存…",
      saving: "保存中…",
      saved: "このPCに保存したレポート",
      showInFolder: "フォルダーで表示",
      noScan: "先にこのPCをスキャンしてください。",
    },
    privacy: {
      leaves: "PCの外に出る情報",
      leavesNothing: "なし",
      updateChecks: "1時間ごとにアップデートを確認する",
      updateHint: (at) => `このPCの情報は送信しません · 前回の確認：${at}`,
      checksOff: "オフ：新しいバージョンはご自身でインストールしてください",
      managedOff: "会社のデバイス管理によりオフになっています",
      lastFailed: (error) => `前回の確認に失敗しました：${error}`,
      details: "詳細",
      leavesLocalLong:
        "Sanka MonitorはこのPC内だけで完結して動作します。スキャン結果、ソフトウェア一覧、SaaSの検出結果、レポート、作業履歴がこのPCの外に送信されることはありません。このアプリが行う外部通信は、有効にしている場合のアップデート確認のみです。release.sanka.com から最新のバージョン情報を取得し、このPCの情報は送信しません。",
      readsTitle: "Sanka Monitorが読み取る情報",
      readsShort: "セキュリティ設定とインストール済みのアプリ。閲覧履歴はブラウザーの確認がオンの場合だけです。",
      reads: [
        "セキュリティ設定：ディスク暗号化、ファイアウォール、Gatekeeper または SmartScreen、画面ロック、OSアップデート、自動アップデート、ウイルス対策、管理者権限、デバイス管理、セキュアブートまたはシステム整合性保護",
        "インストール済みのアプリとソフトウェア：名前、バージョン、提供元",
        "デバイスの情報：機種、OSのバージョンとエディション、コンピューター名、シリアル番号",
        "ブラウザーの確認をオンにした場合のみ：使っているビジネスSaaSを見つけるための、このPCのブラウザーの閲覧履歴",
      ],
      neverTitle: "収集しない情報",
      neverShort: "ファイル、キー入力、画面、ウィンドウタイトル、URL。",
      never: [
        "ウィンドウタイトル、ドキュメント名",
        "URL、ページのタイトル、閲覧履歴（ブラウザーの確認をオンにしても、保存、レポートへの記載、送信はしません）",
        "画面の内容、スクリーンショット、録画",
        "キー入力、クリップボードの内容",
        "ソフトウェアのインストール先、このPC内のファイル",
        "アプリの利用時間",
      ],
    },
    settings: {
      appearance: "表示",
      themes: { system: "システム", light: "ライト", dark: "ダーク" },
      regular: "定期チェック",
      regularHint: "定期的にスキャンし、新しいリスクが見つかったら知らせます。何も送信しません。",
      off: "オフ",
      daily: "毎日",
      weekly: "毎週",
      lastRegular: (at) => `前回の定期チェック：${at}`,
      launchAtLogin: "ログイン時に開く",
      launchHint: "メニューバーに常駐して定期チェックを実行します",
      reportLanguage: "レポートの言語",
      language: "言語",
      languageSystem: "システム",
      version: (version) => `Sanka Monitor ${version}`,
      upToDate: (at) => `最新です · 確認日時：${at}`,
      downloaded: (version) => `バージョン ${version} をダウンロード済み`,
      checkNow: "アップデートを確認",
      checking: "確認中…",
      restartToUpdate: "再起動してアップデート",
    },
    first: {
      title: "このPCのITリスクを確認します",
      body: "Sanka Monitorは、このPCのセキュリティ設定とソフトウェアを読み取り、提供元のサポート期限と照らし合わせます。",
      nothingLeaves: "処理はすべてこのPC内で完結します。スキャン結果が外部に送信されることはありません。",
      steps: ["セキュリティ設定", "インストール済みのソフトウェア", "提供元のサポート期限", "デスクトップアプリのSaaS"],
      seeResults: "結果を見る",
    },
  },
};

/** Each language's own name, for the report language choice. */
export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", ja: "日本語" };

/**
 * The OS language, which the app follows. A language without a translation
 * falls back to English, so adding one is a matter of adding its strings.
 */
export function systemLang(): Lang {
  const supported = Object.keys(STRINGS) as Lang[];
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    const primary = tag.toLowerCase().split("-")[0];
    const match = supported.find((code) => code === primary);
    if (match) return match;
  }
  return "en";
}

/** Dates in the app's language. */
export function formatTime(iso: string | null, lang: Lang): string {
  if (!iso) return STRINGS[lang].never;
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? STRINGS[lang].never
    : date.toLocaleString(lang === "ja" ? "ja-JP" : "en-US", { dateStyle: "medium", timeStyle: "short" });
}

/** A time today, or a date and time otherwise: "Today, 8:39 AM". */
export function formatWhen(iso: string | null, lang: Lang): string {
  if (!iso) return STRINGS[lang].never;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return STRINGS[lang].never;
  const locale = lang === "ja" ? "ja-JP" : "en-US";
  const time = date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return lang === "ja" ? `今日 ${time}` : `Today, ${time}`;
  }
  return formatTime(iso, lang);
}

export const CONTEXT_STRINGS = {
  en: {
    detectedCount: (count: number) => `${count} repeated ${count === 1 ? "task needs" : "tasks need"} your review`,
    detectedHint: "These actions may belong to one task. You decide whether they do.",
    reviewTasks: "Review tasks",
    reviewTask: "Review detected task",
    sameTask: "Do these actions belong to one task?",
    reviewExplanation: "Monitor grouped these actions because they repeat. Confirm the task or dismiss the suggestion. This does not start automation or send your activity anywhere.",
    confirmTask: "Yes, save this task",
    taskSaved: "Task saved on this device.",
    notTask: "Not one task",
    dismissed: "Suggestion hidden for 30 days. Your activity history is kept.",
    adjustDetails: "Adjust details (optional)",
    savedTaskHint: "These tasks stay on this device until you edit or delete them.",
    pendingCount: (count: number) => `${count} to review`,
    noCandidates: "No tasks to review",
    searchActivity: "Search apps or actions",
    noMatches: "No matching activity. Try another app or action.",
    exportHistory: "Save local copy",
    exportHint: "Save all retained activity and tasks as JSON. The file is not encrypted; choose a private location.",
    exported: "Local copy saved.",
    title: "Work History",
    intro: "Your activity stays here. Monitor finds repeated tasks for you to review.",
    privacy: "History stored in Monitor is encrypted and stays on this device. Activity records are deleted after 48 hours. Repeated activity summaries last 30 days. Saved tasks stay until you delete them.",
    support: "Supports Google Sheets in Chrome or Edge with the Sanka Monitor extension, TextEdit on macOS, and classic Notepad on Windows. Excel, Store Notepad and other apps are not supported yet. Recorded actions suggest activity; they do not confirm that a task was completed.",
    permission: "Native apps need Accessibility permission on macOS or accessible controls on Windows. No screenshots, audio, document or cell contents, titles, URLs, keystrokes or clipboard are recorded. Recording pauses when you lock, sleep, switch users or restart Monitor. Resume it here when you are ready.",
    ownLogin: "This computer login is only used by me",
    ownLoginHint: "Keep recording off if other people use the same computer login.",
    enable: "Start recording",
    pause: "Pause",
    off: "Turn off",
    active: "Recording on this device",
    paused: "Recording paused",
    captureApps: "Apps to record",
    captureHint: "Choose which supported apps can add activity to your local history. Changing this list pauses recording.",
    secureStorage: "Secure storage access",
    secureStorageHint: "Monitor does not ask for your password in the background. If access is blocked, restore it here. macOS may ask you to approve access. Recording stays paused until you start it again.",
    restoreStorage: "Restore secure storage access",
    storageRestored: "Access checked. Select your apps and start recording when you are ready.",
    register: "Connect a browser",
    registration: "Use the Sanka Monitor browser extension to record supported browser activity locally on this computer.",
    installExtension: "Install Sanka Monitor from the Chrome Web Store, or update your existing extension.",
    connectExtension: "Connect the browser you use below. This only links it to the desktop app on this computer.",
    enableExtension: "Select Google Sheets above and start recording. In the extension, allow Google Sheets access. If Chrome closes the panel, reopen it and choose Record Google Sheets.",
    extensionStore: "Get or update extension",
    connectChrome: "Connect Chrome",
    connectEdge: "Connect Edge",
    browserConnected: "Browser connected. Open the Sanka Monitor extension, check the connection, then enable Google Sheets.",
    events: "Recent activity",
    eventsHint: "Monitor finds repeated tasks automatically. Search the last 48 hours; up to 100 recent matches are shown.",
    deleteSelected: "Delete selected",
    erase: "Delete local history",
    eraseConfirm: "Delete the activity and tasks stored in Monitor",
    candidates: "Tasks to review",
    insufficient: "Monitor looks for the same sequence at least three times across two days. Keep recording supported app activity; tasks will appear here automatically.",
    expired: "The original activity records are no longer available.",
    useCandidate: "Review task",
    workflows: "Reviewed tasks",
    editWorkflow: "Task details",
    edit: "Edit",
    name: "Task name",
    purpose: "What is this task for? (optional)",
    steps: "Steps (one per line)",
    exceptions: "Exceptions or decisions",
    required: "Features you need",
    frequency: "Times per week (optional)",
    minutes: "Minutes each time (optional)",
    confirmed: "This description reflects how I work",
    customCode: "Does your company own custom code for this task?",
    unknown: "Not sure",
    yes: "Yes",
    no: "No",
    save: "Save changes",
    delete: "Delete",
    refresh: "Refresh",
    working: "Updating…",
    permissions: "Supported apps and permissions",
    privacyTitle: "Storage and privacy",
    manageCapture: "Manage recording",
    sections: "Work History sections",
    activity: "Activity",
    workflowsTab: "Repeated tasks",
    settingsTab: "Settings",
    noActivity: "No activity recorded yet",
    noActivityHint: "Choose your apps and start recording. Supported actions will appear here.",
    workflowHint: "Monitor found these sequences in your activity. Check whether each one represents a task you repeat.",
    noWorkflows: "Tasks you confirm appear here for your own review and local JSON export.",
    workflowApps: "Apps used in this task",
    eraseTitle: "Delete local data",
    eraseHint: "Deletes activity and tasks stored in Monitor. Exported files stay where you saved them.",
    selectedCount: (count: number) => `${count} selected`,
    repetitions: (count: number, days: number) => `${count} ${count === 1 ? "time" : "times"} over ${days} ${days === 1 ? "day" : "days"}`,
    editNamed: (name: string) => `Edit ${name}`,
    deleteNamed: (name: string) => `Delete ${name}`,
  },
  ja: {
    detectedCount: (count: number) => `${count}件の繰り返す作業を確認できます`,
    detectedHint: "これらの操作が1つの作業にまとまるか確認してください。",
    reviewTasks: "作業を確認",
    reviewTask: "見つかった作業を確認",
    sameTask: "これらは1つの作業ですか？",
    reviewExplanation: "繰り返される操作をMonitorがまとめました。1つの作業として保存するか、候補から外してください。自動化や外部への送信は行いません。",
    confirmTask: "はい、この作業を保存",
    taskSaved: "作業をこの端末に保存しました。",
    notTask: "1つの作業ではない",
    dismissed: "この候補を30日間非表示にしました。操作履歴は削除していません。",
    adjustDetails: "詳細を調整（任意）",
    savedTaskHint: "確認した作業は編集または削除するまでこの端末内に保存します。",
    pendingCount: (count: number) => `未確認 ${count}件`,
    noCandidates: "未確認の作業はありません",
    searchActivity: "アプリ・操作を検索",
    noMatches: "該当する記録がありません。別のアプリや操作で検索してください。",
    exportHistory: "端末にコピーを保存",
    exportHint: "保存期間内の操作履歴と作業をすべてJSON形式で保存します。暗号化されないため、安全な場所を選んでください。",
    exported: "端末にコピーを保存しました。",
    title: "作業履歴",
    intro: "操作履歴はこの端末内に保存します。Monitorが繰り返す作業を見つけ、確認をお手伝いします。",
    privacy: "Monitor内の履歴は暗号化してこの端末内に保存します。操作の記録は48時間後に削除し、繰り返しの操作の概要は30日間、保存した作業は削除するまで保持します。",
    support: "拡張機能を使用するChrome・Edge上のGoogle Sheets、macOSのTextEdit、Windowsの従来版Notepadに対応しています。Excel、Store版Notepad、その他のアプリは未対応です。操作の記録は、作業の完了を示すものではありません。",
    permission: "ネイティブアプリの記録には、macOSのアクセシビリティ権限、またはWindowsで取得可能な操作情報が必要です。画面、音声、文書・セルの内容、タイトル、URL、キー入力、クリップボードは記録しません。ロック、スリープ、ユーザーの切り替え、Monitorの再起動時は一時停止します。準備ができたら、ここで再開してください。",
    ownLogin: "この端末のログインは自分だけが使用しています",
    ownLoginHint: "同じログインを他の人も使用する場合は、記録を有効にしないでください。",
    enable: "記録を開始",
    pause: "一時停止",
    off: "無効にする",
    active: "この端末で記録中",
    paused: "記録は停止中",
    captureApps: "記録するアプリ",
    captureHint: "端末内に操作を記録するアプリを選択します。選択を変更すると記録が一時停止します。",
    secureStorage: "安全な保存領域へのアクセス",
    secureStorageHint: "Monitorはバックグラウンドでパスワードを要求しません。アクセスできない場合は、ここで復旧してください。macOSでアクセスの承認を求められる場合があります。記録は再開するまで停止したままです。",
    restoreStorage: "保存領域へのアクセスを復旧",
    storageRestored: "アクセスを確認しました。アプリを選び、準備ができたら記録を開始してください。",
    register: "ブラウザを接続",
    registration: "対応するブラウザの操作をこの端末内に記録するには、Sanka Monitorの拡張機能を使用します。",
    installExtension: "ChromeウェブストアからSanka Monitorをインストールするか、既存の拡張機能を更新します。",
    connectExtension: "下のボタンで使用するブラウザを接続します。この端末のデスクトップアプリとの接続のみを行います。",
    enableExtension: "上でGoogle Sheetsを選択し、記録を開始します。拡張機能でGoogle Sheetsへのアクセスを許可してください。パネルが閉じた場合は開き直し、「Google Sheetsを記録」を選択します。",
    extensionStore: "拡張機能を入手・更新",
    connectChrome: "Chromeを接続",
    connectEdge: "Edgeを接続",
    browserConnected: "ブラウザを接続しました。Sanka Monitor拡張機能を開いて接続を確認し、Google Sheetsを有効にしてください。",
    events: "最近の操作",
    eventsHint: "繰り返す作業を自動で探します。過去48時間の操作を検索し、新しい順に最大100件を表示します。",
    deleteSelected: "選択した記録を削除",
    erase: "端末内の履歴を削除",
    eraseConfirm: "Monitor内に保存した操作履歴と作業を削除します",
    candidates: "確認する作業",
    insufficient: "2日以上にわたり3回以上繰り返す操作を探します。対応アプリの記録を続けると、候補が自動で表示されます。",
    expired: "元の操作記録はありません。",
    useCandidate: "作業を確認",
    workflows: "確認した作業",
    editWorkflow: "作業の詳細",
    edit: "編集",
    name: "作業名",
    purpose: "何のための作業ですか？（任意）",
    steps: "手順（1行に1つ）",
    exceptions: "例外や判断が必要な点",
    required: "必要な機能",
    frequency: "週あたりの回数（任意）",
    minutes: "1回あたりの分数（任意）",
    confirmed: "説明が実際の作業と一致しています",
    customCode: "この作業の独自コードを自社で所有していますか？",
    unknown: "不明",
    yes: "はい",
    no: "いいえ",
    save: "変更を保存",
    delete: "削除",
    refresh: "更新",
    working: "更新中…",
    permissions: "対応アプリと権限",
    privacyTitle: "保存期間とプライバシー",
    manageCapture: "記録を設定",
    sections: "作業履歴の表示",
    activity: "操作履歴",
    workflowsTab: "繰り返す作業",
    settingsTab: "設定",
    noActivity: "まだ操作の記録はありません",
    noActivityHint: "アプリを選択して記録を開始すると、対応する操作がここに表示されます。",
    workflowHint: "記録された操作から、繰り返している可能性がある作業を見つけました。それぞれが1つの作業か確認してください。",
    noWorkflows: "確認した作業をここに保存します。後から見直したり、JSONとして端末に保存したりできます。",
    workflowApps: "この作業で使うアプリ",
    eraseTitle: "端末内のデータを削除",
    eraseHint: "Monitor内の操作履歴と作業を削除します。エクスポートしたファイルは保存先に残ります。",
    selectedCount: (count: number) => `${count}件を選択中`,
    repetitions: (count: number, days: number) => `${days}日間で${count}回`,
    editNamed: (name: string) => `${name}を編集`,
    deleteNamed: (name: string) => `${name}を削除`,
  },
};

const CONTEXT_LABELS: Record<Lang, Record<string, string>> = {
  en: { navigate: "Navigate", read: "Read", search: "Search", create: "Create", edit: "Edit", export: "Export", import: "Import", approve: "Approve", send: "Send", unknown: "Unknown", observed: "Observed", inferred: "Inferred", user_confirmed: "User confirmed", permission_denied: "Permission unavailable", excluded: "Excluded", private_or_unknown_browser: "Private or unknown browser", locked: "Locked", capacity: "Storage capacity reached", unsupported: "Unsupported", offline: "Offline", insufficient_evidence: "Insufficient evidence" },
  ja: { navigate: "移動", read: "閲覧", search: "検索", create: "作成", edit: "編集", export: "エクスポート", import: "インポート", approve: "承認", send: "送信", unknown: "不明", observed: "記録", inferred: "推定", user_confirmed: "本人確認済み", permission_denied: "権限を利用できません", excluded: "対象外", private_or_unknown_browser: "プライベートまたは確認できないブラウザ", locked: "ロック中", capacity: "保存容量の上限に達しています", unsupported: "未対応", offline: "オフライン", insufficient_evidence: "根拠不足" },
};
export const contextLabel = (lang: Lang, value: string) => CONTEXT_LABELS[lang][value] ?? value;
