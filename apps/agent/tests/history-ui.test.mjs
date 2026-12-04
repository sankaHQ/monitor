import { test } from "node:test";
import assert from "node:assert/strict";
const { chromium } = await import(
  process.env.MONITOR_PLAYWRIGHT_MODULE || "playwright"
);
const testUrl = new URL(process.env.MONITOR_UI_URL || "http://127.0.0.1:1439");
if (
  testUrl.protocol !== "http:" ||
  !["127.0.0.1", "[::1]"].includes(testUrl.hostname) ||
  testUrl.username ||
  testUrl.password ||
  testUrl.pathname !== "/" ||
  testUrl.search ||
  testUrl.hash
) {
  throw new Error(
    "MONITOR_UI_URL must be an HTTP loopback IP origin, without credentials or a path",
  );
}
const base = testUrl.origin;

const SEED_WORKFLOW = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Weekly sales report",
  purpose: "Prepare the sales team's results for the weekly review.",
  appIds: ["web:google-sheets"],
  steps: ["Google Sheets: Export", "Google Sheets: Import"],
  exceptions: "",
  requiredFeatures: "",
  frequencyPerWeek: 1,
  minutesPerRun: 30,
  confirmed: true,
  ownsCustomCode: null,
  episodeIds: [],
};

async function scenario(run, lang = "en", theme = "light") {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 860, height: 580 },
    });
    page.setDefaultTimeout(5000);
    await page.route("**/*", (r) =>
      r.request().url().startsWith(`${base}/`) ? r.continue() : r.abort(),
    );
    await page.addInitScript(
      ({ seedWorkflow, lang, theme }) => {
        localStorage.setItem("sanka-monitor.app-lang", lang);
        localStorage.setItem("sanka-monitor.theme", theme);
        const workflowName =
          lang === "ja" ? "週次売上レポート" : "Weekly sales report";
        const workflow = {
          ...seedWorkflow,
          name: workflowName,
          purpose:
            lang === "ja"
              ? "営業チームの実績をまとめ、週次会議で確認します。"
              : "Prepare the sales team's results for the weekly review.",
        };
        let nextCallback = 1;
        const callbacks = new Map();
        const events = new Map();
        const calls = [];
        const history = {
          ownOsLogin: true,
          settings: {
            enabled: false,
            paused: true,
            allowedAppIds: [],
            allowedDomains: [],
          },
          active: false,
          events: [],
          candidates: [],
          episodes: [],
          workflows: [workflow],
          error: null,
          gap: null,
        };
        window.contextTest = {
          calls,
          workflowName,
          seedDetected: () => {
            const now = new Date("2026-10-29T03:00:00Z");
            history.events = [];
            history.workflows = [];
            history.candidates = [
              ["export", "import"],
              ["create", "send"],
            ].map((actions, ci) => {
              const steps = actions.map((action, ordinal) => ({
                ordinal,
                appId: "web:google-sheets",
                action,
                objectCategory: "spreadsheet",
                provenance: "inferred",
              }));
              const episodes = [0, 1, 2].map((n) => ({
                id: `00000000-0000-4000-8000-0000000000${ci}${n}`,
                day: n === 0 ? "2026-10-28" : "2026-10-29",
                repeatCount: 1,
                extractionVersion: 1,
                steps,
                gaps: [],
              }));
              const evs = episodes.flatMap((episode, n) =>
                steps.map((step, i) => ({
                  ...step,
                  id: `event-${ci}-${n}-${i}`,
                  at: new Date(
                    now.getTime() - n * 3600000 + i * 1000,
                  ).toISOString(),
                  appName: "Google Sheets",
                  gap: null,
                })),
              );
              history.events.push(...evs);
              return {
                id: `00000000-0000-4000-8000-0000000001${ci}0`,
                steps,
                eventIds: evs.map((e) => e.id),
                episodes,
                observedDays: 2,
                repeatCount: 3,
                evidenceExpired: false,
              };
            });
            history.episodes = history.candidates.flatMap((c) => c.episodes);
          },
        };
        window.__TAURI_INTERNALS__ = {
          metadata: {
            currentWindow: { label: "main" },
            currentWebview: { label: "main" },
          },
          transformCallback: (cb) => {
            const id = nextCallback++;
            callbacks.set(id, cb);
            return id;
          },
          invoke: async (cmd, args) => {
            calls.push({ cmd, args });
            if (cmd === "plugin:event|listen") {
              events.set(args.event, [
                ...(events.get(args.event) || []),
                args.handler,
              ]);
              return nextCallback++;
            }
            if (cmd === "get_status")
              return {
                firstRun: false,
                agentVersion: "synthetic",
                updateChecks: true,
                updateChecksManagedOff: false,
                lastUpdateCheckAt: null,
                updateCheckError: null,
                launchAtLogin: false,
                device: {
                  platform: "macos",
                  osVersion: "synthetic",
                  hostname: "synthetic",
                },
                updateReady: null,
                justUpdated: null,
              };
            if (cmd === "get_saved_reports") return [];
            if (cmd === "get_saas_settings")
              return {
                browserCheck: false,
                allowlist: {
                  origin: null,
                  name: null,
                  chosen: null,
                  machinePath: "",
                  entries: 0,
                  unknown: [],
                  error: null,
                  summary: "",
                },
                schedule: null,
                lastScheduledCheckAt: null,
                nudges: [],
                catalogVerifiedOn: "2026-10-29",
              };
            if (cmd === "get_context_history") {
              return structuredClone(history);
            }
            if (cmd === "save_context_workflow") {
              history.workflows = [
                ...history.workflows.filter((w) => w.id !== args.workflow.id),
                structuredClone(args.workflow),
              ];
              history.candidates = history.candidates.filter(
                (c) => c.id !== args.workflow.id,
              );
              return null;
            }
            if (cmd === "dismiss_context_candidate") {
              const removed = history.candidates.find((c) => c.id === args.id);
              history.candidates = history.candidates.filter(
                (c) => c.id !== args.id,
              );
              history.episodes = history.episodes.filter(
                (e) => !removed?.episodes.some((x) => x.id === e.id),
              );
              return null;
            }
            if (cmd === "delete_context_history") {
              if (args.ids) {
                const drop = new Set(args.ids);
                history.events = history.events.filter((e) => !drop.has(e.id));
              } else if (args.workflowId) {
                history.workflows = history.workflows.filter(
                  (w) => w.id !== args.workflowId,
                );
              } else {
                history.events = [];
                history.candidates = [];
                history.episodes = [];
                history.workflows = [];
              }
              return null;
            }
            if (cmd === "export_context_history") return true;
            return null;
          },
        };
      },
      { seedWorkflow: SEED_WORKFLOW, lang, theme },
    );
    await page.goto(base);
    await page
      .getByRole("button", {
        name: lang === "ja" ? "作業履歴" : "Work History",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", {
        name: lang === "ja" ? "繰り返す作業" : "Repeated tasks",
        exact: true,
      })
      .click();
    const expectedName =
      lang === "ja" ? "週次売上レポート" : "Weekly sales report";
    await page.getByText(expectedName, { exact: true }).waitFor();
    await run(page);
    await page.close();
  } finally {
    await browser.close();
  }
}

test("history sections keep local navigation, workflow editing, keyboard access and window reflow working", async () => {
  for (const [lang, theme] of [
    ["en", "light"],
    ["ja", "light"],
    ["en", "dark"],
  ]) {
    await scenario(
      async (page) => {
        const ja = lang === "ja";
        const workflowName = ja ? "週次売上レポート" : "Weekly sales report";
        const section = page.getByRole("group", {
          name: ja ? "作業履歴の表示" : "Work History sections",
          exact: true,
        });
        assert.equal(
          await section
            .getByRole("button", {
              name: ja ? "共有" : "Sharing",
              exact: true,
            })
            .count(),
          0,
          "cloud sharing section must not exist",
        );
        const settingsBtn = section.getByRole("button", {
          name: ja ? "設定" : "Settings",
          exact: true,
        });
        await settingsBtn.focus();
        await page.keyboard.press("Enter");
        await page
          .getByRole("heading", {
            name: ja ? "記録するアプリ" : "Apps to record",
            exact: true,
          })
          .waitFor();
        assert.equal(await settingsBtn.getAttribute("aria-pressed"), "true");
        assert.notEqual(
          await settingsBtn.evaluate((node) => getComputedStyle(node).outlineStyle),
          "none",
        );
        const check = page
          .getByRole("group", {
            name: ja ? "記録するアプリ" : "Apps to record",
            exact: true,
          })
          .getByLabel("Google Sheets (Chrome / Edge)", { exact: true });
        await check.focus();
        await page.keyboard.press("Space");
        assert.equal(await check.isChecked(), true);

        const overflowing = () =>
          page
            .locator("main")
            .evaluate((node) => node.scrollWidth > node.clientWidth);
        assert.equal(await overflowing(), false);
        await page.setViewportSize({ width: 680, height: 580 });
        assert.equal(await overflowing(), false);
        await page.setViewportSize({ width: 860, height: 580 });
        await page.locator("main").evaluate((node) => {
          node.style.zoom = "2";
        });
        assert.equal(
          await overflowing(),
          false,
          "200% content zoom must reflow without clipping",
        );
        await page.locator("main").evaluate((node) => {
          node.style.zoom = "1";
        });
        await page.emulateMedia({ reducedMotion: "reduce" });

        for (const [value, label] of [
          ["workflows", ja ? "繰り返す作業" : "Repeated tasks"],
          ["activity", ja ? "操作履歴" : "Activity"],
          ["settings", ja ? "設定" : "Settings"],
        ]) {
          await section
            .getByRole("button", { name: label, exact: true })
            .click();
          if (process.env.MONITOR_AXE_PATH) {
            await page.addScriptTag({ path: process.env.MONITOR_AXE_PATH });
            const violations = await page.evaluate(
              async () =>
                (
                  await window.axe.run(
                    document.querySelector(".history-page"),
                    {
                      runOnly: {
                        type: "tag",
                        values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
                      },
                    },
                  )
                ).violations,
            );
            assert.deepEqual(
              violations.map((item) => ({
                id: item.id,
                nodes: item.nodes.map((node) => node.target),
              })),
              [],
            );
          }
          if (process.env.MONITOR_SCREENSHOT_DIR)
            await page.screenshot({
              path: `${process.env.MONITOR_SCREENSHOT_DIR}/monitor-history-${value}-${lang}-${theme}.png`,
            });
          if (value === "workflows") {
            await page
              .getByRole("button", {
                name: ja ? `${workflowName}を編集` : `Edit ${workflowName}`,
                exact: true,
              })
              .click();
            assert.equal(
              await page
                .getByLabel(ja ? "作業名" : "Task name", {
                  exact: true,
                })
                .evaluate((node) => node === document.activeElement),
              true,
            );
            await page
              .getByRole("button", {
                name: ja ? "キャンセル" : "Cancel",
                exact: true,
              })
              .click();
            assert.equal(
              await page
                .getByRole("heading", {
                  name: ja ? "確認する作業" : "Tasks to review",
                  exact: true,
                })
                .evaluate((node) => node === document.activeElement),
              true,
            );
          }
        }
      },
      lang,
      theme,
    );
  }
});

test("detected tasks can be confirmed without typing, dismissed without deleting activity, exported and erased locally", async () => {
  for (const [lang, theme] of [
    ["en", "light"],
    ["ja", "light"],
    ["en", "dark"],
  ]) {
    await scenario(
      async (page) => {
        const ja = lang === "ja";
        const nav = page.getByRole("group", {
          name: ja ? "作業履歴の表示" : "Work History sections",
        });
        await page.evaluate(() => window.contextTest.seedDetected());
        await nav
          .getByRole("button", {
            name: ja ? "操作履歴" : "Activity",
            exact: true,
          })
          .click();
        await page
          .getByRole("button", { name: ja ? "更新" : "Refresh", exact: true })
          .click();
        await page
          .getByRole("button", {
            name: ja ? "作業を確認" : "Review tasks",
            exact: true,
          })
          .waitFor();
        const eventCount = await page.getByRole("checkbox").count();
        assert.equal(eventCount, 12);
        await page
          .getByRole("button", {
            name: ja ? "作業を確認" : "Review tasks",
            exact: true,
          })
          .click();
        const review = page.getByRole("button", {
          name: ja ? "作業を確認" : "Review task",
          exact: true,
        });
        assert.equal(await review.count(), 2);
        await review.first().click();
        const heading = page.getByRole("heading", {
          name: ja
            ? "これらは1つの作業ですか？"
            : "Do these actions belong to one task?",
          exact: true,
        });
        assert.equal(
          await heading.evaluate((e) => e === document.activeElement),
          true,
        );
        assert.equal(
          await page.getByRole("textbox").count(),
          0,
          "default review requires no typing",
        );
        await page
          .getByRole("button", {
            name: ja ? "はい、この作業を保存" : "Yes, save this task",
            exact: true,
          })
          .click();
        await page
          .getByRole("heading", {
            name: ja ? "確認した作業" : "Reviewed tasks",
            exact: true,
          })
          .waitFor();
        assert.equal(await review.count(), 1);
        const savedName = await page.evaluate(
          () =>
            window.contextTest.calls.find(
              (c) => c.cmd === "save_context_workflow",
            ).args.workflow.name,
        );
        assert.ok(savedName.includes("Google Sheets"));
        await page.getByText(savedName, { exact: true }).waitFor();
        await nav
          .getByRole("button", {
            name: ja ? "操作履歴" : "Activity",
            exact: true,
          })
          .click();
        await page
          .getByRole("button", { name: ja ? "更新" : "Refresh", exact: true })
          .click();
        await nav
          .getByRole("button", {
            name: ja ? "繰り返す作業" : "Repeated tasks",
            exact: true,
          })
          .click();
        assert.equal(
          await page.getByText(savedName, { exact: true }).count(),
          1,
          "refresh must not duplicate reviewed tasks",
        );
        assert.equal(
          await review.count(),
          1,
          "reviewed pattern must not be suggested again",
        );
        await review.click();
        await page
          .getByRole("button", {
            name: ja ? "1つの作業ではない" : "Not one task",
            exact: true,
          })
          .click();
        assert.equal(await review.count(), 0);
        await nav
          .getByRole("button", {
            name: ja ? "操作履歴" : "Activity",
            exact: true,
          })
          .click();
        assert.equal(
          await page.getByRole("checkbox").count(),
          eventCount,
          "dismissal must preserve activity",
        );
        await page.getByRole("searchbox").fill("Google Sheets");
        assert.equal(await page.getByRole("checkbox").count(), eventCount);
        await page
          .getByRole("button", {
            name: ja ? "端末にコピーを保存" : "Save local copy",
            exact: true,
          })
          .click();
        await page
          .getByText(
            ja ? "端末にコピーを保存しました。" : "Local copy saved.",
            { exact: true },
          )
          .waitFor();
        await nav
          .getByRole("button", { name: ja ? "設定" : "Settings", exact: true })
          .click();
        await page
          .getByText(ja ? "端末内のデータを削除" : "Delete local data", {
            exact: true,
          })
          .click();
        await page
          .getByLabel(
            ja
              ? "Monitor内に保存した操作履歴と作業を削除します"
              : "Delete the activity and tasks stored in Monitor",
            { exact: true },
          )
          .check();
        await page
          .getByRole("button", {
            name: ja ? "端末内の履歴を削除" : "Delete local history",
            exact: true,
          })
          .click();
        await nav
          .getByRole("button", {
            name: ja ? "操作履歴" : "Activity",
            exact: true,
          })
          .click();
        await page
          .getByRole("heading", {
            name: ja ? "まだ操作の記録はありません" : "No activity recorded yet",
            exact: true,
          })
          .waitFor();
      },
      lang,
      theme,
    );
  }
});
