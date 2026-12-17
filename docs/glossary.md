# a8-devtools 项目术语表

> 本术语表由 `AGENTS.md`、常青文档（`docs/evergreen/`）与工作记录（`docs/records/`）共同使用。  
> **使用原则**：除业界通用技术词（如 `Git`、`Tauri`、`Win32`、`COM`、`HTTP`、`CORS`、`SVG`）和反引号包裹的真实代码名外，文档可直接引用下表术语；**不在下表中的概念，要么补充登记进本表并用一句话普通话讲清，要么在正文里直接用普通话写清楚**，禁止直接抛出未定义的简称或黑话。

| 术语 | 普通话含义 | 常见位置 / 源码锚点 |
| :--- | :--- | :--- |
| **CowFS / 写时复制（Copy-Up）** | 基于 WinFsp 的虚拟工作区文件系统；多个工作区只读共享同一份原始源码，仅在某个工作区修改文件时，才把该文件复制一份到独立差异目录，避免整仓拷贝。 | `modules/cowfs/`、`copy_up.rs` |
| **Lower / Upper 层** | Lower 层指原始源码目录（只读不改）；Upper 层指源目录内的 `.cowdiff/<pathHash>/diff/`，专门存放当前工作区新增或修改过的文件。 | `modules/cowfs/src/cow/state.rs` |
| **Whiteout（删除标记）** | 在工作区删除原始文件时，不真的删除原始源码文件，而是在差异层对应目录生成一个 `.cow_deleted.<文件名>` 标记文件，合并展示时隐藏该文件。 | `modules/cowfs/src/cow/whiteout.rs` |
| **重入死锁（Zero Re-entrancy）** | 如果差异目录放在虚拟挂载点里面，文件系统读写差异层时又会触发自己，造成无限递归卡死；因此 `.cowdiff` 必须放在挂载点外部，且在路径解析和目录遍历层根级隐藏。 | `LayerState::resolve`、`DirectoryMerger` |
| **bindflt（内核直通映射）** | Windows 内置的 Bind Filter 内核驱动；`cowfs link --direct` 直接调用它把目录映射到目标路径，不经用户态中转，目录属性与普通文件夹完全一致。 | `modules/cowfs/src/bindflt.rs` |
| **Mount Manager（挂载管理器）** | Windows 内核组件，维护「卷 ↔ 盘符 / 目录挂载点」映射；卷只有在这里登记过，`GetFinalPathNameByHandleW` 这类查询卷 DOS 名字的 API 才能工作，否则报 `ERROR_UNRECOGNIZED_VOLUME`。 | `modules/cowfs/src/winfsp_fs/mountmgr.rs` |
| **canonicalize / 真实路径规范化** | 把路径解析成最终规范路径（展开 junction/软链接、纠正大小写、得到卷内绝对路径）。Windows 上底层调用 `GetFinalPathNameByHandleW`，Rust `std::fs::canonicalize`、Node `fs.realpathSync.native`、Go `EvalSymlinks`、Java `toRealPath` 与 DSH 文件工具都依赖它。 | `modules/cowfs/tests/winfsp_test.rs` |
| **零黑窗（Zero Console Flashing）** | 禁止通过 `cmd.exe`、`powershell.exe`、`sc.exe`、`taskkill.exe` 等外部命令做后台探测或操作，一律用原生 Win32 API 或 `CREATE_NO_WINDOW`（`0x08000000`），避免弹出命令行黑窗口。 | `modules/devtools/src/` |
| **三端同源** | 桌面端主窗口（Tauri）、进程内本地网页看板（`127.0.0.1:18765`）与 Antigravity 插件侧栏（Sidecar）加载完全同一份前端构建产物（`modules/devtools/ui/`），绝不维护多套独立前端页面。 | `modules/devtools/web/`、`sidecar.rs`、`main.mjs` |
| **Sidecar（插件侧栏宿主）** | Antigravity 插件后台启动的本地 Node 服务进程，负责在 IDE 辅助侧栏中托管看板静态页面并转发本地控制面 API。 | `plugins/a8-agent-mind/sidecars/panel/main.mjs` |
| **A8 Agent Mind** | 本仓维护的全局智能体治理插件（`plugins/a8-agent-mind`），包含规则约束（`mind-rules.md`）、提示词深化（`/a8-prompt`）、研发主线工作流（`a8-workflow`）、个人知识大脑与头脑风暴（`/a8-brain`）、状态机穷举检验（`/a8-statechart`）、Herdr GUI 外部执行调度（`/a8-herdr`）、开发决策过程 TSV 账本（`/a8-trace`）、每晚 20:00 常青梳理（`scan_docs_sync.mjs` / `docs-sync`）、架构红线裁判（`a8-judge`）、深度终审（`dsh-reviewer`）、提交前强制门禁（`/a8-commit`）与经验复盘（`/a8-improve`）。 | `plugins/a8-agent-mind/` |
| **A8 Brain（LLM Wiki 知识大脑）** | 面向跨项目个人知识沉淀的纯文本知识库与头脑风暴闭环：默认存于 `plugins/a8-agent-mind/wiki/`（纳入 `.gitignore`，支持 `config.json` `wiki_dir` 改指向外部目录），按 `raw/`（随手记原始收件箱）+ `pages/`（互链知识页）+ `index.md` / `log.md` / `SCHEMA.md` 组织，经由看板一键回流 Antigravity 由 `/a8-brain` 整理分类建链并辅助分析。 | `brain_wiki.rs`、`brain_wiki.mjs`、`BrainWikiView.tsx`、`skills/a8-brain/` |
| **上下文漂移哨兵（`report_inconsistency`）** | `a8-agent-mind` 随插件预加载的零依赖 MCP 工具（`a8-agent-mind-drift`），供智能体在编码过程中静默上报发现的文档/规则冲突（`conflict`）或过时失配（`stale`），不打断主线心流；记录落盘至 `%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\context_drift.jsonl`，在看板「心智治理 → 上下文漂移」集中核对或一键回 Antigravity 修复。 | `mcp_config.json`、`mcp/drift_sensor.mjs`、`drift_log.rs`、`ContextDriftView.tsx` |
| **DSH（DeepSeek Harness）** | 本机运行的 AI 代理宿主与深度审查运行时；`/a8-dsh-review` 通过 `review.mjs` 在 Herdr GUI 可见标签页中调用 OpenCode（DeepSeek）执行多轮只读架构终审并归档报告，同时 `dsh/` 提供让 DSH 宿主复用本插件技能与红线的适配层。 | `plugins/a8-agent-mind/agents/dsh-reviewer.md`、`skills/a8-dsh-review/scripts/review.mjs`、`dsh/` |
| **蜂群模式（A8 Swarm）** | 只给 DSH 用的独立 Agent preset：主 Agent 以软件团队负责人身份使用内置 Team 任务板、`subagent` 和成员消息，把工作拆成任务并组织 worker；`a8-swarm-runtime` 只为该 preset 自动开启 Team 模式，并用常驻看门狗按心跳和总时限中断停滞 worker；Antigravity 侧不启用。 | `plugins/a8-agent-mind/dsh/swarm-runtime.js`、`dsh/cordis.patch.yml` |
| **目标模式（DSH Goal）** | DSH 在同一会话内持久保存的完成目标：主 Agent 用 `create_goal` 创建，用 `get_goal` / `update_goal` 读取和更新；目标激活后由 DSH 的 Goal Round 驱动自动续行，直到完成、阻塞、暂停或轮数耗尽。它只记目标与续行状态，不替代 Team 任务板，也不负责启动 worker。 | `@deepseek-ai/dsh-goal`、`@deepseek-ai/dsh-goal-round-driver`、`@deepseek-ai/dsh-tool-goal` |
| **调度巡检（`a8-swarm-scheduler`）** | `a8-swarm-runtime` 的欠饱和提醒：只对 active 且 armed 的长期 goal、running 的蜂群根会话生效；若活跃 worker 持续低于并行目标（默认 4，且不超过子代理容量上限）达到 `underuseMs`，在 Lead 下一步注入一条带任务板、容量计数和连续提醒序号的非人类消息，要求 Lead 检查是否还有独立工作流可补位；连续提醒会升级为必须给出具体 `blocked_by`/独占写资源/剩余独立工作证据，不能只用“剩下的是串行工作”跳过。巡检计数包含所有活跃 subagent；看门狗/纯监督成员不算交付并行度。轻量派单（普通问答/小修）和未建 goal 的任务不走巡检。它不自动创建任务、不自动启动 worker，也不替代 Lead 的语义判断。 | `plugins/a8-agent-mind/dsh/swarm-runtime.js`、`SwarmScheduler` |
| **Deep Research（深度研究模式）** | 本文中特指把普通问题默认展开成多 Agent、多轮取证/分析的深度调研。蜂群的轻量派单要求普通问答、代码解释和方案讨论由 1 个只读 worker 快速调研并给出结论、Lead 审查转达；Lead 不亲自查/答。只有确有多个独立交付物或用户明确要求深度调研时才多路并行，不能把 Deep Research 当默认行为。 | `plugins/a8-agent-mind/dsh/cordis.patch.yml`、本 ADR `20261217-ADR-插件与治理-蜂群按需调度避免DeepResearch.md` |
| **Herdr GUI（`herdr-app` / `hc`）** | 桌面可视化多标签页终端编排应用；`herdr_runner.mjs` 统一经 `herdr-app` 拉起窗口并主动激活可见标签页、经 `hc` 控制 `opencode` 会话输入与读屏，由 `/a8-herdr` 与 `/a8-dsh-review` 共用。 | `plugins/a8-agent-mind/scripts/herdr_runner.mjs`、`skills/a8-herdr/`、`skills/a8-dsh-review/` |
| **Decisions API** | Google Gemini 的结构化判定接口（`gemini-decision-1`），只返回布尔选项和置信度概率，用于 `/a8-commit` 提交前与 `a8-judge` 的架构红线概率初筛。 | `decisions_client.py`、`a8-commit/SKILL.md` |
| **常青文档 / 工作记录** | 双层文档体系：`docs/evergreen/` 按模块只保留当前生效的系统规范，高频主读；`docs/records/` 按日期保存重大决策（`ADR`）、规范（`SPEC`）与深层排障（`BUG`）的历史快照。 | `docs/evergreen/`、`docs/records/` |
| **验证地图（`docs/verify.md`）** | 仓库级真实验证路由手册：规定各模块改动后必须跑通的真实运行表面、端到端物理判据、Mock 与本地环境盲区，禁止仅凭编译通过或局部单测假绿宣布完成。 | `docs/verify.md`、`scripts/lints/` |
