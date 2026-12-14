#!/usr/bin/env node
/**
 * A8 Agent Mind — DeepSeek Architecture Review via Shared Herdr GUI Base Library.
 *
 * Reuses `../../../scripts/herdr_runner.mjs` so architecture reviews run inside a
 * visible, actively focused `opencode` tab in `herdr-app` GUI (watchable & steerable),
 * write clean Markdown reports to a deterministic output file, and archive with the
 * exact YAML frontmatter consumed by the A8 DevTools / Agent Mind Dashboard.
 *
 * Zero third-party dependencies. Replaces legacy `review.ps1`.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  findTabByName,
  listHerdrTabs,
  runBin,
  sanitizeSlug,
  sendHerdrMessage,
  startHerdrSession,
  stripAnsi,
  waitHerdrSession,
} from "../../../scripts/herdr_runner.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PLUGIN_ROOT = resolve(__dirname, "..", "..", "..");

export function parseReviewArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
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
  return flags;
}

export function cleanReviewOutput(rawText) {
  const noAnsi = stripAnsi(rawText);
  if (noAnsi.trim() === "") return "";
  const lines = noAnsi.split("\n");
  const out = [];
  let inReasoning = false;
  for (const line of lines) {
    if (/^\s*dsh:\s*reasoning:/.test(line)) {
      inReasoning = true;
      continue;
    }
    if (inReasoning) {
      if (/^(#|【|\*\*|---|-\s|\d+\.\s|\|\s*[^|]+\|)/.test(line)) {
        inReasoning = false;
      } else {
        continue;
      }
    }
    out.push(line);
  }
  return out.join("\n").trim();
}

export function resolveReviewVerdict(bodyText, { ok = true, override = "" } = {}) {
  if (typeof override === "string" && override.trim() !== "") {
    return override.trim().toUpperCase();
  }
  if (!ok || String(bodyText ?? "").trim() === "") {
    return "ERROR";
  }
  const lines = String(bodyText)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const headTail = [...lines.slice(0, 12), ...lines.slice(-8)].join("\n");

  if (
    /【\s*不通过|不通过\s*\((HOLD|VIOLATED)\)|最终判定[：:\s]*不通过|最终结论[：:\s]*【?不通过|\bVIOLATED\b/.test(
      headTail,
    )
  ) {
    return "VIOLATED";
  }
  if (/【\s*需人工拍板|需人工拍板|\bREQUIRES_APPROVAL\b/.test(headTail)) {
    return "REQUIRES_APPROVAL";
  }
  if (/【\s*终审通过\s*\(PASSED\)|准予\s*Commit\s*&\s*Push|\bPASSED\b/.test(headTail)) {
    return "PASSED";
  }
  if (/不通过\s*\((HOLD|VIOLATED)\)|阻断项（P[012]）|唯一需修改项/.test(bodyText)) {
    return "VIOLATED";
  }
  if (/终审通过\s*\(PASSED\)|准予\s*Commit\s*&\s*Push/.test(bodyText)) {
    return "PASSED";
  }
  return "REQUIRES_APPROVAL";
}

export function extractReviewSummary(bodyText, fallbackVerdict) {
  const lines = String(bodyText ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim());
  for (const line of lines) {
    if (!line) continue;
    if (/^#{1,6}\s/.test(line)) continue;
    if (/^[-*`>|]/.test(line)) continue;
    if (/^【?(终审结论|Round\s*\d+|终审通过|不通过|需人工拍板)/.test(line)) {
      const cleaned = line.replace(/[*`【】]/g, "").trim();
      if (cleaned.length > 8) return cleaned.slice(0, 180);
      continue;
    }
    const plain = line.replace(/[*`]/g, "").trim();
    if (plain.length >= 6) return plain.slice(0, 180);
  }
  return `DSH 审查完成（结论: ${fallbackVerdict}）`;
}

export function sanitizeYamlScalar(text) {
  return String(text ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^"|"$/g, "");
}

export function buildTriageDisciplinePrompt(round = 1, reportRelPath = "") {
  const roundFreeze =
    round >= 2
      ? `\n6. **第 ${round} 轮复审战线冻结（Scope Freeze）**：本轮只核验上一轮真实阻断项的修复是否闭环、是否引入新回归；**严禁在未改动区域另开新战线挑刺**。若上一轮阻断项已修复且无新回归，立即输出通过。`
      : "";
  const outputClause = reportRelPath
    ? `\n7. **只读边界与报告落盘**：严禁修改任何业务源码、文档或配置，严禁执行 git commit/push；将最终完整中文审查报告直接写入 \`${reportRelPath}\`（作为唯一允许写入的临时报告文件，末行必须包含标准结论标记）。`
    : "";

  return [
    "## 核心审查纪律与需求锚定红线（由 review.mjs 强制注入）",
    "1. **严格按用户原始需求审查（严禁偏离需求与按个人偏好挑刺）**：仅围绕下文「用户原始需求、验收条件与不做边界（Non-Goals）」审视代码。超出需求范围的“顺便抽象、额外健壮性、命名/注释/风格品味偏好”**一律不得判为阻断项 (`VIOLATED`)**。",
    "2. **两类问题才允许阻断（只修真 Bug 与破损需求）**：",
    "   - ① **真实 Bug / 状态机或并发因果链击穿**（评估发生频率 F 1~10 与严重度 S 1~10，标出 `(F=?, S=?, F×S=?)`，仅 **F × S >= 10** 可阻断）；",
    "   - ② **破损或遗漏的用户需求 / 显式契约违背**。",
    "   凡 **F × S < 10**、主观偏好或命名/文档措辞建议，一律归入「非阻塞参考」，严禁要求改码或阻断。",
    "3. **反凑数挑刺纪律**：**如果没有发现真实 Bug 或破损需求，直接输出通过就是最高质量审查，严禁为了显得严格而硬找毛病。**",
    "4. **先读仓库 `AGENTS.md` 与相关常青文档**：如涉及既有设计权衡，请只读查阅对应 `docs/evergreen/*.md`，严禁将已备案权衡判为 `VIOLATED`。",
    "5. **结论格式**：报告末行严格输出 `【终审通过 (PASSED) / 准予 Commit & Push】`、`【不通过 (VIOLATED)】` 或 `【需人工拍板 (REQUIRES_APPROVAL)】`。" +
      roundFreeze +
      outputClause,
  ].join("\n");
}

function buildPrepackedContext(workspacePath) {
  const parts = [];
  if (existsSync(join(workspacePath, ".git"))) {
    const statusRes = runBin("git", ["-c", "core.quotepath=false", "status", "--short"], {
      cwd: workspacePath,
    });
    const diffRes = runBin("git", ["-c", "core.quotepath=false", "diff", "--stat", "HEAD"], {
      cwd: workspacePath,
    });
    const statusLines = statusRes.stdout.trim();
    const diffStat = diffRes.stdout.trim();
    if (statusLines || diffStat) {
      parts.push("## 预打包变更范围（由 review.mjs 注入，避免重复扫描全仓）");
      if (statusLines) {
        const trimmedStatus = statusLines.split(/\r?\n/).slice(0, 40).join("\n");
        parts.push(`### Git Status (Top 40)\n\`\`\`text\n${trimmedStatus}\n\`\`\``);
      }
      if (diffStat) {
        const trimmedStat = diffStat.split(/\r?\n/).slice(0, 40).join("\n");
        parts.push(`### Git Diff Stat\n\`\`\`text\n${trimmedStat}\n\`\`\``);
      }
    }
  }
  const lintDir = join(workspacePath, "scripts", "lints");
  if (existsSync(lintDir)) {
    const lintScripts = readdirSync(lintDir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort()
      .join(", ");
    if (lintScripts) {
      parts.push(
        `- 项目已配置机械检查目录 \`scripts/lints/\` (${lintScripts})：机械格式/禁用 API 类规则已由项目 Lint 覆盖，审查员请仅聚焦需求闭环、真实 Bug 与跨文件因果链缺陷。`,
      );
    }
  }
  if (parts.length === 0) return "";
  return `${parts.join("\n\n")}\n\n---\n\n`;
}

function formatLocalTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMin);
  const offH = pad(Math.floor(absOffset / 60));
  const offM = pad(absOffset % 60);
  return {
    stampForId: `${yyyy}${mm}${dd}-${hh}${mi}${ss}`,
    isoTimestamp: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}${sign}${offH}:${offM}`,
  };
}

function formatYamlArchive({
  archiveId,
  isoTimestamp,
  repo,
  workspace,
  round,
  verdict,
  title,
  sessionId,
  durationSec,
  summary,
  reportBody,
}) {
  return [
    "---",
    `id: ${archiveId}`,
    `timestamp: ${isoTimestamp}`,
    `repo: ${sanitizeYamlScalar(repo)}`,
    `workspace: ${sanitizeYamlScalar(workspace)}`,
    `round: ${round}`,
    `verdict: ${verdict}`,
    `title: ${sanitizeYamlScalar(title)}`,
    `session_id: ${sanitizeYamlScalar(sessionId)}`,
    `duration_sec: ${durationSec}`,
    `summary: ${sanitizeYamlScalar(summary)}`,
    "---",
    "",
    reportBody,
    "",
  ].join("\n");
}

function buildReviewPointerPrompt(promptRelPath, reportRelPath, round) {
  if (round <= 1) {
    return (
      `请作为资深只读架构审查员，完整阅读 ${promptRelPath} 中的需求、变更范围与审查纪律，按需只读查阅相关源码做因果链终审。` +
      `严禁修改任何业务源码或提交；审查完成后请将完整中文审查报告写入 ${reportRelPath}（末行必须带标准结论标记）。`
    );
  }
  return (
    `请阅读 ${promptRelPath} 中的第 ${round} 轮战线冻结复审指令，仅核验上一轮阻断项修复与回归。` +
    `严禁修改任何业务源码；复审完成后将完整中文审查报告写入 ${reportRelPath}（末行必须带标准结论标记）。`
  );
}

function usageText() {
  return [
    "Usage: node review.mjs [options]",
    "",
    "Runs DeepSeek architecture review inside a visible, actively focused Herdr GUI (opencode) tab",
    "via shared `scripts/herdr_runner.mjs`, and archives YAML-frontmatter report to `reviews/<repo>/`.",
    "",
    "Options:",
    "  --workspace <dir>         Target repository directory (default: cwd)",
    "  --repo <name>             Repository display name (default: workspace basename)",
    "  --round <n>               Review round number (default: 1; >=2 reuses Herdr tab)",
    "  --title <text>            Review title for Dashboard archive",
    "  --prompt-file <path>      User-prepared review prompt file (e.g. logs/dsh_prompt.md)",
    "  --terminal <tX>           Reuse an existing Herdr GUI terminal (auto-detected on round >= 2)",
    "  --new-session             Force open a fresh Herdr GUI review tab",
    "  --space <name>            Herdr GUI space name (default: repo)",
    "  --model <provider/model>  Override opencode model (or env A8_HERDR_MODEL)",
    "  --agent <name>            Override opencode agent (or env A8_HERDR_AGENT)",
    "  --timeout <sec>           Wait timeout in seconds (default: 360)",
    "  --no-focus                Do not force-focus Herdr GUI tab/window",
    "  --no-diff-summary         Skip prepacked git status/diff summary",
    "  --output-file <path>      Optional extra copy path for raw report body",
    "  --keep-temp               Keep temporary prompt/report files in logs/",
    "  --archive-only --input-report <path>  Archive an existing report without launching Herdr",
  ].join("\n");
}

async function runReview(flags) {
  if (flags.help || flags.h) {
    process.stdout.write(`${usageText()}\n`);
    return;
  }

  const resolvedWorkspace = resolve(typeof flags.workspace === "string" ? flags.workspace : process.cwd());
  const repo =
    typeof flags.repo === "string" && flags.repo.trim() !== ""
      ? flags.repo.trim()
      : basename(resolvedWorkspace);
  const round = Number.isFinite(Number(flags.round)) ? Math.max(1, Number(flags.round)) : 1;
  const title =
    typeof flags.title === "string" && flags.title.trim() !== ""
      ? flags.title.trim()
      : `${repo} Round ${round} 终审`;
  const repoSlug = sanitizeSlug(repo.toLowerCase()) || "workspace";
  const focus = !(flags["no-focus"] === true || flags.focus === "false");

  const reviewsDir = join(PLUGIN_ROOT, "reviews");
  const repoReviewsDir = join(reviewsDir, repoSlug);
  mkdirSync(repoReviewsDir, { recursive: true });

  let reportBody = "";
  let runOk = true;
  let durationSec = 0.0;
  let usedTerminal = "";
  let usedTabId = null;
  let activated = false;

  if (flags["archive-only"]) {
    const inputPath =
      typeof flags["input-report"] === "string" ? resolve(resolvedWorkspace, flags["input-report"]) : "";
    if (!inputPath || !existsSync(inputPath)) {
      throw new Error(`--archive-only 模式下必须提供存在的 --input-report: ${inputPath}`);
    }
    reportBody = cleanReviewOutput(readFileSync(inputPath, "utf8"));
    if (Number.isFinite(Number(flags["duration-override"]))) {
      durationSec = Math.round(Number(flags["duration-override"]) * 10) / 10;
    }
    usedTerminal = typeof flags.terminal === "string" ? flags.terminal.trim() : "";
  } else {
    const promptArg = typeof flags["prompt-file"] === "string" ? flags["prompt-file"].trim() : "";
    if (!promptArg) throw new Error("必须指定 --prompt-file <path>");
    const promptInputAbs = isAbsolute(promptArg) ? resolve(promptArg) : resolve(resolvedWorkspace, promptArg);
    if (!existsSync(promptInputAbs)) {
      throw new Error(`Prompt 文件不存在: ${promptInputAbs}`);
    }
    const rawPrompt = readFileSync(promptInputAbs, "utf8").trim();
    if (!rawPrompt) {
      throw new Error(`Prompt 文件为空: ${promptInputAbs}`);
    }

    const logsDir = join(resolvedWorkspace, "logs");
    mkdirSync(logsDir, { recursive: true });
    const assembledPromptRel = `logs/dsh_review_${repoSlug}_r${round}.prompt.md`;
    const assembledPromptAbs = resolve(resolvedWorkspace, assembledPromptRel);
    const reportRel = `logs/dsh_review_${repoSlug}_r${round}.report.md`;
    const reportAbs = resolve(resolvedWorkspace, reportRel);
    if (existsSync(reportAbs)) unlinkSync(reportAbs);

    const discipline = buildTriageDisciplinePrompt(round, reportRel);
    const prepacked = flags["no-diff-summary"] ? "" : buildPrepackedContext(resolvedWorkspace);
    const fullPrompt = `${discipline}\n\n---\n\n${prepacked}${rawPrompt}\n`;
    writeFileSync(assembledPromptAbs, fullPrompt, "utf8");

    const spaceName =
      typeof flags.space === "string" && flags.space.trim() !== "" ? flags.space.trim() : repo;
    const tabName = `review-${repoSlug}`;
    const pointerPrompt = buildReviewPointerPrompt(assembledPromptRel, reportRel, round);

    let reuseTerminal = typeof flags.terminal === "string" ? flags.terminal.trim() : "";
    if (!flags["new-session"] && !reuseTerminal && round >= 2) {
      const ls = listHerdrTabs({ appBin: flags["herdr-app-bin"] });
      if (ls.guiRunning && ls.raw) {
        const existingTab = findTabByName(ls.raw, { spaceName, tabName });
        if (existingTab) {
          reuseTerminal = existingTab.terminal;
          usedTabId = existingTab.tabId;
        }
      }
    }

    const startedAt = Date.now();
    if (reuseTerminal && !flags["new-session"]) {
      const sent = await sendHerdrMessage({
        terminal: reuseTerminal,
        message: pointerPrompt,
        cwd: resolvedWorkspace,
        doneFile: reportRel,
        focus,
        appBin: flags["herdr-app-bin"],
        hcBin: flags["hc-bin"],
        logMeta: { source: "a8-dsh-review", repo, round, title },
      });
      usedTerminal = sent.terminal;
      activated = sent.activated;
    } else {
      const started = await startHerdrSession({
        cwd: resolvedWorkspace,
        tabName,
        spaceName,
        taskPrompt: pointerPrompt,
        doneFile: reportRel,
        cmd: typeof flags.cmd === "string" ? flags.cmd : undefined,
        model: typeof flags.model === "string" ? flags.model : undefined,
        agent: typeof flags.agent === "string" ? flags.agent : undefined,
        focus,
        appBin: flags["herdr-app-bin"],
        logMeta: { source: "a8-dsh-review", repo, round, title },
      });
      usedTerminal = started.terminal;
      usedTabId = started.tabId;
      activated = started.activated;
    }

    const timeoutSec = Number.isFinite(Number(flags.timeout)) ? Number(flags.timeout) : 360;
    const waited = await waitHerdrSession({
      terminal: usedTerminal,
      cwd: resolvedWorkspace,
      doneFile: reportRel,
      timeoutSec,
      lines: 120,
      hcBin: flags["hc-bin"],
      includeGit: false,
      logMeta: { source: "a8-dsh-review", repo, round },
    });
    durationSec = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10;

    if (waited.doneContent) {
      reportBody = cleanReviewOutput(waited.doneContent);
    } else {
      runOk = false;
      const tail = waited.screenTail ? waited.screenTail.slice(-3000) : "(无屏显输出)";
      reportBody = [
        `## Herdr OpenCode 终审未产出报告文件 (reason=${waited.reason})`,
        "",
        `未在预期路径 \`${reportRel}\` 检测到终审报告，以下为 Herdr GUI 标签页 (\`${usedTerminal}\`) 屏显尾部摘要：`,
        "",
        "```text",
        tail,
        "```",
      ].join("\n");
    }

    if (!flags["keep-temp"]) {
      for (const tempFile of [assembledPromptAbs, reportAbs]) {
        if (existsSync(tempFile)) unlinkSync(tempFile);
      }
      if (/[\\/]logs[\\/]dsh_prompt/i.test(promptInputAbs) && existsSync(promptInputAbs)) {
        unlinkSync(promptInputAbs);
      }
    }
  }

  const verdict = resolveReviewVerdict(reportBody, {
    ok: runOk,
    override: typeof flags["verdict-override"] === "string" ? flags["verdict-override"] : "",
  });
  const summary = extractReviewSummary(reportBody, verdict);
  const nowDate =
    typeof flags["timestamp-override"] === "string" && flags["timestamp-override"].trim() !== ""
      ? new Date(flags["timestamp-override"])
      : new Date();
  const { stampForId, isoTimestamp } = formatLocalTimestamp(nowDate);
  const archiveId = `${stampForId}-${repoSlug}-r${round}`;
  const archiveFileName = `${archiveId}.md`;
  const archivePath = join(repoReviewsDir, archiveFileName);
  const archiveRelPath = `reviews/${repoSlug}/${archiveFileName}`;
  const sessionId = usedTerminal ? `herdr:${usedTerminal}` : "";

  const archiveContent = formatYamlArchive({
    archiveId,
    isoTimestamp,
    repo,
    workspace: resolvedWorkspace,
    round,
    verdict,
    title,
    sessionId,
    durationSec,
    summary,
    reportBody,
  });
  writeFileSync(archivePath, archiveContent, "utf8");

  const outputFile = typeof flags["output-file"] === "string" ? flags["output-file"].trim() : "";
  if (outputFile) {
    const outAbs = isAbsolute(outputFile) ? resolve(outputFile) : resolve(resolvedWorkspace, outputFile);
    mkdirSync(dirname(outAbs), { recursive: true });
    writeFileSync(outAbs, `${reportBody}\n`, "utf8");
  }

  const payload = {
    ok: verdict !== "ERROR",
    id: archiveId,
    verdict,
    repo,
    workspace: resolvedWorkspace,
    round,
    title,
    timestamp: isoTimestamp,
    session_id: sessionId,
    terminal: usedTerminal || null,
    tab_id: usedTabId,
    activated,
    duration_sec: durationSec,
    summary,
    archive_path: archivePath,
    archive_rel_path: archiveRelPath,
    output_file: outputFile,
  };
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  if (verdict === "ERROR") {
    process.exit(1);
  }
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === resolve(__filename);
if (isEntrypoint) {
  runReview(parseReviewArgs(process.argv.slice(2))).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${JSON.stringify({ ok: false, error: message })}\n`);
    process.exit(1);
  });
}
