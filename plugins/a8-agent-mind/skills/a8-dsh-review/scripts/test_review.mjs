#!/usr/bin/env node
/**
 * Unit tests for `skills/a8-dsh-review/scripts/review.mjs`.
 */

import assert from "node:assert/strict";
import {
  buildTriageDisciplinePrompt,
  cleanReviewOutput,
  extractReviewSummary,
  parseReviewArgs,
  resolveReviewVerdict,
  sanitizeYamlScalar,
} from "./review.mjs";

function run() {
  const args = parseReviewArgs([
    "--workspace",
    "E:/ncode",
    "--repo=ncode",
    "--round",
    "2",
    "--terminal",
    "t1x",
    "--keep-temp",
  ]);
  assert.equal(args.workspace, "E:/ncode");
  assert.equal(args.repo, "ncode");
  assert.equal(args.round, "2");
  assert.equal(args.terminal, "t1x");
  assert.equal(args["keep-temp"], true);

  assert.equal(
    resolveReviewVerdict("核查完毕，无真实 Bug。\n\n【终审通过 (PASSED) / 准予 Commit & Push】"),
    "PASSED",
  );
  assert.equal(
    resolveReviewVerdict("发现 1 处状态机死锁 (F=5, S=8, F×S=40)。\n\n【不通过 (VIOLATED)】"),
    "VIOLATED",
  );
  assert.equal(
    resolveReviewVerdict("存在架构权衡分歧。\n\n【需人工拍板 (REQUIRES_APPROVAL)】"),
    "REQUIRES_APPROVAL",
  );
  assert.equal(resolveReviewVerdict("", { ok: false }), "ERROR");

  const cleaned = cleanReviewOutput("\x1b[33mdsh: reasoning: thinking...\n# 终审报告\n正文结论\x1b[0m");
  assert.equal(cleaned, "# 终审报告\n正文结论");

  assert.equal(extractReviewSummary("# 标题\n\n未发现真实 Bug，架构闭环完整。", "PASSED"), "未发现真实 Bug，架构闭环完整。");
  assert.equal(sanitizeYamlScalar(' "hello\n  world" '), "hello world");

  const d1 = buildTriageDisciplinePrompt(1, "logs/dsh_review_ncode_r1.report.md");
  assert.match(d1, /严禁修改任何业务源码/);
  assert.match(d1, /logs\/dsh_review_ncode_r1\.report\.md/);
  const d2 = buildTriageDisciplinePrompt(2, "logs/dsh_review_ncode_r2.report.md");
  assert.match(d2, /第 2 轮复审战线冻结/);

  console.log("[PASS] test_review.mjs (review.mjs parser/verdict/discipline assertions passed)");
}

run();
