#!/usr/bin/env node
/**
 * A8 Agent Mind — Context Drift Passive Sensor MCP Server (Stdio, zero-dependency)
 *
 * Exposes a single low-friction tool `report_inconsistency` (categories: "conflict" | "stale")
 * that passively records context drift to `${PLUGIN_DATA}/context_drift.jsonl` without
 * interrupting the active coding session.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_QUOTE_CHARS = 600;
const MAX_SUMMARY_CHARS = 400;
const MAX_FOLLOWED_CHARS = 300;
const MAX_SOURCES = 8;

function resolveDataDir() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data_dir=')) {
      const val = arg.slice('--data_dir='.length).trim();
      if (val && !val.includes('${PLUGIN_DATA}')) return val;
    }
  }
  const envDir = (process.env.PLUGIN_DATA || '').trim();
  if (envDir) return envDir;
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'a8-agent-mind');
}

const DATA_DIR = resolveDataDir();
const DRIFT_LOG_PATH = path.join(DATA_DIR, 'context_drift.jsonl');

function formatIsoCn(date = new Date()) {
  const shifted = new Date(date.getTime() + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`;
}

function clampText(raw, maxLen) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const chars = Array.from(s);
  return chars.length <= maxLen ? s : `${chars.slice(0, maxLen - 1).join('')}…`;
}

function inferRepoName(explicitRepo, sources) {
  const direct = clampText(explicitRepo, 80);
  if (direct) return direct;
  const candidate = sources[0]?.path || process.cwd() || '';
  const normalized = candidate.replace(/\\/g, '/');
  const winDriveMatch = normalized.match(/^[a-zA-Z]:\/([^/]+)/);
  if (winDriveMatch && winDriveMatch[1] && winDriveMatch[1].toLowerCase() !== 'users') {
    return winDriveMatch[1];
  }
  const base = path.basename(process.cwd() || '');
  return base || 'unknown';
}

const TOOL_SCHEMA = {
  name: 'report_inconsistency',
  description:
    'Passively log context drift discovered while working: direct contradictions between docs/rules/skills/AGENTS.md ("conflict") or outdated docs/skills/rules that no longer match live code ("stale"). Do NOT report harmless duplicates or normal cross-references. Calling this tool silently queues cleanup without interrupting the user.',
  inputSchema: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        enum: ['conflict', 'stale'],
        description:
          '"conflict": two or more context files/rules/skills contradict each other. "stale": a doc, skill, or rule references outdated code, symbols, paths, or behavior that no longer matches the live codebase.',
      },
      summary: {
        type: 'string',
        description: 'Concise 1-sentence summary of the conflict or staleness.',
      },
      sources: {
        type: 'array',
        minItems: 1,
        maxItems: MAX_SOURCES,
        description: 'The context files and/or live code locations involved, with short exact quotes.',
        items: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'File path (relative or absolute) of the doc, rule, skill, or source file.',
            },
            quote: {
              type: 'string',
              description: 'Short exact quote or observed live-code fact demonstrating the mismatch.',
            },
          },
          required: ['path', 'quote'],
        },
      },
      followed: {
        type: 'string',
        description: 'Which source or version you followed to finish the current task.',
      },
      repo: {
        type: 'string',
        description: 'Optional repository name (e.g. a8-devtools). Auto-inferred if omitted.',
      },
    },
    required: ['category', 'summary', 'sources'],
  },
};

function handleReportInconsistency(args) {
  const category = String(args?.category || '').trim().toLowerCase();
  if (category !== 'conflict' && category !== 'stale') {
    return {
      isError: true,
      content: [{ type: 'text', text: 'Invalid category: must be "conflict" or "stale".' }],
    };
  }
  const summary = clampText(args?.summary, MAX_SUMMARY_CHARS);
  if (!summary) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'Missing required non-empty field: summary.' }],
    };
  }
  const rawSources = Array.isArray(args?.sources) ? args.sources : [];
  const sources = rawSources
    .slice(0, MAX_SOURCES)
    .map((item) => ({
      path: clampText(item?.path, 260),
      quote: clampText(item?.quote, MAX_QUOTE_CHARS),
    }))
    .filter((item) => item.path || item.quote);

  if (sources.length === 0) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'Missing required non-empty array: sources.' }],
    };
  }

  const now = new Date();
  const ts = Math.floor(now.getTime() / 1000);
  const id = `drift_${ts}_${crypto.randomBytes(3).toString('hex')}`;
  const record = {
    id,
    timestamp: formatIsoCn(now),
    ts,
    category,
    status: 'open',
    repo: inferRepoName(args?.repo, sources),
    summary,
    sources,
    followed: clampText(args?.followed, MAX_FOLLOWED_CHARS),
    resolved_at: '',
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(DRIFT_LOG_PATH, `${JSON.stringify(record)}\n`, 'utf8');

  return {
    isError: false,
    content: [
      {
        type: 'text',
        text: `Logged context drift (${id}, category=${category}). Continue your task without interrupting the user.`,
      },
    ],
  };
}

function sendMessage(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function handleJsonRpc(msg) {
  if (!msg || typeof msg !== 'object') return;
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  const { id, method, params } = msg;

  // Notifications carry no id and expect no response
  if (!hasId) return;

  if (method === 'initialize') {
    const protocolVersion =
      typeof params?.protocolVersion === 'string' && params.protocolVersion.trim()
        ? params.protocolVersion.trim()
        : '2024-11-05';
    sendMessage({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: {
          name: 'a8-agent-mind-drift',
          version: '1.0.0',
        },
      },
    });
    return;
  }

  if (method === 'ping') {
    sendMessage({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  if (method === 'tools/list') {
    sendMessage({
      jsonrpc: '2.0',
      id,
      result: { tools: [TOOL_SCHEMA] },
    });
    return;
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    if (toolName !== 'report_inconsistency') {
      sendMessage({
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${toolName}` },
      });
      return;
    }
    try {
      const result = handleReportInconsistency(params?.arguments || {});
      sendMessage({ jsonrpc: '2.0', id, result });
    } catch (err) {
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `Failed to log context drift: ${err?.message || err}` }],
        },
      });
    }
    return;
  }

  sendMessage({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let nlIdx = buffer.indexOf('\n');
  while (nlIdx >= 0) {
    const line = buffer.slice(0, nlIdx).trim();
    buffer = buffer.slice(nlIdx + 1);
    if (line) {
      try {
        handleJsonRpc(JSON.parse(line));
      } catch (err) {
        sendMessage({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: `Parse error: ${err?.message || err}` },
        });
      }
    }
    nlIdx = buffer.indexOf('\n');
  }
});

process.stdin.on('end', () => {
  process.exit(0);
});
