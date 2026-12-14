# ADR：DSH 统一直读 `rules/` 单一真源并退役 `dsh/governance.md` 副本

- **日期**：2026-12-14
- **状态**：已落地（当时有效）
- **域**：插件与治理
- **取代**：无

---

## 1. 问题与目标

此前 Antigravity 侧读取 `plugins/a8-agent-mind/rules/mind-rules.md` + `TOKENS.md`，而 DSH 侧维护一份独立的 `plugins/a8-agent-mind/dsh/governance.md` 精简副本（受 `maxSectionBytes: 6000` 约束）。每次规则演进都需要手工双份同步，且 `governance.md` 极易触碰 `6,000 B` 截断线导致规则飘移。

目标是彻底消除双份规则维护，让 DSH 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md` 单一真源，并在同一次改动内删除 `dsh/governance.md`。

## 2. 核心设计与结论

- **单一真源直读**：`plugins/a8-agent-mind/dsh/index.js` 通过 `realpathSync` 从包真实路径向上探测 `rules/mind-rules.md` 定位插件根目录（兼容 DSH profile `node_modules/@a8/dsh-agent-mind` 软链安装），按 `sectionFiles: ['rules/mind-rules.md', 'rules/TOKENS.md']` 剥离各自 YAML frontmatter 后拼接注入 `a8-mind-rules` 系统提示段。
- **上限对齐**：`maxSectionBytes` 默认上调至 `24000`（与 Antigravity 单文件上限对齐，当前两份规则合计约 `18.2 KB`，完整注入不截断）。
- **干净退役**：删除 `plugins/a8-agent-mind/dsh/governance.md`，同步清理 `dsh/cordis.patch.yml`、`dsh/package.json`、`dsh/docs/DETAIL.md`、`dsh/locale/en.json`、`docs/evergreen/agent-mind-governance.md` 与 `docs/verify.md`。
- **否决的备选方案**：保留 `dsh/governance.md` 作为 6 KB 精简副本或写构建脚本从 `mind-rules.md` 自动派生——前者导致双份漂移，后者引入无必要的二次转换层，直接直读真源最简稳健。
- **重评条件**：若未来 DSH 宿主对单个 `systemPrompt.section` 施加低于 `20 KB` 的硬字节上限，再评估按需拆段或压缩。

## 3. 当时验证范围

- **已验证**：
  - `node --check plugins/a8-agent-mind/dsh/index.js` 语法检查通过；
  - 用真实 Node ESM 导入测试 `apply()`（含通过软链路径 `C:\Users\007sl\.dsh\profiles\desktop\node_modules\@a8\dsh-agent-mind\index.js` 加载），验证成功注册 `a8-mind-rules`、读取拼接后的 `mind-rules.md` + `TOKENS.md` 且未触发截断、不含 YAML frontmatter；
  - `e:\a8-devtools` 全部 4 项静态门禁（`check_swallowed_exceptions.mjs`、`check_workspace_hygiene.mjs`、`check_work_records.mjs`、`check_plugin_agents.py`）与 `scan_docs_sync.mjs` 全绿。
- **未覆盖边界**：未重启 DSH 桌面客户端并在新会话中做交互核验（需下次新开 DSH 会话生效）。

## 4. 对常青文档的影响

- 更新 `docs/evergreen/agent-mind-governance.md` 与 `docs/verify.md` 中 DSH 双宿主适配层条款，并挂载本 ADR 回链。
