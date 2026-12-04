# Windows agent

Windows is a primary platform for Sanka Monitor. This page lists what the Windows
build does, what is verified where, and the checklist for the Windows 11 VM.

## What runs on Windows

| Area | Implementation | Permission |
|---|---|---|
| Posture | One PowerShell probe (`monitor-posture::windows::POSTURE_SCRIPT`) → BitLocker (shell property `System.Volume.BitLockerProtection`), firewall profiles, SmartScreen, screen lock (inactivity policy / secure screensaver / sleep + sign-in on wake within 10 min; the sleep route on battery too when `Win32_Battery` lists one), pending updates from the Windows Update cache, automatic updates (`NoAutoUpdate` policy, `wuauserv` start type), antivirus (`root/SecurityCenter2` `AntiVirusProduct.productState`), local admin (`whoami /groups` holds `S-1-5-32-544`, also as UAC "deny only"), device management (an `MS DM Server` enrollment under `HKLM\SOFTWARE\Microsoft\Enrollments`, else `Win32_ComputerSystem.PartOfDomain`), Secure Boot (`SecureBoot\State\UEFISecureBootEnabled`). TPM is not checked: `Get-Tpm` / `Win32_Tpm` need admin. | none (user-level, no admin) |
| Installed software | One PowerShell probe (`monitor-inventory::windows::INVENTORY_SCRIPT`) → the Uninstall keys in HKLM, HKLM\WOW6432Node and HKCU, minus `SystemComponent = 1`, entries with a `ParentKeyName`, patches (`ReleaseType` Update / Hotfix / Security Update / Service Pack, `KB…`, "Security Update for …", "Update for Microsoft …"); plus the user's Store packages (`Get-AppxPackage`, no frameworks, `SignatureKind = Store`). | none |
| Login item | `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` entry with `--background` (tauri-plugin-autostart), controlled in Settings → Open at login | none |
| Device info | Registry build/display version (Windows 11 is inferred from build ≥ 22000) and `EditionID`, `Win32_ComputerSystem`, `Win32_BIOS` | none |
| Update policy | Optional `HKLM\SOFTWARE\Policies\Sanka\Monitor\DisableUpdateChecks` (`REG_DWORD`) disables automatic update checks | none (read-only) |
| Packaging | `tauri.windows.conf.json`: NSIS (per-user, EN/JA; the released installer and the update package) + MSI (per-machine), WebView2 bootstrapper; `icons/icon.ico` | — |

The posture and inventory probes print ASCII-only JSON (anything else escaped as
`\uXXXX`): `powershell.exe` writes redirected output in the OEM code page, so a
Japanese product name or an `®` would otherwise arrive as invalid UTF-8 and lose the
whole probe.

## Verification status

- Compiled and clippy-clean on `windows-latest` (CI job "Lint, test, build
  (Windows)"); the pure parsers (posture JSON → checks, powercfg output,
  inventory JSON → programs) are unit-tested on every platform.
- CI also runs the command-line scan on the `windows-latest` runner (the real
  PowerShell probes and report writers) and keeps its CSV, workbook and report
  as an artifact for a week. A runner is Windows Server, not a person's PC.
- **Not yet exercised on a real Windows session.** The items below are the
  assumptions to confirm on the VM, in order.

## VM checklist (Parallels, Windows 11 ARM)

Installers for the VM come from the on-demand workflow **Windows test build
(unsigned)** (`gh workflow run windows-test-build.yml`): download the artifact
from the run, copy the `.exe` into the VM, accept the SmartScreen warning. A
release dry run (below) gives the signed installer instead.

1. Local scan: install the NSIS build; the window opens, finishes a scan, and the
   app appears in the tray; a tray click opens its menu.
2. Reports: Save… writes the Excel ledger, the HTML report and the CSV where chosen,
   and they open in Excel and Edge (the HTML report prints on one A4 page). Run
   `sanka-monitor-agent.exe scan --out C:\Temp\scans --format all` from a
   terminal: it prints the files and a summary, and the CSV merges in
   `templates/fleet/sanka-monitor-fleet-en.xlsx` (Refresh All).
3. Overview → Security checks: ten checks resolve to true/false (never all "unknown");
   a standard account passes "No local admin rights", the default VM account (an
   admin) fails it. Note how long the scan takes — the Windows Update offline search
   is the slow signal.
4. Software: compare with Settings → Apps → Installed apps (same programs, no KB
   updates, no runtime components, Store apps by package name). Install a program
   with a Japanese name (or switch the display language to Japanese) and confirm the
   name arrives intact and the checks still resolve.
5. Settings → Open at login: enable it, sign out of Windows and back in; confirm the
   agent starts in the tray without opening its window, and turning it off removes
   the `Run` entry.
6. Work History (optional): confirm classic Notepad capture, pause on lock/sleep,
   local JSON export and local erasure.

## Release

Windows ships from the same **Release (macOS + Windows)** workflow as the Mac app
(`.github/workflows/release.yml`; tag, dry run and manual publishing are in the
README's Release section). One tag publishes both, and one `latest.json` serves
both updaters. The Windows job, on `windows-latest`:

1. Downloads Microsoft's Artifact Signing client (`Microsoft.ArtifactSigning.Client`
   from NuGet, the version and SHA-256 pinned in `scripts/setup-windows-signing.ps1`)
   and finds the Windows SDK SignTool (10.0.22621 or later). It signs only with the
   service principal in the secrets below: no Azure CLI, managed identity or
   interactive login.
2. Signs a small throwaway .NET program first, so a signing problem stops the job
   before the Rust build.
3. Builds the NSIS installer and the per-machine MSI (`--bundles nsis,msi`). Tauri calls
   `scripts/sign-windows.ps1` for the executables it packages and for the installer
   through a structured `signCommand`, so spaces in paths survive. Each file gets a
   SHA-256 Authenticode signature with the description "Sanka Monitor" and a SHA-256
   RFC 3161 timestamp from `http://timestamp.acs.microsoft.com`. The build also signs
   the installer for the updater (`*-setup.exe.sig`, Monitor's updater key): the
   installer is the update package, and `latest.json` points `windows-x86_64` at
   `Sanka-Monitor-<version>-x64-setup.exe`. The MSI installs for every user of the PC,
   for device management (Intune); it is not an update package.
4. Extracts `sanka-monitor-agent.exe` from the installer with 7-Zip and checks it, the
   installer and the MSI with `Get-AuthenticodeSignature`: status Valid, publisher
   `Sanka, Inc.`, timestamped. Tauri puts an unsigned copy of the executable back in
   `target/` after bundling, so only the extracted one counts. The results and the
   SHA-256 of both files stay in the run as `windows-signatures.json`, next to the
   extracted executable, in the `monitor-windows` artifact.

Windows signing secrets (Actions secrets on this repository; the workflow stops
before building if any is missing):

| Secret | Value |
| --- | --- |
| `MONITOR_AZURE_TENANT_ID` | The Microsoft Entra tenant of the signing service principal |
| `MONITOR_AZURE_CLIENT_ID` | The service principal's client (application) ID |
| `MONITOR_AZURE_CLIENT_SECRET` | The service principal's client secret |
| `MONITOR_AZURE_SIGNING_ENDPOINT` | The Artifact Signing account's regional endpoint URL |
| `MONITOR_AZURE_SIGNING_ACCOUNT` | The Artifact Signing account name |
| `MONITOR_AZURE_SIGNING_PROFILE` | The certificate profile name (publisher Sanka, Inc.) |

There is no unsigned release path. Unsigned installers for testing come from
**Windows test build (unsigned)** above; SmartScreen warns on first launch of those.
