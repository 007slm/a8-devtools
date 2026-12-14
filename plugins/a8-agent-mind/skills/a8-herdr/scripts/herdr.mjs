#!/usr/bin/env node
/**
 * Thin CLI entrypoint for `/a8-herdr` delegating all Herdr GUI + OpenCode
 * operations to the shared plugin library `../../../scripts/herdr_runner.mjs`.
 */

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  activateHerdrTab,
  closeHerdrSession,
  ensureHerdrAppRunning,
  listHerdrTabs,
  readHerdrScreen,
  resolveBin,
  resolveTaskFilePath,
  sanitizeSlug,
  sendHerdrMessage,
  startHerdrSession,
  waitHerdrSession,
} from "../../../scripts/herdr_runner.mjs";

export function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }
    const eqIndex = token.indexOf("=");
    if (eqIndex > 2) {
      flags[token.slice(2, eqIndex)] = token.slice(eqIndex + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return { command: positionals[0] ?? "", positionals: positionals.slice(1), flags };
}

export function doneFileRelPath(tabName, round = 1) {
  return `logs/herdr-${sanitizeSlug(tabName)}.r${round}.done`;
}

export function buildTaskPointerMessage(taskRelPath, round = 1, doneRelPath = "") {
  const normalized = taskRelPath.replace(/\\/g, "/");
  const doneClause = doneRelPath
    ? `全部完成且验收门禁通过后，最后一步将简短完成摘要写入 ${doneRelPath.replace(/\\/g, "/")} 作为完成信号。`
    : "";
  if (round <= 1) {
    return (
      `请完整阅读并严格按 ${normalized} 中的架构契约、改动范围、Non-Goals 与验收命令执行任务。` +
      `禁止越界修改 Non-Goals 区域；完成后运行指定编译与单测门禁，在回复末尾给出改动文件清单与实测结果。${doneClause}`
    );
  }
  return (
    `请阅读 ${normalized} 中的第 ${round} 轮架构审查纠偏清单（战线冻结）。` +
    `仅修复其中列出的缺陷与架构偏差，严禁改动无关区域；修完后重跑指定门禁并汇报改动文件与实测结果。${doneClause}`
  );
}

async function cmdStart(flags) {
  const cwd = typeof flags.cwd === "string" ? resolve(flags.cwd) : "";
  const tabName = typeof flags.name === "string" ? flags.name.trim() : "";
  if (!cwd) throw new Error("必须指定 --cwd <dir>");
  if (!tabName) throw new Error("必须指定 --name <tabName>");

  const { absPath, pointer } = resolveTaskFilePath(cwd, flags["task-file"]);
  const doneRel = doneFileRelPath(tabName, 1);
  const focus = !(flags["no-focus"] === true || flags.focus === "false");
  const result = await startHerdrSession({
    cwd,
    tabName,
    spaceName: typeof flags.space === "string" ? flags.space : "",
    taskPrompt: buildTaskPointerMessage(pointer, 1, doneRel),
    doneFile: doneRel,
    cmd: typeof flags.cmd === "string" ? flags.cmd : undefined,
    model: typeof flags.model === "string" ? flags.model : undefined,
    agent: typeof flags.agent === "string" ? flags.agent : undefined,
    focus,
    appBin: flags["herdr-app-bin"],
    logMeta: { source: "a8-herdr", taskFile: pointer },
  });
  return { ...result, taskFile: absPath };
}

async function cmdWait(flags) {
  const terminal = typeof flags.terminal === "string" ? flags.terminal.trim() : "";
  const cwd = typeof flags.cwd === "string" && flags.cwd.trim() !== "" ? resolve(flags.cwd) : "";
  let doneFile = typeof flags["done-file"] === "string" ? flags["done-file"].trim() : "";
  if (!doneFile && typeof flags.name === "string" && flags.name.trim() !== "") {
    const round = Number.isFinite(Number(flags.round)) ? Number(flags.round) : 1;
    doneFile = doneFileRelPath(flags.name, round);
  }
  const result = await waitHerdrSession({
    terminal,
    cwd,
    doneFile,
    timeoutSec: Number.isFinite(Number(flags.timeout)) ? Number(flags.timeout) : 300,
    lines: Number.isFinite(Number(flags.lines)) ? Math.max(10, Number(flags.lines)) : 60,
    hcBin: flags["hc-bin"],
    includeGit: true,
    logMeta: { source: "a8-herdr" },
  });
  return { ...result, doneSummary: result.doneContent };
}

async function cmdSend(flags) {
  const terminal = typeof flags.terminal === "string" ? flags.terminal.trim() : "";
  const round = Number.isFinite(Number(flags.round)) ? Number(flags.round) : 2;
  const cwd = typeof flags.cwd === "string" && flags.cwd.trim() !== "" ? resolve(flags.cwd) : process.cwd();
  const focus = !(flags["no-focus"] === true || flags.focus === "false");
  const doneRel =
    typeof flags.name === "string" && flags.name.trim() !== "" ? doneFileRelPath(flags.name, round) : "";

  let message = "";
  if (typeof flags["task-file"] === "string" && flags["task-file"].trim() !== "") {
    const { pointer } = resolveTaskFilePath(cwd, flags["task-file"]);
    message = buildTaskPointerMessage(pointer, round, doneRel);
  } else if (typeof flags.message === "string" && flags.message.trim() !== "") {
    message = flags.message.trim();
  } else {
    throw new Error("send 必须提供 --task-file <path> 或 --message <text>");
  }

  return sendHerdrMessage({
    terminal,
    message,
    cwd,
    doneFile: doneRel,
    focus,
    appBin: flags["herdr-app-bin"],
    hcBin: flags["hc-bin"],
    logMeta: { source: "a8-herdr", round },
  });
}

async function cmdFocus(flags) {
  const terminal = typeof flags.terminal === "string" ? flags.terminal.trim() : "";
  const tabId = typeof flags.tab === "string" ? flags.tab.trim() : "";
  if (!terminal && !tabId) throw new Error("focus 必须指定 --terminal <tX> 或 --tab <tabId>");
  const appBin = resolveBin("herdr-app", flags["herdr-app-bin"]);
  await ensureHerdrAppRunning(appBin, { autoLaunch: true });
  const activation = await activateHerdrTab(appBin, { tabId, terminal, raiseWindow: true });
  return { ok: activation.activated, terminal: terminal || null, tabId: tabId || null, ...activation };
}

function usageText() {
  return [
    "Usage: node herdr.mjs <command> [options]",
    "",
    "Commands (backed by shared scripts/herdr_runner.mjs; actively focuses Herdr GUI tab):",
    "  ls                                         List open Herdr GUI spaces, tabs, and terminal IDs",
    "  start --cwd <dir> --name <tab> --task-file <path> [--space <name>] [--model <p/m>] [--agent <name>] [--no-focus]",
    "  wait  --terminal <tX> --cwd <dir> [--done-file <path> | --name <tab> --round 1] [--timeout 300] [--lines 60]",
    "  read  --terminal <tX> [--lines 80]",
    "  send  --terminal <tX> (--task-file <path> [--cwd <dir>] [--name <tab>] [--round 2] | --message <text>) [--no-focus]",
    "  focus (--terminal <tX> | --tab <tabId>)",
    "  close (--tab <tabId> | --terminal <tX>)",
  ].join("\n");
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === "" || command === "--help" || command === "-h" || flags.help) {
    process.stdout.write(`${usageText()}\n`);
    return;
  }
  let output;
  if (command === "ls") {
    const res = listHerdrTabs({ appBin: flags["herdr-app-bin"] });
    output = { ok: res.ok, guiRunning: res.guiRunning, spacesCount: res.spacesCount, tabs: res.tabs };
  } else if (command === "start") {
    output = await cmdStart(flags);
  } else if (command === "wait") {
    output = await cmdWait(flags);
  } else if (command === "read") {
    output = readHerdrScreen({
      terminal: flags.terminal,
      lines: Number.isFinite(Number(flags.lines)) ? Math.max(10, Number(flags.lines)) : 80,
      hcBin: flags["hc-bin"],
    });
  } else if (command === "send") {
    output = await cmdSend(flags);
  } else if (command === "focus") {
    output = await cmdFocus(flags);
  } else if (command === "close") {
    output = await closeHerdrSession({
      tabId: flags.tab,
      terminal: flags.terminal,
      appBin: flags["herdr-app-bin"],
    });
  } else {
    throw new Error(`未知子命令: ${command}\n\n${usageText()}`);
  }
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${JSON.stringify({ ok: false, error: message })}\n`);
    process.exit(1);
  });
}
