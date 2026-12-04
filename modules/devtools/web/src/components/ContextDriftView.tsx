import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@heroui/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  EyeOff,
  FolderOpen,
  Radar,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { PortalHero, type PortalHeroMetric } from './PortalHero';
import {
  launchConversationInAntigravity,
  type AntigravityLaunchResult,
} from '../utils/antigravityLauncher';

export interface DriftSourceItem {
  path: string;
  quote: string;
}

export interface ContextDriftRecord {
  id: string;
  timestamp: string;
  ts: number;
  category: 'conflict' | 'stale' | string;
  status: 'open' | 'resolved' | 'dismissed' | string;
  repo: string;
  summary: string;
  sources: DriftSourceItem[];
  followed: string;
  resolved_at: string;
}

export interface ContextDriftStats {
  total: number;
  open_count: number;
  conflict_open: number;
  stale_open: number;
  resolved_count: number;
  dismissed_count: number;
  parse_errors: number;
}

export interface ContextDriftOverview {
  log_path: string;
  data_dir: string;
  mcp_configured: boolean;
  mcp_server_name: string;
  tool_name: string;
  stats: ContextDriftStats;
  repos: string[];
  items: ContextDriftRecord[];
}

interface ContextDriftViewProps {
  callTauri: <T = any>(command: string, args?: Record<string, any>) => Promise<T | null>;
  pushToast: (title: string, tone?: 'success' | 'info' | 'danger') => void;
  isStandalone?: boolean;
}

type StatusFilter = 'open' | 'resolved' | 'dismissed' | 'all';
type CategoryFilter = 'all' | 'conflict' | 'stale';

function formatDriftTime(rawTs: string, unixTs: number): string {
  if (rawTs && rawTs.trim()) {
    return rawTs.replace('T', ' ').replace(/\+08:00$/, '').slice(0, 16);
  }
  if (unixTs > 0) {
    const d = new Date(unixTs * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return '-';
}

function buildClientFixPrompt(item: ContextDriftRecord): { title: string; prompt: string } {
  const catLabel = item.category === 'conflict' ? '规则/文档冲突' : '过时失配';
  const shortSummary = Array.from(item.summary || '').slice(0, 28).join('');
  const title = `修复上下文漂移（${catLabel}）：${shortSummary}`;
  const sourcesMd = (item.sources || [])
    .map((s, idx) => `${idx + 1}. \`${s.path}\`\n   > ${(s.quote || '').replace(/\r?\n/g, ' ')}`)
    .join('\n');
  const followedLine = item.followed?.trim()
    ? `\n- **当时遵循的版本**：${item.followed.trim()}\n`
    : '';
  const prompt = `请基于以下被动捕获的上下文漂移记录，核对真实源码与相关文档/规则/Skill，定位唯一真源并消除不一致（修完后告诉我已对齐哪一处）：\n\n- **类型**：\`${item.category}\`（${catLabel}）\n- **仓库**：\`${item.repo}\`\n- **摘要**：${item.summary}${followedLine}\n- **涉及来源与原文摘录**：\n${sourcesMd}`;
  return { title, prompt };
}

export function ContextDriftView({
  callTauri,
  pushToast,
  isStandalone = false,
}: ContextDriftViewProps) {
  const [overview, setOverview] = useState<ContextDriftOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [repoFilter, setRepoFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedPathKey, setCopiedPathKey] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (silent = true) => {
      setLoading(true);
      try {
        const data = await callTauri<ContextDriftOverview>('get_context_drift_overview');
        if (data) setOverview(data);
        if (!silent) pushToast('上下文漂移队列已刷新', 'success');
      } catch (e: unknown) {
        pushToast(`加载上下文漂移失败: ${e}`, 'danger');
      } finally {
        setLoading(false);
      }
    },
    [callTauri, pushToast]
  );

  useEffect(() => {
    void loadOverview(true);
  }, [loadOverview]);

  const filteredItems = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.items.filter((it) => {
      if (statusFilter !== 'all' && it.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
      if (repoFilter !== 'ALL' && it.repo !== repoFilter) return false;
      if (!q) return true;
      return (
        it.summary.toLowerCase().includes(q) ||
        it.repo.toLowerCase().includes(q) ||
        it.followed.toLowerCase().includes(q) ||
        it.sources.some(
          (s) => s.path.toLowerCase().includes(q) || s.quote.toLowerCase().includes(q)
        )
      );
    });
  }, [categoryFilter, overview, repoFilter, searchQuery, statusFilter]);

  const handleSetStatus = async (id: string, nextStatus: 'open' | 'resolved' | 'dismissed') => {
    setBusyId(id);
    try {
      await callTauri('update_context_drift_status', { id, status: nextStatus });
      const label =
        nextStatus === 'resolved' ? '已标记解决' : nextStatus === 'dismissed' ? '已忽略' : '已重新打开';
      pushToast(label, 'success');
      await loadOverview(true);
    } catch (e: unknown) {
      pushToast(`更新状态失败: ${e}`, 'danger');
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await callTauri('delete_context_drift_item', { id });
      setConfirmDeleteId(null);
      pushToast('已删除漂移记录', 'success');
      await loadOverview(true);
    } catch (e: unknown) {
      setConfirmDeleteId(null);
      pushToast(`删除失败: ${e}`, 'danger');
      await loadOverview(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleClearResolved = async () => {
    setLoading(true);
    try {
      const res = await callTauri<{ removed_count: number }>('clear_resolved_context_drifts');
      pushToast(`已清理 ${res?.removed_count ?? 0} 条已处理记录`, 'success');
      await loadOverview(true);
    } catch (e: unknown) {
      pushToast(`清理失败: ${e}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  const handleFixInAntigravity = async (item: ContextDriftRecord) => {
    const { title, prompt } = buildClientFixPrompt(item);
    setBusyId(item.id);
    try {
      const res = await launchConversationInAntigravity({
        isStandalone,
        title,
        prompt,
        fallbackInvoke: () =>
          callTauri<AntigravityLaunchResult>('fix_context_drift_in_antigravity', {
            id: item.id,
            title,
            prompt,
          }),
      });
      pushToast(
        res.focused_antigravity
          ? '已回到 Antigravity 发起漂移修复'
          : '已在 Antigravity 创建漂移修复会话',
        'success'
      );
    } catch (e: unknown) {
      pushToast(`唤起 Antigravity 失败: ${e}`, 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyPath = (text: string, key: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedPathKey(key);
    pushToast('已复制路径', 'info');
    setTimeout(() => setCopiedPathKey(null), 1200);
  };

  const stats = overview?.stats;
  const processedCount = (stats?.resolved_count ?? 0) + (stats?.dismissed_count ?? 0);

  const heroMetrics: PortalHeroMetric[] = [
    {
      label: '待处理漂移',
      value: stats?.open_count ?? 0,
      tone: (stats?.open_count ?? 0) > 0 ? 'amber' : 'emerald',
    },
    {
      label: '规则冲突',
      value: stats?.conflict_open ?? 0,
      tone: (stats?.conflict_open ?? 0) > 0 ? 'rose' : 'default',
      hint: 'category = conflict（文档/规则/Skill 互相打架）',
    },
    {
      label: '过时失配',
      value: stats?.stale_open ?? 0,
      tone: (stats?.stale_open ?? 0) > 0 ? 'amber' : 'default',
      hint: 'category = stale（文档/规则落后于真实源码）',
    },
    {
      label: '已处理',
      value: processedCount,
      tone: 'blue',
      hint: `已解决 ${stats?.resolved_count ?? 0}，已忽略 ${stats?.dismissed_count ?? 0}`,
    },
  ];

  return (
    <div className="space-y-3">
      <PortalHero
        icon={<Radar className="w-4 h-4" />}
        eyebrow="CONTEXT DRIFT · PASSIVE MCP SENSOR"
        title="上下文漂移哨兵"
        description="由插件 MCP 工具 report_inconsistency 静默捕获：仅记录规则/文档冲突（conflict）与过时失配（stale），不打断日常编码，事后集中核对并一键回 Antigravity 对齐。"
        badge={
          overview?.mcp_configured ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
              <ShieldCheck className="w-3 h-3" />
              MCP 已配置
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              未检测到 mcp_config.json
            </span>
          )
        }
        metrics={heroMetrics}
        actions={
          <div className="flex items-center gap-1.5">
            {processedCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 rounded-lg text-[11px] whitespace-nowrap"
                onPress={() => void handleClearResolved()}
              >
                <Trash2 className="w-3 h-3" />
                <span>清理已处理 ({processedCount})</span>
              </Button>
            )}
            <button
              type="button"
              title="打开漂移日志所在目录"
              onClick={() => void callTauri('open_context_drift_dir')}
              className="h-7 w-7 rounded-lg border border-zinc-200/85 dark:border-border/70 flex items-center justify-center text-muted hover:text-foreground hover:bg-zinc-50 dark:hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="刷新漂移列表"
              disabled={loading}
              onClick={() => void loadOverview(false)}
              className="h-7 w-7 rounded-lg border border-zinc-200/85 dark:border-border/70 flex items-center justify-center text-muted hover:text-foreground hover:bg-zinc-50 dark:hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {/* 筛选栏 + 物理日志路径微提示 */}
      <div className="rounded-2xl bg-white dark:bg-surface border border-zinc-200/85 dark:border-border/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-100/80 dark:bg-surface-secondary/60 border border-zinc-200/80 dark:border-border/70">
            {(
              [
                { id: 'open' as const, label: '待处理', count: stats?.open_count ?? 0 },
                { id: 'resolved' as const, label: '已解决', count: stats?.resolved_count ?? 0 },
                { id: 'dismissed' as const, label: '已忽略', count: stats?.dismissed_count ?? 0 },
                { id: 'all' as const, label: '全部', count: stats?.total ?? 0 },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-surface font-semibold text-foreground border border-zinc-200/85 dark:border-border/80'
                    : 'text-muted hover:text-foreground border border-transparent'
                }`}
              >
                {tab.label}
                <span className="ml-1 font-mono text-[10px] text-muted">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all' as const, label: '全部类型' },
                { id: 'conflict' as const, label: 'conflict 冲突' },
                { id: 'stale' as const, label: 'stale 过时' },
              ]
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2 py-0.5 rounded-md text-[10.5px] border transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat.id
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent font-medium'
                    : 'bg-transparent border-zinc-200/80 dark:border-border/70 text-muted hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {overview && overview.repos.length > 0 && (
            <select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              className="h-7 px-2 rounded-lg bg-zinc-50 dark:bg-surface-secondary/50 border border-zinc-200/85 dark:border-border/70 text-[11px] font-mono text-foreground focus:outline-none"
            >
              <option value="ALL">全部仓库 ({overview.repos.length})</option>
              {overview.repos.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索摘要、路径或原文摘录..."
            className="w-full h-7 pl-8 pr-7 rounded-lg bg-zinc-50 dark:bg-surface-secondary/50 border border-zinc-200/85 dark:border-border/70 text-[11px] text-foreground placeholder:text-muted focus:outline-none focus:border-zinc-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 漂移队列主体 */}
      {filteredItems.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-surface border border-zinc-200/85 dark:border-border/80 px-6 py-12 text-center space-y-2.5">
          <Radar className="w-7 h-7 text-muted mx-auto opacity-50" />
          <p className="text-[13px] font-semibold text-foreground">
            {overview?.stats.total
              ? '当前筛选条件下暂无漂移记录'
              : '暂无捕获到的上下文漂移（状态洁净）'}
          </p>
          <p className="text-[11px] text-muted max-w-lg mx-auto leading-relaxed">
            当 Antigravity 中的智能体在干活时撞见 <code className="font-mono">AGENTS.md</code>、
            <code className="font-mono">SKILL.md</code>、<code className="font-mono">docs/evergreen/</code>{' '}
            之间互相冲突，或与真实源码过时失配时，会自动静默调用 MCP 工具{' '}
            <code className="font-mono text-foreground">{overview?.tool_name || 'report_inconsistency'}</code>{' '}
            将线索追加到此处，不打断你的编码心流。
          </p>
          {overview?.log_path && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[10.5px] font-mono text-muted">
              <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-surface-secondary border border-zinc-200/80 dark:border-border/70">
                MCP: {overview.mcp_server_name}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-surface-secondary border border-zinc-200/80 dark:border-border/70 truncate max-w-[460px]">
                {overview.log_path}
              </span>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const isConflict = item.category === 'conflict';
            const isOpen = item.status === 'open';
            const busy = busyId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white dark:bg-surface border border-zinc-200/85 dark:border-border/80 px-4 py-3 space-y-2.5"
              >
                {/* 顶栏：类别 + 状态 + 仓库 + 操作按钮 */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono border ${
                        isConflict
                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
                          : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {isConflict ? 'conflict · 冲突' : 'stale · 过时'}
                    </span>

                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] border ${
                        isOpen
                          ? 'bg-zinc-100 dark:bg-surface-secondary text-foreground border-zinc-200/85 dark:border-border/70'
                          : item.status === 'resolved'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-zinc-100/70 dark:bg-zinc-800/60 text-muted border-zinc-200/70 dark:border-border/60'
                      }`}
                    >
                      {isOpen ? '待处理' : item.status === 'resolved' ? '已解决' : '已忽略'}
                    </span>

                    {item.repo && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                        {item.repo}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted">
                      <Clock className="w-3 h-3" />
                      {formatDriftTime(item.timestamp, item.ts)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="primary"
                      isPending={busy}
                      className="h-7 px-2.5 rounded-lg text-[11px] whitespace-nowrap"
                      onPress={() => void handleFixInAntigravity(item)}
                    >
                      <Send className="w-3 h-3" />
                      <span>回 Antigravity 修复</span>
                    </Button>

                    {isOpen ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          isPending={busy}
                          className="h-7 px-2 rounded-lg text-[11px] whitespace-nowrap"
                          onPress={() => void handleSetStatus(item.id, 'resolved')}
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>已解决</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isPending={busy}
                          className="h-7 px-2 rounded-lg text-[11px] whitespace-nowrap"
                          onPress={() => void handleSetStatus(item.id, 'dismissed')}
                        >
                          <EyeOff className="w-3 h-3" />
                          <span>忽略</span>
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        isPending={busy}
                        className="h-7 px-2 rounded-lg text-[11px] whitespace-nowrap"
                        onPress={() => void handleSetStatus(item.id, 'open')}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>重开</span>
                      </Button>
                    )}

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(item.id)}
                          className="h-7 px-2 rounded-lg bg-rose-600 text-white text-[10.5px] font-medium hover:bg-rose-700 cursor-pointer"
                        >
                          确认删除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-border text-[10.5px] text-muted hover:text-foreground cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="删除记录"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="h-7 w-7 rounded-lg border border-zinc-200/80 dark:border-border/70 flex items-center justify-center text-muted hover:text-rose-600 hover:border-rose-500/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 冲突/过时摘要 */}
                <p className="text-[12.5px] font-semibold text-foreground leading-snug">
                  {item.summary}
                </p>

                {/* 涉及来源与原文对比卡片 */}
                {item.sources.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {item.sources.map((src, sIdx) => {
                      const copyKey = `${item.id}-${sIdx}`;
                      return (
                        <div
                          key={copyKey}
                          className="rounded-xl bg-zinc-50/75 dark:bg-surface-secondary/40 border border-zinc-200/80 dark:border-border/70 px-3 py-2 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              title={src.path}
                              className="font-mono text-[10.5px] font-medium text-foreground truncate"
                            >
                              {src.path || '（未标明路径）'}
                            </span>
                            {src.path && (
                              <button
                                type="button"
                                title="复制文件路径"
                                onClick={() => handleCopyPath(src.path, copyKey)}
                                className="text-muted hover:text-foreground shrink-0 cursor-pointer"
                              >
                                {copiedPathKey === copyKey ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            )}
                          </div>
                          {src.quote && (
                            <p className="text-[11px] text-muted leading-relaxed break-words select-text">
                              “{src.quote}”
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 底部信息：当时遵循版本 */}
                {item.followed && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
                    <span className="font-medium text-foreground/80">当时遵循版本：</span>
                    <span className="font-mono">{item.followed}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 底部接线路径条 */}
      {overview?.log_path && (
        <div className="px-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-muted">
          <span>
            MCP 工具：{overview.mcp_server_name} / {overview.tool_name}(conflict | stale)
          </span>
          <span className="truncate max-w-[520px]" title={overview.log_path}>
            日志真源：{overview.log_path}
          </span>
        </div>
      )}
    </div>
  );
}
