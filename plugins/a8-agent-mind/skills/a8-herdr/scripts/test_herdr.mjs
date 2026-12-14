#!/usr/bin/env node
/**
 * Unit tests for shared `scripts/herdr_runner.mjs` and thin wrapper `skills/a8-herdr/scripts/herdr.mjs`.
 */

import assert from "node:assert/strict";
import {
  buildOpencodeArgv,
  findMatchingSpace,
  findNewTabDiff,
  findTabByName,
  flattenHerdrLs,
  sanitizeSlug,
  stripAnsi,
} from "../../../scripts/herdr_runner.mjs";
import { buildTaskPointerMessage, doneFileRelPath, parseArgs } from "./herdr.mjs";

function run() {
  const parsed = parseArgs([
    "start",
    "--cwd",
    "E:/ncode",
    "--name=fix-links",
    "--no-focus",
    "--model",
    "deepseek/deepseek-reasoner",
  ]);
  assert.equal(parsed.command, "start");
  assert.equal(parsed.flags.cwd, "E:/ncode");
  assert.equal(parsed.flags.name, "fix-links");
  assert.equal(parsed.flags["no-focus"], true);
  assert.equal(parsed.flags.model, "deepseek/deepseek-reasoner");

  assert.equal(stripAnsi("\x1b[32mOK\x1b[0m\r\nline2"), "OK\nline2");
  assert.equal(sanitizeSlug("ontology audit/fix!"), "ontology-audit-fix");
  assert.equal(doneFileRelPath("ontology-audit-fix", 1), "logs/herdr-ontology-audit-fix.r1.done");
  assert.equal(doneFileRelPath("ontology-audit-fix", 2), "logs/herdr-ontology-audit-fix.r2.done");

  assert.deepEqual(buildOpencodeArgv({ cmd: "opencode", model: "", agent: "" }), ["opencode"]);
  assert.deepEqual(
    buildOpencodeArgv({
      cmd: "opencode",
      model: "deepseek/deepseek-chat",
      agent: "ncode-ontology",
      prompt: "read task",
    }),
    ["opencode", "--model", "deepseek/deepseek-chat", "--agent", "ncode-ontology", "--prompt", "read task"],
  );

  const r1 = buildTaskPointerMessage("logs\\herdr-fix.task.md", 1, "logs/herdr-fix.r1.done");
  assert.match(r1, /logs\/herdr-fix\.task\.md/);
  assert.match(r1, /Non-Goals/);
  assert.match(r1, /logs\/herdr-fix\.r1\.done/);
  const r2 = buildTaskPointerMessage("logs\\herdr-fix.r2.md", 2, "logs/herdr-fix.r2.done");
  assert.match(r2, /第 2 轮/);
  assert.match(r2, /战线冻结/);

  const before = {
    spaces: [
      {
        id: "sp1",
        name: "ncode",
        folder: "E:\\ncode",
        active: true,
        tabs: [
          {
            id: "tb1",
            name: "review-ncode",
            active: false,
            settled: true,
            terminals: [{ terminal: "t1", pane: "p1", app: null }],
          },
        ],
      },
    ],
  };
  const after = {
    spaces: [
      {
        ...before.spaces[0],
        tabs: [
          ...before.spaces[0].tabs,
          {
            id: "tb2",
            name: "p0-bundle",
            active: true,
            settled: false,
            terminals: [{ terminal: "t2", pane: "p2", app: null }],
          },
        ],
      },
    ],
  };
  assert.equal(flattenHerdrLs(before).length, 1);
  assert.equal(flattenHerdrLs(before)[0].settled, true);
  assert.equal(findMatchingSpace(before, "NCODE")?.id, "sp1");
  assert.equal(findTabByName(before, { spaceName: "ncode", tabName: "review-ncode" })?.terminal, "t1");
  const diff = findNewTabDiff(before, after, "p0-bundle");
  assert.equal(diff?.terminal, "t2");
  assert.equal(diff?.tabId, "tb2");

  console.log("[PASS] test_herdr.mjs (shared herdr_runner + herdr CLI assertions passed)");
}

run();
