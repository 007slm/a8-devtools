#!/usr/bin/env node
/**
 * Shared Herdr GUI (`herdr-app`) + OpenCode Executor Base Library.
 *
 * Consumed by both `/a8-herdr` (`skills/a8-herdr/scripts/herdr.mjs`) and
 * `/a8-dsh-review` (`skills/a8-dsh-review/scripts/review.mjs`).
 *
 * Design invariants:
 * - Every session is opened as a visible, actively focused Tab inside `herdr-app`
 *   GUI (auto-launching & raising the GUI window when needed); never spawns hidden
 *   CLI-only terminals.
 * - Active tab focus is explicitly enforced via `tab.unsettle` (if settled) ->
 *   `space.select` -> `tab.select` -> `pane.focus` -> raise GUI window, and
 *   verified against `herdr-app status` (with bounded retries).
 * - Completion detection watches a deterministic per-round `.done`/report file
 *   via `fs.watch` paired with bounded `hc get` liveness checks, avoiding 180s
 *   timeouts when interactive `opencode` does not emit Herdr agent status.
 *
 * Zero third-party dependencies. All helper commands run with `windowsHide: true`.
 */

import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, watch } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

const ANSI_PATTERN =
  // eslint-disable-next-line no-control-regex
  /\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~]|\][^\x07\x1B]*(?:\x07|\x1B\\))/g;

export function stripAnsi(text) {
  return String(text ?? "")
    .replace(ANSI_PATTERN, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
}

export function sanitizeSlug(name) {
  return (
    String(name ?? "task")
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "task"
  );
}

export function sleepMs(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function candidateBinPaths(kind) {
  const localAppData = process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local");
  if (kind === "herdr-app") {
    return [
      process.env.A8_HERDR_APP_BIN,
      join(localAppData, "Programs", "herdr-app", "herdr-app.exe"),
      join(localAppData, "Programs", "herdr-app", "herdr-app"),
    ].filter(Boolean);
  }
  if (kind === "hc") {
    return [
      process.env.A8_HERDR_CORE_BIN,
      join(localAppData, "Programs", "herdr-core", "hc.exe"),
      join(localAppData, "Programs", "herdr-core", "hc"),
    ].filter(Boolean);
  }
  return [];
}

export function resolveBin(kind, overridePath) {
  if (typeof overridePath === "string" && overridePath.trim() !== "") {
    if (!existsSync(overridePath)) {
      throw new Error(`指定的 ${kind} 可执行文件不存在: ${overridePath}`);
    }
    return overridePath;
  }
  for (const candidate of candidateBinPaths(kind)) {
    if (existsSync(candidate)) return candidate;
  }
  const probeCmd = process.platform === "win32" ? "where.exe" : "which";
  const probe = spawnSync(probeCmd, [kind], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (probe.status === 0) {
    const first = (probe.stdout ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean);
    if (first) return first;
  }
  const envName = kind === "herdr-app" ? "A8_HERDR_APP_BIN" : "A8_HERDR_CORE_BIN";
  throw new Error(
    `未找到 ${kind} 可执行文件。请确认已安装 Herdr，或通过环境变量 ${envName} 指定路径。`,
  );
}

export function runBin(bin, args, options = {}) {
  const result = spawnSync(bin, args, {
    cwd: options.cwd,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) {
    throw new Error(`执行 ${bin} 失败: ${result.error.message}`, { cause: result.error });
  }
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function runJsonBin(bin, args, contextLabel) {
  const res = runBin(bin, args);
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout).trim();
    throw new Error(`${contextLabel} 失败 (exit=${res.status}): ${detail}`);
  }
  const text = res.stdout.trim();
  if (text === "") return null;
  return JSON.parse(text);
}

export function buildOpencodeArgv({ cmd, model, agent, prompt, extraArgs = [] } = {}) {
  const effectiveCmd =
    typeof cmd === "string" && cmd.trim() !== ""
      ? cmd.trim()
      : process.env.A8_HERDR_CMD?.trim() || "opencode";
  const effectiveModel =
    typeof model === "string" && model.trim() !== ""
      ? model.trim()
      : process.env.A8_HERDR_MODEL?.trim() || "";
  const effectiveAgent =
    typeof agent === "string" && agent.trim() !== ""
      ? agent.trim()
      : process.env.A8_HERDR_AGENT?.trim() || "";

  const argv = [effectiveCmd];
  if (effectiveModel !== "") argv.push("--model", effectiveModel);
  if (effectiveAgent !== "") argv.push("--agent", effectiveAgent);
  for (const arg of extraArgs) {
    if (typeof arg === "string" && arg.trim() !== "") argv.push(arg);
  }
  if (typeof prompt === "string" && prompt.trim() !== "") {
    argv.push("--prompt", prompt.trim());
  }
  return argv;
}

function usesExplicitPromptFlag(cmd) {
  const base = basename(String(cmd ?? "opencode")).toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, "");
  return base === "opencode";
}

export function flattenHerdrLs(lsData) {
  const spaces = Array.isArray(lsData?.spaces) ? lsData.spaces : [];
  const rows = [];
  for (const space of spaces) {
    const tabs = Array.isArray(space.tabs) ? space.tabs : [];
    for (const tab of tabs) {
      const terminals = Array.isArray(tab.terminals) ? tab.terminals : [];
      for (const term of terminals) {
        rows.push({
          spaceId: space.id,
          spaceName: space.name ?? "",
          spaceFolder: space.folder ?? "",
          tabId: tab.id,
          tabName: tab.name ?? "",
          settled: Boolean(tab.settled),
          active: Boolean(space.active && tab.active),
          terminal: term.terminal,
          pane: term.pane,
          app: term.app ?? null,
          status: term.status ?? null,
          name: term.name ?? null,
        });
      }
    }
  }
  return rows;
}

export function findMatchingSpace(lsData, spaceName) {
  const spaces = Array.isArray(lsData?.spaces) ? lsData.spaces : [];
  const needle = String(spaceName ?? "").trim().toLowerCase();
  if (needle === "") return null;
  return spaces.find((space) => String(space.name ?? "").trim().toLowerCase() === needle) ?? null;
}

export function findTabByName(lsData, { spaceName, tabName }) {
  const rows = flattenHerdrLs(lsData);
  const tabNeedle = String(tabName ?? "").trim().toLowerCase();
  const spaceNeedle = String(spaceName ?? "").trim().toLowerCase();
  if (tabNeedle === "") return null;
  const exactInSpace = rows.find(
    (row) =>
      row.tabName.trim().toLowerCase() === tabNeedle &&
      (spaceNeedle === "" || row.spaceName.trim().toLowerCase() === spaceNeedle),
  );
  if (exactInSpace) return exactInSpace;
  return rows.find((row) => row.tabName.trim().toLowerCase() === tabNeedle) ?? null;
}

export function findNewTabDiff(beforeLs, afterLs, expectedTabName) {
  const beforeTerminals = new Set(flattenHerdrLs(beforeLs).map((row) => row.terminal));
  const afterRows = flattenHerdrLs(afterLs);
  const added = afterRows.filter((row) => !beforeTerminals.has(row.terminal));
  if (added.length === 1) return added[0];
  if (added.length > 1 && expectedTabName) {
    const matched = added.find((row) => row.tabName === expectedTabName);
    if (matched) return matched;
    return added[added.length - 1];
  }
  if (expectedTabName) {
    const byName = afterRows.filter((row) => row.tabName === expectedTabName);
    if (byName.length > 0) return byName[byName.length - 1];
  }
  return null;
}

export function collectGitSnapshot(cwd) {
  if (!cwd || !existsSync(join(cwd, ".git"))) {
    return { isGitRepo: false, statusShort: [], diffStat: "", changedFiles: [] };
  }
  const statusRes = runBin("git", ["-c", "core.quotepath=false", "status", "--short"], { cwd });
  const statRes = runBin("git", ["-c", "core.quotepath=false", "diff", "--stat"], { cwd });
  const namesRes = runBin("git", ["-c", "core.quotepath=false", "diff", "--name-only"], { cwd });
  const untrackedRes = runBin(
    "git",
    ["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"],
    { cwd },
  );
  const changedSet = new Set([
    ...namesRes.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    ...untrackedRes.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
  ]);
  return {
    isGitRepo: true,
    statusShort: statusRes.stdout.split(/\r?\n/).filter((line) => line.trim() !== ""),
    diffStat: statRes.stdout.trim(),
    changedFiles: [...changedSet].sort(),
  };
}

export function appendRunLog(record) {
  const dir = join(homedir(), ".gemini", "antigravity", "plugin_data", "a8-agent-mind");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "herdr_runs.jsonl");
  appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...record })}\n`, "utf8");
}

export function resolveTaskFilePath(cwd, taskFileArg) {
  if (typeof taskFileArg !== "string" || taskFileArg.trim() === "") {
    throw new Error("必须指定任务书/Prompt 文件路径");
  }
  const absPath = isAbsolute(taskFileArg) ? resolve(taskFileArg) : resolve(cwd, taskFileArg);
  if (!existsSync(absPath)) {
    throw new Error(`任务书文件不存在: ${absPath}`);
  }
  const content = readFileSync(absPath, "utf8").trim();
  if (content === "") {
    throw new Error(`任务书文件为空: ${absPath}`);
  }
  const relPath = relative(cwd, absPath);
  const pointer = relPath && !relPath.startsWith("..") && !isAbsolute(relPath) ? relPath : absPath;
  return { absPath, pointer: pointer.replace(/\\/g, "/") };
}

export function raiseHerdrWindow(appBin) {
  const child = spawn(appBin, [], {
    detached: true,
    stdio: "ignore",
    windowsHide: false,
  });
  child.unref();
}

export async function ensureHerdrAppRunning(appBin, { autoLaunch = false, waitTimeoutMs = 15_000 } = {}) {
  const statusRes = runBin(appBin, ["status"]);
  if (statusRes.status === 0) {
    return { launched: false };
  }
  if (!autoLaunch) {
    const detail = (statusRes.stderr || statusRes.stdout).trim();
    throw new Error(`herdr-app GUI 窗口未运行。原始信息: ${detail}`);
  }
  raiseHerdrWindow(appBin);
  const deadline = Date.now() + waitTimeoutMs;
  while (Date.now() < deadline) {
    await sleepMs(400);
    const probe = runBin(appBin, ["status"]);
    if (probe.status === 0) {
      return { launched: true };
    }
  }
  throw new Error(
    `已自动拉起 ${appBin}，但 ${waitTimeoutMs}ms 内未能连接 GUI 窗口，请检查桌面是否正常打开。`,
  );
}

export function listHerdrTabs({ appBin: overrideAppBin } = {}) {
  const appBin = resolveBin("herdr-app", overrideAppBin);
  const probe = runBin(appBin, ["status"]);
  if (probe.status !== 0) {
    return {
      ok: true,
      guiRunning: false,
      spacesCount: 0,
      tabs: [],
      raw: null,
      hint: "herdr-app GUI 当前未运行；执行 start 时会自动拉起窗口。",
    };
  }
  const lsData = runJsonBin(appBin, ["ls"], "herdr-app ls");
  return {
    ok: true,
    guiRunning: true,
    spacesCount: Array.isArray(lsData?.spaces) ? lsData.spaces.length : 0,
    tabs: flattenHerdrLs(lsData),
    raw: lsData,
  };
}

/**
 * Actively selects the target Space, Tab, and Pane inside `herdr-app` GUI,
 * raises the window to the foreground, and verifies via `herdr-app status`
 * that the target tab is genuinely active (retrying up to 3 times if GPUI
 * layout is still settling right after `tab.new`).
 */
export async function activateHerdrTab(
  appBin,
  { spaceId = "", tabId = "", paneId = "", terminal = "", settled = false, raiseWindow = true, maxAttempts = 3 } = {},
) {
  let targetSpaceId = spaceId;
  let targetTabId = tabId;
  let targetPaneId = paneId;
  let targetSettled = settled;

  if ((!targetSpaceId || !targetTabId || !targetPaneId) && terminal) {
    const lsData = runJsonBin(appBin, ["ls"], "herdr-app ls (activate lookup)");
    const match = flattenHerdrLs(lsData).find((row) => row.terminal === terminal);
    if (match) {
      targetSpaceId = targetSpaceId || match.spaceId;
      targetTabId = targetTabId || match.tabId;
      targetPaneId = targetPaneId || match.pane;
      targetSettled = targetSettled || match.settled;
    }
  }

  let lastStatus = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (targetTabId && targetSettled) {
      runBin(appBin, ["do", "tab.unsettle", JSON.stringify({ id: targetTabId })]);
    }
    if (targetSpaceId) {
      const spRes = runBin(appBin, ["do", "space.select", JSON.stringify({ id: targetSpaceId })]);
      if (spRes.status !== 0 && attempt === maxAttempts) {
        throw new Error(`herdr-app do space.select 失败: ${(spRes.stderr || spRes.stdout).trim()}`);
      }
    }
    if (targetTabId) {
      const tbRes = runBin(appBin, ["do", "tab.select", JSON.stringify({ id: targetTabId })]);
      if (tbRes.status !== 0 && attempt === maxAttempts) {
        throw new Error(`herdr-app do tab.select 失败: ${(tbRes.stderr || tbRes.stdout).trim()}`);
      }
    }
    if (terminal || targetPaneId) {
      const focusArg = targetPaneId ? { pane: targetPaneId } : { terminal };
      const pnRes = runBin(appBin, ["do", "pane.focus", JSON.stringify(focusArg)]);
      if (pnRes.status !== 0 && terminal) {
        runBin(appBin, ["do", "agent.focus", JSON.stringify({ terminal })]);
      }
    }
    if (raiseWindow && attempt === 1) {
      raiseHerdrWindow(appBin);
    }

    lastStatus = runJsonBin(appBin, ["status"], "herdr-app status (verify active)");
    const spaceOk = !targetSpaceId || lastStatus?.space === targetSpaceId;
    const tabOk = !targetTabId || lastStatus?.tab === targetTabId;
    const paneOk = !targetPaneId || lastStatus?.focused_pane === targetPaneId;
    if (spaceOk && tabOk && paneOk) {
      return {
        activated: true,
        attempts: attempt,
        activeSpace: lastStatus?.space ?? null,
        activeTab: lastStatus?.tab ?? null,
        focusedPane: lastStatus?.focused_pane ?? null,
      };
    }
    await sleepMs(200);
  }

  return {
    activated: false,
    attempts: maxAttempts,
    activeSpace: lastStatus?.space ?? null,
    activeTab: lastStatus?.tab ?? null,
    focusedPane: lastStatus?.focused_pane ?? null,
  };
}

export async function startHerdrSession({
  cwd,
  tabName,
  spaceName,
  taskPrompt,
  doneFile = "",
  cmd,
  model,
  agent,
  extraArgs = [],
  focus = true,
  appBin: overrideAppBin,
  logMeta = {},
}) {
  const resolvedCwd = resolve(cwd);
  if (!existsSync(resolvedCwd)) {
    throw new Error(`工作目录不存在: ${resolvedCwd}`);
  }
  const cleanTabName = String(tabName ?? "").trim();
  if (cleanTabName === "") {
    throw new Error("必须指定 tabName 作为 Herdr GUI 标签页名称");
  }
  const cleanSpaceName =
    typeof spaceName === "string" && spaceName.trim() !== ""
      ? spaceName.trim()
      : basename(resolvedCwd);

  const appBin = resolveBin("herdr-app", overrideAppBin);
  const { launched } = await ensureHerdrAppRunning(appBin, { autoLaunch: true });

  let doneAbs = "";
  let doneRel = "";
  if (typeof doneFile === "string" && doneFile.trim() !== "") {
    doneAbs = isAbsolute(doneFile) ? resolve(doneFile) : resolve(resolvedCwd, doneFile);
    doneRel = relative(resolvedCwd, doneAbs).replace(/\\/g, "/");
    mkdirSync(dirname(doneAbs), { recursive: true });
    if (existsSync(doneAbs)) unlinkSync(doneAbs);
  }

  const beforeLs = runJsonBin(appBin, ["ls"], "herdr-app ls (before)");
  const existingSpace = findMatchingSpace(beforeLs, cleanSpaceName);
  const effectiveCmd =
    typeof cmd === "string" && cmd.trim() !== ""
      ? cmd.trim()
      : process.env.A8_HERDR_CMD?.trim() || "opencode";
  const passPromptInArgv = usesExplicitPromptFlag(effectiveCmd);
  const argv = buildOpencodeArgv({
    cmd: effectiveCmd,
    model,
    agent,
    prompt: passPromptInArgv ? taskPrompt : undefined,
    extraArgs,
  });

  const commandName = existingSpace ? "tab.new" : "space.new";
  const payload = existingSpace
    ? {
        name: cleanTabName,
        space: existingSpace.id,
        folder: resolvedCwd,
        argv,
        ...(passPromptInArgv ? {} : { task: taskPrompt }),
        focus,
      }
    : {
        name: cleanSpaceName,
        tab: cleanTabName,
        folder: resolvedCwd,
        argv,
        ...(passPromptInArgv ? {} : { task: taskPrompt }),
        focus,
      };

  const doRes = runBin(appBin, ["do", commandName, JSON.stringify(payload)]);
  if (doRes.status !== 0) {
    const detail = (doRes.stderr || doRes.stdout).trim();
    throw new Error(`herdr-app do ${commandName} 失败: ${detail}`);
  }

  const afterLs = runJsonBin(appBin, ["ls"], "herdr-app ls (after)");
  const created = findNewTabDiff(beforeLs, afterLs, cleanTabName);
  if (!created) {
    throw new Error(
      `herdr-app do ${commandName} 已执行，但未在 herdr-app ls 中定位到新标签页 (${cleanTabName})`,
    );
  }

  let activation = { activated: false, attempts: 0 };
  if (focus) {
    activation = await activateHerdrTab(appBin, {
      spaceId: created.spaceId,
      tabId: created.tabId,
      paneId: created.pane,
      terminal: created.terminal,
      settled: created.settled,
      raiseWindow: true,
    });
  }

  const result = {
    ok: true,
    guiAutoLaunched: launched,
    activated: activation.activated,
    activationAttempts: activation.attempts,
    action: commandName,
    spaceId: created.spaceId,
    spaceName: created.spaceName,
    tabId: created.tabId,
    tabName: created.tabName,
    paneId: created.pane,
    terminal: created.terminal,
    cwd: resolvedCwd,
    doneFile: doneRel || null,
    doneAbs: doneAbs || null,
    argv,
    focus,
  };

  appendRunLog({
    event: "start",
    repo: basename(resolvedCwd),
    cwd: resolvedCwd,
    spaceName: created.spaceName,
    tabName: created.tabName,
    terminal: created.terminal,
    doneFile: doneRel || null,
    argv,
    guiAutoLaunched: launched,
    activated: activation.activated,
    ...logMeta,
  });

  return result;
}

export async function waitHerdrSession({
  terminal,
  cwd = "",
  doneFile = "",
  timeoutSec = 300,
  lines = 60,
  hcBin: overrideHcBin,
  includeGit = true,
  logMeta = {},
}) {
  const cleanTerminal = String(terminal ?? "").trim();
  if (cleanTerminal === "") {
    throw new Error("必须指定 terminal (<tX>)");
  }
  const resolvedCwd = cwd ? resolve(cwd) : "";
  const hcBin = resolveBin("hc", overrideHcBin);
  const doneAbs =
    typeof doneFile === "string" && doneFile.trim() !== ""
      ? isAbsolute(doneFile)
        ? resolve(doneFile)
        : resolve(resolvedCwd || process.cwd(), doneFile)
      : "";

  const deadline = Date.now() + Math.max(5, Number(timeoutSec) || 300) * 1000;
  const initialState = runJsonBin(hcBin, ["get", "--json", cleanTerminal], `hc get ${cleanTerminal}`);

  if (initialState?.first_message && initialState.first_message.sent === false) {
    const screen = runBin(hcBin, ["read", "--lines", String(lines), cleanTerminal]);
    return {
      ok: false,
      reason: "first_message_not_sent",
      terminal: cleanTerminal,
      firstMessage: initialState.first_message,
      status: initialState?.status ?? null,
      exitCode: initialState?.exit_code ?? null,
      doneContent: null,
      git: null,
      screenTail: stripAnsi(screen.stdout).trim(),
      hint: "代理启动未就绪或遇到信任弹窗，请在 Herdr GUI 窗口确认后重发任务。",
    };
  }

  const initialTurn = typeof initialState?.turn === "number" ? initialState.turn : null;
  let outcome = null;

  if (doneAbs && existsSync(doneAbs)) {
    outcome = { reason: "done_file", state: initialState };
  } else {
    let watcher = null;
    let wakeup = null;
    const doneDir = doneAbs ? dirname(doneAbs) : "";
    const doneBase = doneAbs ? basename(doneAbs).toLowerCase() : "";
    if (doneDir && existsSync(doneDir)) {
      watcher = watch(doneDir, (_eventType, filename) => {
        if (filename && String(filename).toLowerCase() === doneBase && existsSync(doneAbs)) {
          if (wakeup) wakeup();
        }
      });
    }

    try {
      while (Date.now() < deadline) {
        if (doneAbs && existsSync(doneAbs)) {
          const state = runJsonBin(hcBin, ["get", "--json", cleanTerminal], `hc get ${cleanTerminal}`);
          outcome = { reason: "done_file", state };
          break;
        }
        const state = runJsonBin(hcBin, ["get", "--json", cleanTerminal], `hc get ${cleanTerminal}`);
        if (state?.state === "finished") {
          outcome = { reason: "exited", state };
          break;
        }
        const status = state?.status ?? null;
        const advancedTurn =
          typeof state?.turn === "number" && initialTurn !== null && state.turn > initialTurn;
        if (
          status === "done" ||
          status === "blocked" ||
          status === "error" ||
          (status === "idle" && advancedTurn)
        ) {
          outcome = { reason: `agent_${status}`, state };
          break;
        }

        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        await new Promise((resolvePromise) => {
          const timer = setTimeout(() => {
            wakeup = null;
            resolvePromise();
          }, Math.min(2000, remaining));
          wakeup = () => {
            clearTimeout(timer);
            wakeup = null;
            resolvePromise();
          };
        });
      }
      if (!outcome) {
        const finalState = runJsonBin(
          hcBin,
          ["get", "--json", cleanTerminal],
          `hc get ${cleanTerminal} (timeout)`,
        );
        outcome = { reason: "timeout", state: finalState };
      }
    } finally {
      if (watcher) watcher.close();
    }
  }

  const readRes = runBin(hcBin, ["read", "--lines", String(lines), cleanTerminal]);
  const screenTail = stripAnsi(readRes.stdout).trim();
  const doneContent = doneAbs && existsSync(doneAbs) ? readFileSync(doneAbs, "utf8").trim() : null;
  const git = includeGit && resolvedCwd ? collectGitSnapshot(resolvedCwd) : null;

  appendRunLog({
    event: "wait",
    repo: resolvedCwd ? basename(resolvedCwd) : "",
    terminal: cleanTerminal,
    waitReason: outcome.reason,
    status: outcome.state?.status ?? null,
    changedFilesCount: git ? git.changedFiles.length : null,
    ...logMeta,
  });

  return {
    ok:
      outcome.reason !== "timeout" &&
      outcome.reason !== "agent_blocked" &&
      outcome.reason !== "agent_error",
    terminal: cleanTerminal,
    reason: outcome.reason,
    status: outcome.state?.status ?? null,
    exitCode: outcome.state?.exit_code ?? null,
    doneContent,
    git,
    screenTail,
  };
}

export async function sendHerdrMessage({
  terminal,
  message,
  cwd = "",
  doneFile = "",
  focus = true,
  appBin: overrideAppBin,
  hcBin: overrideHcBin,
  logMeta = {},
}) {
  const cleanTerminal = String(terminal ?? "").trim();
  if (cleanTerminal === "") {
    throw new Error("必须指定 terminal (<tX>)");
  }
  const cleanMsg = String(message ?? "").trim();
  if (cleanMsg === "") {
    throw new Error("发送消息不能为空");
  }

  const resolvedCwd = cwd ? resolve(cwd) : process.cwd();
  let doneRel = "";
  if (typeof doneFile === "string" && doneFile.trim() !== "") {
    const doneAbs = isAbsolute(doneFile) ? resolve(doneFile) : resolve(resolvedCwd, doneFile);
    doneRel = relative(resolvedCwd, doneAbs).replace(/\\/g, "/");
    mkdirSync(dirname(doneAbs), { recursive: true });
    if (existsSync(doneAbs)) unlinkSync(doneAbs);
  }

  let activation = { activated: false, attempts: 0 };
  if (focus) {
    const appBin = resolveBin("herdr-app", overrideAppBin);
    const probe = runBin(appBin, ["status"]);
    if (probe.status === 0) {
      activation = await activateHerdrTab(appBin, {
        terminal: cleanTerminal,
        raiseWindow: true,
      });
    }
  }

  const hcBin = resolveBin("hc", overrideHcBin);
  const sendRes = runBin(hcBin, ["send", cleanTerminal, cleanMsg]);
  if (sendRes.status !== 0) {
    throw new Error(`hc send ${cleanTerminal} 失败: ${(sendRes.stderr || sendRes.stdout).trim()}`);
  }

  appendRunLog({
    event: "send",
    terminal: cleanTerminal,
    doneFile: doneRel || null,
    activated: activation.activated,
    messagePreview: cleanMsg.slice(0, 120),
    ...logMeta,
  });

  return {
    ok: true,
    terminal: cleanTerminal,
    activated: activation.activated,
    doneFile: doneRel || null,
    sentText: cleanMsg,
  };
}

export function readHerdrScreen({ terminal, lines = 80, hcBin: overrideHcBin }) {
  const cleanTerminal = String(terminal ?? "").trim();
  if (cleanTerminal === "") {
    throw new Error("必须指定 terminal (<tX>)");
  }
  const hcBin = resolveBin("hc", overrideHcBin);
  const state = runJsonBin(hcBin, ["get", "--json", cleanTerminal], `hc get ${cleanTerminal}`);
  const readRes = runBin(hcBin, ["read", "--lines", String(lines), cleanTerminal]);
  if (readRes.status !== 0) {
    throw new Error(`hc read ${cleanTerminal} 失败: ${(readRes.stderr || readRes.stdout).trim()}`);
  }
  return {
    ok: true,
    terminal: cleanTerminal,
    status: state?.status ?? null,
    screenTail: stripAnsi(readRes.stdout).trim(),
  };
}

export async function closeHerdrSession({ tabId = "", terminal = "", appBin: overrideAppBin }) {
  const appBin = resolveBin("herdr-app", overrideAppBin);
  await ensureHerdrAppRunning(appBin, { autoLaunch: false });
  let targetTabId = String(tabId ?? "").trim();
  const cleanTerminal = String(terminal ?? "").trim();
  if (targetTabId === "" && cleanTerminal === "") {
    throw new Error("close 必须提供 tabId 或 terminal");
  }
  if (targetTabId === "" && cleanTerminal !== "") {
    const lsData = runJsonBin(appBin, ["ls"], "herdr-app ls");
    const match = flattenHerdrLs(lsData).find((row) => row.terminal === cleanTerminal);
    if (match) targetTabId = match.tabId;
  }
  if (targetTabId !== "") {
    const res = runBin(appBin, ["do", "tab.close", JSON.stringify({ id: targetTabId, confirmed: true })]);
    if (res.status !== 0) {
      throw new Error(`herdr-app do tab.close 失败: ${(res.stderr || res.stdout).trim()}`);
    }
    return { ok: true, closedTabId: targetTabId, terminal: cleanTerminal || null };
  }
  const res = runBin(appBin, ["do", "terminal.kill", JSON.stringify({ terminal: cleanTerminal })]);
  if (res.status !== 0) {
    throw new Error(`herdr-app do terminal.kill 失败: ${(res.stderr || res.stdout).trim()}`);
  }
  return { ok: true, killedTerminal: cleanTerminal };
}
