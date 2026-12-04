<div align="center">

<img src="docs/assets/sanka-monitor-logo.png" alt="Sanka Monitor" width="120" height="120">

# Sanka Monitor

The free, open source app that finds the IT risks on a computer: security settings
that are off, an OS or programs past the end of vendor support, and the SaaS and AI
tools in use. It runs 100% locally on macOS and Windows, needs no account, and never
uploads scan data anywhere.

[![Release](https://img.shields.io/github/v/release/sankaHQ/monitor?label=release)](https://github.com/sankaHQ/monitor/releases/latest)
[![Platforms](https://img.shields.io/badge/platforms-macOS%2013%2B%20%7C%20Windows%2010%2F11-472cf5)](https://sanka.com/monitor/download/)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![Download](https://img.shields.io/badge/download-sanka.com%2Fmonitor-472cf5)](https://sanka.com/monitor/download/)

**[Download for Mac](https://sanka.com/monitor/download/mac)** ·
**[Download for Windows](https://sanka.com/monitor/download/windows)** ·
[All downloads](https://sanka.com/monitor/download/)

<br>

<img src="docs/assets/sanka-monitor-overview.png" alt="Sanka Monitor's Overview: 2 risks to review, 8 of 10 security checks passing, a sidebar listing each security check with its status, and the two risks that need attention with one fix each (sample data)." width="760">

</div>

---

## Why Sanka Monitor?

- **See the risks in seconds**: the first scan runs as soon as the app opens and
  lists what needs attention, highest first, each with one clear fix
- **Every check explained**: disk encryption, firewall, Gatekeeper or SmartScreen,
  screen lock, OS and automatic updates, malware protection, admin rights, device
  management, and SIP or Secure Boot, each with its status, why it matters and
  Re-run
- **Programs past vendor support**: installed software is checked against the
  lifecycle catalog bundled in the app, with the end-of-support date and a successor
- **Shadow IT and shadow AI**: the SaaS and AI tools in use, from installed apps (and
  your browsers' history only if you turn that on), judged against your local
  allowlist
- **100% local**: no account, no cloud backend, no admin rights, no background
  service, no macOS privacy prompt. The only optional network request is the update
  check, which sends nothing about the computer and can be turned off in Privacy or
  by IT policy
- **English and Japanese**: the app, its menus and its reports follow your
  computer's language, and you can switch in Settings
- **Reports your IT team can use**: an Excel IT asset ledger (IT資産台帳), a
  one-page risk report and CSV, in English or Japanese, plus a headless CLI for
  fleet scans
- **Open source**: Apache-2.0, signed and notarized builds, every release file with
  a SHA-256 and a build-provenance attestation

## Get started

1. **Download** the app for [Mac](https://sanka.com/monitor/download/mac) (Apple
   silicon; [universal build for Intel Macs](https://sanka.com/monitor/download/mac-universal))
   or [Windows](https://sanka.com/monitor/download/windows) (x64).
2. **Install**: on a Mac, drag Sanka Monitor into Applications; on Windows, run the
   installer (no admin rights needed).
3. **Open it.** The scan starts at once. Review the risks on **Overview**, open any
   security check for why it matters and how to fix it, and use **Reports** to save
   the Excel ledger, one-page HTML report, or CSV.

The app can update itself: a new version downloads in the background and installs
the next time the app restarts. You can turn the update check off under Privacy (or
by IT policy with `DisableUpdateChecks`).

| | Requirement |
| --- | --- |
| macOS | 13 Ventura or later; Apple silicon, or Intel with the universal build |
| Windows | Windows 10 or 11, x64 |
| Account | None |

## Your data

Sanka Monitor reads the computer's security settings, its installed apps and
programs, and its identity (model, OS version, computer name, serial number).
Your browsers' history is read only if you turn on the browser check, and even
then web addresses and page titles are never stored, written to a report or sent.

It never collects window titles, document names, screen contents, keystrokes,
the clipboard, or the files on the computer. No scan, software, SaaS, or Work
History data is ever uploaded. Details are in [How it works](#how-it-works) and
[SECURITY.md](SECURITY.md).

## For IT teams

Deploy Sanka Monitor to a fleet using your existing device management tool (Jamf Pro,
Kandji, Intune, Group Policy):

- **Install packages:** signed `.pkg` or DMG on macOS, per-machine MSI or per-user
  installer on Windows.
- **Fleet scans without any cloud backend:**
  `sanka-monitor-agent scan --out <folder>` writes one CSV per computer to a folder
  your company controls, and the Excel workbooks in `templates/fleet/` merge them
  with Power Query ([docs/fleet-scan.md](docs/fleet-scan.md)).
- **Company SaaS allowlist:** place `allowlist.json` at
  `/Library/Application Support/Sanka Monitor/allowlist.json` (macOS) or
  `%ProgramData%\Sanka Monitor\allowlist.json` (Windows), or pass `--allowlist`.
- **Disable automatic update checks:** set `DisableUpdateChecks = true` in macOS
  Managed Preferences (`com.sanka.monitor`) or `DisableUpdateChecks = 1` (`REG_DWORD`)
  in `HKLM\SOFTWARE\Policies\Sanka\Monitor` on Windows.

## How it works

Sanka Monitor is local-only:

- **Local scan.** No account and no cloud service. The app scans the computer,
  evaluates the result against the lifecycle catalog bundled in the app
  (`crates/monitor-findings/catalog/`) and shows the risks. It saves an Excel
  workbook in the IT資産台帳 (IT asset ledger) layout, a CSV and a one-page IT risk
  report (HTML, prints to one A4 page), in Japanese or English, where you choose.
  Nothing is uploaded. The only optional network request is the hourly update check,
  which downloads `latest.json` from `release.sanka.com` (or this repository's latest
  release), sends nothing about the computer, and can be turned off under Privacy or
  via managed policy.
- **The SaaS the computer uses.** Each scan maps installed desktop apps (Slack,
  Zoom, ChatGPT, …) to their SaaS in the catalog bundled in the app
  (`crates/monitor-saas/catalog/saas.json`: product, vendor, category, AI flag, web
  hosts and desktop-app identifiers). The **browser check** is off until you turn it
  on: then scans read the Chrome, Edge and Firefox history files on the computer
  (Safari only where Full Disk Access is already granted; the app never asks for it),
  match host names against the catalog and keep per SaaS only the last day used and
  the days used in the last 30. Web addresses, page titles and the rest of the history
  are not stored, never written to a report and never sent. A **company allowlist**
  (JSON; chosen in the app, placed by device management, or `--allowlist` on the
  command line) marks each SaaS allowed or not; SaaS not on it become shadow IT /
  shadow AI risks. Optional **regular checks** rescan daily or weekly and nudge in
  the window and the tray when something new appears.
- **Fleet scan.** `sanka-monitor-agent scan --out <folder>` writes one CSV per PC
  for device management tools, and the workbooks in `templates/fleet/` merge a
  folder of them with Power Query. See [docs/fleet-scan.md](docs/fleet-scan.md).
- **Lifecycle coverage.** Overview and HTML/Excel summaries show assessed and
  not-assessed program counts separately. No finding among assessed items does not
  establish that unassessed software or OS versions are safe.

## Privacy model

Checks (user-level: no admin rights, no root daemon, no macOS privacy prompt; `pass:
null` when a check cannot tell): disk encryption, firewall, Gatekeeper / SmartScreen,
screen lock (the screen locks within 10 minutes of inactivity, on battery and plugged
in), pending OS updates, automatic updates, antivirus (XProtect on macOS, Security
Center on Windows), the signed-in user is not a local admin, device management (MDM;
or an Active Directory domain on Windows), Secure Boot (Windows) and System Integrity
Protection (macOS). TPM is not checked: Windows only reports it to admins.

Installed software: the `.app` bundles in `/Applications` (one level of subfolders,
never inside a bundle, no symlinks) and `~/Applications` on macOS; the Uninstall
registry entries (minus system components, child entries and patches) and the user's
Microsoft Store packages on Windows. Each item is a source, an identifier (bundle id,
registry key name or package family), a name, a version and, on Windows, a publisher.

Findings are computed on the device using the bundled lifecycle catalog
(`crates/monitor-findings/catalog/rules.json` plus a snapshot of the public
`https://sanka.com/lab/eol-catalog.json`).

Structurally minimal data: the scan and history types have no fields for window
titles, URLs, document contents, keystrokes, or screen captures, and inventory
items none for install locations, file names or user names. See the in-app Privacy
pane and [docs/PROVENANCE.md](docs/PROVENANCE.md).

## Layout

```
apps/agent/              Monitor: Tauri v2 shell (tray, windows, updater), the local
                         scan and the `scan` command line, + small React UI
crates/monitor-context   Local encrypted Work History store and repeated-task detector
crates/monitor-findings  The bundled lifecycle catalog and the on-device finding rules
crates/monitor-report    Local reports: IT asset ledger (xlsx), CSV, one-page report (HTML), JA/EN
crates/monitor-saas      The bundled SaaS catalog, desktop-client mapping, the opt-in browser check,
                         the local allowlist
crates/monitor-inventory Installed software (macOS app bundles; Windows Uninstall registry + Store)
crates/monitor-posture   Posture trait + per-platform checks (macOS, Windows)
templates/fleet/         Excel workbooks (Power Query) that merge a folder of per-PC CSVs
```

## Develop

Requirements: Rust (stable), Node 24+, Xcode command line tools.

```bash
(cd apps/agent && npm ci && npm run build)       # generate_context reads dist/: build before cargo
cargo test --workspace                           # from repo root
(cd apps/agent && npm run tauri dev)             # run Monitor with hot reload
cargo run -p monitor-report --example sample_reports -- /tmp/r   # sample reports, no scan
python3 templates/fleet/build_fleet_template.py  # rebuild the fleet workbooks
```

The lifecycle catalog is data: refresh the public EOL snapshot with
`curl -fsS https://sanka.com/lab/eol-catalog.json -o crates/monitor-findings/catalog/eol-catalog.json`.

`cargo fmt --all` and `cargo clippy --workspace --all-targets -- -D warnings` must be
clean; CI enforces both.

## Release

Releases are published from this repository, so the source and the binaries come
from the same place. Signing and notarization secrets are Actions secrets only,
never committed.

`Release (macOS + Windows)` (`.github/workflows/release.yml`, manual dispatch) builds
and signs everything and publishes it as release `vX.Y.Z`, this repository's latest
release, and on `https://release.sanka.com/monitor/`:

- **macOS, Apple silicon (arm64):** the default download, signed with the Developer ID,
  notarized and stapled.
- **macOS, universal:** the same app for Apple silicon and Intel Macs, for Intel Macs
  and for the `.pkg`.
- **macOS `.pkg`** for device management: installs the universal app in `/Applications`,
  signed with the Developer ID Installer certificate, notarized and stapled.
  Built only when the three `MACOS_INSTALLER_*` secrets are set; without them the release
  ships without a `.pkg`, and IT deploys the universal DMG.
- **DMGs** are signed, notarized and stapled themselves (Tauri notarizes only the app
  inside), with the Lens layout from `apps/agent/src-tauri/dmg/background.png`.
- **Windows:** the per-user NSIS installer (x64), the download and the update package,
  and a per-machine MSI for device management. Both are Authenticode-signed through
  Microsoft Artifact Signing with the publisher Sanka, Inc. See
  [docs/windows.md](docs/windows.md#release).
- **Every file** is listed with its SHA-256 in `SHA256SUMS` and has a GitHub
  build-provenance attestation (see [SECURITY.md](SECURITY.md#verifying-a-download)).
- **Updates** are signed with Monitor's updater key (the public key is in
  `tauri.conf.json`). `latest.json` points `darwin-aarch64` at the arm64 app,
  `darwin-x86_64` at the universal app and `windows-x86_64` at the installer. The app
  reads it from the CDN first and from this repository's latest release second, stages
  a newer build in the background and installs it when the app restarts or quits, or
  after its window has been closed for 30 minutes (`apps/agent/src-tauri/src/updates.rs`).

The workflow refuses a tag other than `v` + the version in
`apps/agent/src-tauri/Cargo.toml` (the agent's only version source), and checks that
every secret below exists before any build starts. Publishing runs in the `release`
environment, whose reviewers approve the run; turn on immutable releases and a tag
ruleset for `v*` in the repository settings.

| Actions secret | Used for |
| --- | --- |
| `MACOS_APPLE_CERTIFICATE`, `MACOS_APPLE_CERTIFICATE_PASSWORD`, `MACOS_APPLE_SIGNING_IDENTITY` | Developer ID Application signing |
| `MACOS_INSTALLER_CERTIFICATE`, `MACOS_INSTALLER_CERTIFICATE_PASSWORD`, `MACOS_INSTALLER_SIGNING_IDENTITY` | Developer ID Installer signing (the `.pkg`). Optional: leave all three unset to release without a `.pkg` |
| `MACOS_APPLE_ID`, `MACOS_APPLE_APP_SPECIFIC_PASSWORD`, `MACOS_APPLE_TEAM_ID` | Notarization |
| `TAURI_UPDATER_PRIVATE_KEY`, `TAURI_UPDATER_PRIVATE_KEY_PASSWORD` | Updater signatures (`.sig`) |
| `MONITOR_AZURE_TENANT_ID`, `MONITOR_AZURE_CLIENT_ID`, `MONITOR_AZURE_CLIENT_SECRET` | Windows: the signing credential |
| `MONITOR_AZURE_SIGNING_ENDPOINT`, `MONITOR_AZURE_SIGNING_ACCOUNT`, `MONITOR_AZURE_SIGNING_PROFILE` | Windows: the Artifact Signing account and certificate profile |
| `MONITOR_CDN_ACCESS_KEY_ID`, `MONITOR_CDN_SECRET_ACCESS_KEY`, `MONITOR_CDN_BUCKET` | Publishing: the Tigris bucket behind release.sanka.com |
| `MONITOR_RELEASE_APP_CLIENT_ID`, `MONITOR_RELEASE_APP_PRIVATE_KEY` | Publishing the GitHub release via a GitHub App with Contents read and write |

The bucket is public, with `release.sanka.com` set as its custom domain and a CNAME from
`release.sanka.com` to `<bucket>.t3.tigrisbucket.io`. The S3 endpoint defaults to
`https://t3.storage.dev`; set the repository variable `MONITOR_CDN_ENDPOINT` to use another.

A dry run (the default) builds, signs and notarizes everything and uploads the release
files to the workflow run as the artifact `sanka-monitor-vX.Y.Z`. Publishing is the
same run with `dry_run=false`:

```bash
gh workflow run release.yml --repo sankaHQ/monitor -f version=vX.Y.Z -f dry_run=true -f release_notes="<notes>"
gh workflow run release.yml --repo sankaHQ/monitor -f version=vX.Y.Z -f dry_run=false -f release_notes="<notes>"
```

## License, security and contributing

Sanka Monitor is licensed under the [Apache License 2.0](LICENSE); see [NOTICE](NOTICE)
and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Report vulnerabilities privately
as described in [SECURITY.md](SECURITY.md). To contribute, start with
[CONTRIBUTING.md](CONTRIBUTING.md).

## Private Work History (opt-in preview)

Work History is an independent, local-only desktop mode, off by default. Choose
specific apps and confirm that the OS login is yours, then explicitly enable/resume.
Shared OS logins remain inventory-only. Lock, sleep, user switching and revoked
secure storage stop capture. Unlocking never resumes it; restarting begins paused.

Initial profiles are **Google Sheets in Chrome or Edge** through the
[Sanka Monitor extension](https://github.com/sankaHQ/monitor-extension), system
TextEdit on macOS, and classic system Notepad on Windows. Native Excel, Store Notepad
and other surfaces are unsupported. Native capture needs the person's OS
Accessibility/UIA access; Monitor does not grant it. Normalized actions are inferred
interactions, not proof that an operation completed. No titles, full URLs,
documents/cells, input values, keystrokes, clipboard, screenshots or audio are
recorded.

Browse and search local app activity in Work History. Monitor detects repeated
sequences automatically after three occurrences across two days, then asks whether
the actions belong to one task. Confirm a prefilled task without completing a form;
its name, purpose and exceptions can be adjusted optionally. Reviewed tasks retain
the stable pattern identity, so polling does not create duplicates. “Not one task”
hides that suggestion for 30 days without deleting activity. “Save local copy”
exports activity and tasks as unencrypted JSON to an explicitly chosen private file,
without tokens or settings. Exported files remain where you saved them; erasing
Monitor history does not remove independent exports. Missing evidence is shown as
missing, never as unused software or lack of work. Encrypted events expire after 48
hours; minimized occurrences after 30 days. Saved descriptions remain until deleted.
The key lives in the current OS user's secure storage; there is no plaintext fallback.
Erase-all removes local history and interrupted snapshots without requiring the
decryption key, while refusing stores open in another process.

The extension keeps the published Chrome Web Store identity
`pnmoihnlnknipihnmjipgcanlifjenhh`, pinned in
`apps/agent/src-tauri/browser-extension-identity.json`. Browser source, packaging
and browser-boundary tests live in `sankaHQ/monitor-extension`; this repository
does not publish a separate companion. Work History's Chrome/Edge setup button
registers a **per-user** native host; it does not install the extension, request
browser permissions or enable capture. macOS uses a private launcher under the
app data directory and the selected browser's NativeMessagingHosts directory;
Windows uses an app manifest and the selected browser's HKCU registration.
Unrelated existing registrations are preserved. The host runs the desktop binary's
`--context-browser-host <extension-origin>` mode (Windows also accepts Chromium's
direct origin argument), before any app/UI startup. It relays only closed v1
status/pause/normalized observation frames through a bounded loopback channel with
a per-launch OS-keychain secret; it cannot fetch history or upload content.

Background keychain operations never request a macOS password dialog. If secure
storage access is unavailable, history stays paused; you can explicitly choose
**Work History → Settings → Secure storage access → Restore secure storage access**.
That foreground action may request OS approval and does not resume recording.
No encrypted history is discarded and no plaintext fallback is introduced. Browser-only
capture does not poll native Accessibility.
