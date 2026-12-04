import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export function resolveDriftDataDir() {
  const envDir = String(process.env.PLUGIN_DATA || '').trim();
  if (envDir) return envDir;
  return join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'a8-agent-mind');
}

function nowIsoCn() {
  const shifted = new Date(Date.now() + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`;
}

function writeRecordsAtomic(logPath, items) {
  const dir = dirname(logPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const body = items.map((it) => JSON.stringify(it)).join('\n') + (items.length ? '\n' : '');
  const tmp = join(dir, `.context_drift.tmp.${process.pid}.${Date.now()}`);
  writeFileSync(tmp, body, 'utf8');
  try {
    renameSync(tmp, logPath);
  } catch (err) {
    if (existsSync(tmp)) unlinkSync(tmp);
    throw err;
  }
}

export function readDriftRecords(logPath) {
  if (!existsSync(logPath)) return { items: [], parseErrors: 0 };
  const raw = readFileSync(logPath, 'utf8');
  const items = [];
  let parseErrors = 0;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const rec = JSON.parse(trimmed);
      if (!rec || typeof rec !== 'object' || !rec.id) {
        parseErrors += 1;
        continue;
      }
      const category = rec.category === 'conflict' || rec.category === 'stale' ? rec.category : 'stale';
      const status =
        rec.status === 'open' || rec.status === 'resolved' || rec.status === 'dismissed'
          ? rec.status
          : 'open';
      items.push({
        id: String(rec.id),
        timestamp: String(rec.timestamp || ''),
        ts: Number(rec.ts || 0),
        category,
        status,
        repo: String(rec.repo || ''),
        summary: String(rec.summary || ''),
        sources: Array.isArray(rec.sources)
          ? rec.sources.map((s) => ({ path: String(s?.path || ''), quote: String(s?.quote || '') }))
          : [],
        followed: String(rec.followed || ''),
        resolved_at: String(rec.resolved_at || ''),
      });
    } catch {
      parseErrors += 1;
    }
  }
  return { items, parseErrors };
}

export function getContextDriftOverview(pluginRoot) {
  const dataDir = resolveDriftDataDir();
  const logPath = join(dataDir, 'context_drift.jsonl');
  const mcpCfgPath = join(pluginRoot, 'mcp_config.json');
  const mcpConfigured =
    existsSync(mcpCfgPath) && readFileSync(mcpCfgPath, 'utf8').includes('a8-agent-mind-drift');

  const { items, parseErrors } = readDriftRecords(logPath);
  const reposSet = new Set();
  const stats = {
    total: items.length,
    open_count: 0,
    conflict_open: 0,
    stale_open: 0,
    resolved_count: 0,
    dismissed_count: 0,
    parse_errors: parseErrors,
  };

  for (const it of items) {
    if (it.repo.trim()) reposSet.add(it.repo.trim());
    if (it.status === 'open') {
      stats.open_count += 1;
      if (it.category === 'conflict') stats.conflict_open += 1;
      else stats.stale_open += 1;
    } else if (it.status === 'resolved') {
      stats.resolved_count += 1;
    } else if (it.status === 'dismissed') {
      stats.dismissed_count += 1;
    }
  }

  const rank = (s) => (s === 'open' ? 0 : s === 'resolved' ? 1 : 2);
  items.sort((a, b) => rank(a.status) - rank(b.status) || b.ts - a.ts || b.id.localeCompare(a.id));

  return {
    log_path: logPath,
    data_dir: dataDir,
    mcp_configured: mcpConfigured,
    mcp_server_name: 'a8-agent-mind-drift',
    tool_name: 'report_inconsistency',
    stats,
    repos: Array.from(reposSet).sort((a, b) => a.localeCompare(b)),
    items,
  };
}

export function updateContextDriftStatus(id, nextStatus) {
  const cleanStatus = String(nextStatus || '').trim().toLowerCase();
  if (!['open', 'resolved', 'dismissed'].includes(cleanStatus)) {
    throw new Error(`非法漂移状态: ${nextStatus}`);
  }
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('缺少记录 ID');

  const logPath = join(resolveDriftDataDir(), 'context_drift.jsonl');
  const { items } = readDriftRecords(logPath);
  const target = items.find((it) => it.id === cleanId);
  if (!target) throw new Error(`未找到漂移记录: ${cleanId}`);
  target.status = cleanStatus;
  target.resolved_at = cleanStatus === 'open' ? '' : nowIsoCn();
  writeRecordsAtomic(logPath, items);
  return target;
}

export function deleteContextDriftItem(id) {
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('缺少记录 ID');
  const logPath = join(resolveDriftDataDir(), 'context_drift.jsonl');
  const { items } = readDriftRecords(logPath);
  const kept = items.filter((it) => it.id !== cleanId);
  if (kept.length === items.length) return;
  writeRecordsAtomic(logPath, kept);
}

export function clearResolvedContextDrifts() {
  const logPath = join(resolveDriftDataDir(), 'context_drift.jsonl');
  const { items } = readDriftRecords(logPath);
  const kept = items.filter((it) => it.status === 'open');
  const removedCount = items.length - kept.length;
  if (removedCount > 0) writeRecordsAtomic(logPath, kept);
  return { removed_count: removedCount };
}

export function buildDriftFixPrompt(item) {
  const catLabel = item.category === 'conflict' ? '规则/文档冲突' : '过时失配';
  const shortSummary = Array.from(String(item.summary || '')).slice(0, 28).join('');
  const title = `修复上下文漂移（${catLabel}）：${shortSummary}`;
  const sourcesMd = (item.sources || [])
    .map((s, idx) => `${idx + 1}. \`${s.path}\`\n   > ${String(s.quote || '').replace(/\r?\n/g, ' ')}`)
    .join('\n');
  const followedLine = item.followed?.trim()
    ? `\n- **当时遵循的版本**：${item.followed.trim()}\n`
    : '';
  const prompt = `请基于以下被动捕获的上下文漂移记录，核对真实源码与相关文档/规则/Skill，定位唯一真源并消除不一致（修完后告诉我已对齐哪一处）：\n\n- **类型**：\`${item.category}\`（${catLabel}）\n- **仓库**：\`${item.repo}\`\n- **摘要**：${item.summary}${followedLine}\n- **涉及来源与原文摘录**：\n${sourcesMd}`;
  return { title, prompt };
}
