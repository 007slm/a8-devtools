# ADR：抽离共享 Herdr GUI 执行基础库（`herdr_runner.mjs`）并统一 `/a8-herdr` 与 `/a8-dsh-review`

- **日期**：2026-12-11
- **状态**：已落地（当时有效）
- **域**：agent-mind-governance
- **取代**：无

---

## 1. 问题与目标

- **约束与现象**：Antigravity 原生 Orchestrator 模式的 Executor Model 槽位仅支持平台托管模型，无法直接配置外部 DeepSeek；全仓检索、批量编码与编译单测试错均消耗主会话（Neon）额度。同时若完全黑盒甩给外部执行器，容易出现局部单测通过但系统级架构或端到端交付闭环断裂的大型偏差。
- **目标与非目标**：在 `plugins/a8-agent-mind` 中新增纯手动大招技能 `/a8-herdr`，由主会话（Neon）负责架构定锚、写任务书与收工亲审核心实现代码，把重执行卸载给 **Herdr 桌面 GUI (`herdr-app`)** 中运行的交互式 **OpenCode (DeepSeek)** 可见标签页；**非目标**：不新增常驻 MCP Server、不再套一层 Neon 子代理、不改动 `modules/devtools` Rust/前端看板与 `dsh/` 适配层。

## 2. 核心设计与结论

- **最终决定 / 契约**：
  1. **共享基础库（`plugins/a8-agent-mind/scripts/herdr_runner.mjs`）**：将 `herdr-app` GUI 窗口自动拉起/置顶、Tab 主动激活与 `status` 核验（`tab.unsettle` → `space.select` → `tab.select` → `pane.focus` → 置顶窗口，并核对 `herdr-app status` 的 `tab`/`focused_pane`，最多 3 次短重试确认激活）、`opencode` 派发、`hc` 底层同步与 `.done`/报告文件 `fs.watch` 即时唤醒统一收口到零依赖 Node.js ESM 基础库（全链路 `windowsHide: true`）。
  2. **`/a8-herdr` 薄壳化（`skills/a8-herdr/scripts/herdr.mjs`）**：全部 Herdr 操作委派给 `herdr_runner.mjs`，`SKILL.md` 固化四步闭环——开工前 Neon 亲读骨架定契约与 Non-Goals，任务书写入 `logs/herdr-<name>.task.md`；收工后严禁只看 `git diff --stat` 放行，必须亲读核心实现代码与关键 diff，最多 2 轮战线冻结纠偏。
  3. **`/a8-dsh-review` 统一迁移并退役 `review.ps1`（`skills/a8-dsh-review/scripts/review.mjs`）**：复用 `herdr_runner.mjs` 在 `herdr-app` GUI 中打开并主动激活 `review-<repo>` 可见标签页运行只读 OpenCode 深度终审（`Round >= 2` 自动复用并激活同一标签页注入战线冻结），报告直写临时 `.report.md` 触发即时唤醒并按既有 YAML Frontmatter 契约归档至 `reviews/<repoSlug>/`（无缝兼容 A8 DevTools 看板）；彻底删除旧 `review.ps1` 杜绝双轨。
- **否决备选与代价**：
  - **否决新增独立 MCP Server**：Antigravity 的 `run_command` 原生支持长任务转后台并在退出时自动唤醒主会话，零常驻进程维护负担；仅靠纯文本摘要即可满足需求，无需维护 MCP stdio 生命周期。
  - **否决套一层 `agents/*.md` 子代理**：子代理本身消耗主模型额度，与“省 Neon 额度”核心诉求背道而驰。
  - **否决仅用 `hc run --bg` 开隐藏终端**：用户无法在 Herdr GUI 桌面窗口中按项目空间实时观察与随时接管。
- **重评触发条件**：若未来需要在 Antigravity 侧边栏直接渲染外部执行器交互卡片（MCP App），或在 DevTools 桌面看板展示 `herdr_runs.jsonl` 历史执行流，再按需扩展只读看板视图或 MCP App。

## 3. 当时验证范围

- **已验证**：`node --check` 校验 `scripts/herdr_runner.mjs`、`skills/a8-herdr/scripts/herdr.mjs` 与 `skills/a8-dsh-review/scripts/review.mjs` 全通过；`test_herdr.mjs` 与 `test_review.mjs` 全部 `[PASS]`；在运行中 `herdr-app` 实例上实测 `start` → 核验 `herdr-app status` 返回 `tab === created.tabId` 且 `focused_pane === created.paneId`（`activated: true`）→ `close` 全链路；实测 `review.mjs --archive-only` 输出标准 YAML Frontmatter 归档文件；验证 `a8-devtools` 全部 4 项仓库静态门禁（`run_repo_lints.py .`）全绿且 `review.ps1` 已彻底移除。
- **未覆盖 / 依赖边界**：未在测试中强杀正在运行的 `herdr-app` 测冷启动分支，也未用 `review.mjs` 对真实仓库跑完整一轮 OpenCode LLM 推理审查（首次调用 `/a8-dsh-review` 时完成实机端到端验活）；`opencode` 交互式 TUI 不会主动向 Herdr 上报 Agent 状态，因此显示于顶部标签栏而非左下角 Agents 列表，依赖 `.done`/`.report.md` 实现 1 秒级完成唤醒。

## 4. 对常青文档的影响

- 在 [agent-mind-governance.md](../evergreen/agent-mind-governance.md) 更新技能总数（11 → 12：2 自动内功 + 10 手动大招），补充 `/a8-herdr` 的定位、零子代理约束与 GUI 优先调度契约并挂接本 ADR 回链；同步更新根目录 [AGENTS.md](../../AGENTS.md)、`plugins/a8-agent-mind/readme.md` 与 `plugin.json`。
