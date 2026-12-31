# a8-devtools 本仓入口/本仓地图与全局文档索引 (AGENTS.md)

> **系统定位**：a8-devtools 是独立、源码可用的 AI-native 原生开发 Harness / Windows 工程工作台，不是 DeepSeek 或 Antigravity 的官方产品，也没有官方背书。项目把 DeepSeek Harness（DSH）与 Antigravity 作为并列重点支持的两个一等宿主：两者共享同一份 `skills/` 与 `rules/` 真源，各有宿主适配层。Antigravity 侧是原生插件入口（`plugin.json` / `hooks.json` / `config.json`、回合级 `Stop` Hook、`agents/*.md` 子代理、12 个技能与 Sidecar 看板）；DSH 侧是 `dsh/` bundle（`a8-skill-root` 共享技能编目、`a8-mind` 常驻规则与独立的 `a8-repo-map` 全局仓库索引段），并在其上提供只在 DSH 生效的“蜂群模式”（`a8-swarm` Agent preset）及其 runtime（自动开关 Team、看门狗与调度巡检，事件驱动 Coordinator）。
> **原生底座**：面向 Windows 的原生工程工作台、WinFsp 写时复制文件系统（`cowfs`）、Explorer 角标（`cowlink_overlay`）以及 Hosts 维护、Doctor 诊断、进程内 `:18765` 看板与治理看板等是项目的原生底座，与双宿主适配并重，可独立使用，也直接服务双宿主研发流程。
> **定位先读地图与渐进式加载准则**：查找模块、代码、配置或文档时，准备做磁盘目录搜索、`glob`/`grep`，或查找未知目录、路径、服务实例、运行环境、别名之前，先查本仓 `AGENTS.md`（本仓入口/本仓地图）与全局仓库索引的条目说明，用地图给出的候选根目录再做有界搜索；地图截断/未命中先读完整地图源文件或详情卡。日常从本仓开始，查共享 [项目术语表](docs/glossary.md) 与 [验证地图](docs/verify.md)，并按需阅读命中的 `docs/evergreen/` 常青文档（仅在深挖历史背景或排障细节时顺回链打开 `docs/records/`）；目标在其他仓库或只给仓库代号/业务名时，先查全局仓库索引（DSH 首选系统提示已注入的 `a8-repo-map` 段：每个拟议模型步骤读取本机 [`repos.md`](file:///e:/a8-devtools/plugins/a8-agent-mind/repos.md) 原文但不改文件，剥离开头旧标题/引用说明后注入运行时规范头、绝对路径与已登记条目；未注入该段的 Antigravity 按共享规则回退读插件根目录下与 `rules/` 同级的 `repos.md`，运行面未实测；确实未登记就报告并做最小确认，不盲目遍历未登记仓库）。地图条目与详情卡都未命中或用户说法模糊时，运行 `a8-workflow/scripts/repo_search.mjs "<问题>"` 检索插件内仓库地图与详情说明（索引只覆盖插件内 `repos.md` 与 `repos/**/*.md`，不索引业务源码；首次调用自动安装 zg 并建索引，之后按内容指纹增量刷新）。

---

## 一、系统架构大地图 (Architecture Map)

```mermaid
flowchart LR
    subgraph Hosts["一等宿主入口 · Antigravity 与 DeepSeek Harness（DSH）"]
        AG["Antigravity 原生插件入口<br/>plugin.json · hooks.json · config.json<br/>hooks/stop_lint.py · agents/*.md 子代理"]
        DSH["DeepSeek Harness（DSH）bundle<br/>dsh/：a8-skill-root 共享技能编目 · a8-mind 常驻规则与仓库索引段"]
    end

    subgraph Mind["plugins/a8-agent-mind · 共享技能/规则内核与治理"]
        Core["共享真源 skills/ 与 rules/<br/>12 个技能 · mind-rules.md · TOKENS.md"]
        Swarm["a8-swarm Agent preset（只在 DSH 生效）<br/>Lead 是事件驱动 Coordinator · 按需组队与在途转向"]
        Runtime["a8-swarm-runtime（只在 DSH 生效）<br/>自动开关 Team · 看门狗请求中断 · 调度巡检只提醒"]
        CommitGate["a8-commit & scan_docs_sync.mjs<br/>提交前强制闸门 & 夜间 20:00 梳理"]
        Judge["judge_router.py & arch-judge & DSH<br/>红线裁决与终审"]
    end

    subgraph DevTools["原生底座 · modules/devtools · Windows 工程工作台"]
        UI["ui/ (IIFE 单包)<br/>桌面端 / :18765 / Sidecar"]
        TauriCore["src/main.rs & sidecar.rs<br/>IPC + 进程内看板"]
        TrayEngine["net_speed.rs & taskbar_window.rs<br/>托盘位图 & Win11 UIA 网速条"]
    end

    subgraph CowFS["原生底座 · modules/cowfs & cowlink_overlay"]
        WinFsp["cowfs.exe & libcowfs<br/>WinFsp / bindflt 直通"]
        State["LayerState & CopyUp<br/>读写分层解析与隐藏"]
        Overlay["cowlink_overlay.dll<br/>Explorer 角标扩展"]
    end

    AG -->|原生插件加载技能 / hooks / agents| Core
    DSH -->|a8-skill-root 编目 / a8-mind 直读规则并注入仓库索引| Core
    Core --> CommitGate
    Core --> Judge
    DSH --> Swarm
    Swarm -.->|蜂群根会话| Runtime
    UI -->|IPC / HTTP| TauriCore
    TauriCore -->|CLI / API| WinFsp
    WinFsp --> State
    WinFsp -.->|meta.json| Overlay
    Mind -->|rules & lints| DevTools
```

---

## 二、模块划分与代码映射 (Modules & Mapping)

| 模块名称 | 职责定位 | 源码目录 | 核心产物 | 依赖与特性 |
| :--- | :--- | :--- | :--- | :--- |
| **工作台主程序** (`modules/devtools`) | **原生底座**：Tauri 2.0 桌面工作台、任务栏透明网速条、全局快捷键 `Ctrl+Alt+A` 多屏冻结截图与标注、Hosts 维护、Doctor 诊断、进程内 `:18765` 看板、Git 代码审核与 Grok 提案联动 | [`modules/devtools/`](file:///e:/a8-devtools/modules/devtools/) | `a8-devtools.exe` | `tauri = "2"`, `rfd`, `arboard`, `image`, `cowfs`, `windows` |
| **写时复制文件系统** (`modules/cowfs`) | **原生底座**：WinFsp 虚拟驱动、COW 状态机、原子 Copy-Up、源内 `.cowdiff` 自完整存储、`bindflt` 纯直通与服务自检 | [`modules/cowfs/`](file:///e:/a8-devtools/modules/cowfs/) | `cowfs.exe` & `libcowfs` | `winfsp`, `dashmap`, `parking_lot` |
| **桌面角标扩展** (`modules/cowlink_overlay`) | **原生底座**：基于 `IShellIconOverlayIdentifier` 的零侵入 Explorer 左下角 `>_` 徽章 COM DLL（内嵌图标与 1.5s TTL 缓存） | [`modules/cowlink_overlay/`](file:///e:/a8-devtools/modules/cowlink_overlay/) | `cowlink_overlay.dll` | `windows`, `serde_json` |
| **心智治理与双宿主插件** (`plugins/a8-agent-mind`) | **双宿主智能体工程治理插件**：面向 Antigravity 与 DeepSeek Harness（DSH）两个并列一等宿主，两侧共用同一份 `skills/` 与 `rules/` 真源，各有宿主适配层。**Antigravity 侧**是原生插件（`plugin.json` / `hooks.json` / `config.json`）：`hooks/stop_lint.py` 在回合 `Stop` 后自动执行轻量确定性 Lint，`agents/` 提供 `arch-judge`、`docs-sync` 与 `dsh-reviewer` 子代理；内置 12 个核心技能（2 自动内功 `a8-workflow`、`a8-ui-design`；10 手动大招 `/a8-prompt`、`/a8-brain`、`/a8-statechart`、`/a8-herdr`、`/a8-judge`、`/a8-dsh-review`、`/a8-ui-verify`、`/a8-trace`、`/a8-commit`、`/a8-improve`，职责见常青文档）；共享规则 `rules/mind-rules.md` 与 `rules/TOKENS.md`；配合夜间 20:00 `scan_docs_sync.mjs` / `docs-sync` 常青全量梳理与 Sidecar 看板。**DSH 侧**是 `dsh/` bundle：`a8-skill-root` 注册共享技能编目（正文按需加载），`a8-mind` 直读同一份规则真源作为规则提示段 `a8-mind-rules`，并把本机 `repos.md` 注册为独立的全局仓库索引段 `a8-repo-map`（order 151，每次组装读取原文但不改文件，剥离开头旧标题/引用说明后注入运行时规范头、绝对路径与已登记条目；默认 `repoMapMaxBytes: 12000`，缺失或剥后无正文告警不抛、超限只保留完整地图行且不影响规则；共享规则另含 Antigravity 未注入时回退读插件根 `repos.md`，其运行面未实测；隔离真实 DSH 复验已通过，live GUI 新会话未执行）；`a8-swarm` Agent preset（显示名“蜂群模式”，只在 DSH 生效）、`a8-swarm-worker`（蜂群执行者）worker preset 与 `a8-swarm-runtime` 提供蜂群模式：Lead 是常驻、非阻塞、事件驱动的 Coordinator，只负责拆解、建共享任务、派单、审阅、集成与最终验收；Lead 用 `subagent` 派发的 worker 默认进入独立 worker preset，使用精简的 worker persona 与工具集（不含嵌套委派、Goal、workflow、ask-user、interrupt 工具），不再挂 `subagent_fork`；默认关闭的可选 `A8_SWARM_WORKTREE=1` 可启用 `a8-swarm-worktree` 实验 worktree 行与 Lead 的 `enter_worktree`/`exit_worktree`（需现代 Git/可用 node，Windows `workspace-write` 可能受 ACL 限制；真实 DSH E2E 用 GitHub Desktop Git 2.47.3 + `danger-full-access` 通过）；派完工就结束本轮，由用户新消息、worker 完成通知或调度巡检唤醒，不调用 `wait_agent` 空等或轮询；用户中途可动态加派独立 worker、按 `blocked_by` 挂起依赖，并按代价选择消息注入、中断后重发或放弃旧 worker 重开干净 worker；普通问答/只读调查与单点低风险小修走轻量派单（1 个 worker，小修 1–2 个，不建 Team 任务板与 Goal），只有多个独立交付物或中高风险并行任务才建 Team 任务板；团队按职责长期保有 7–15 个稳定角色（花名册人数与 2–4 路并发分开），派工前先 `list_agents`，同一职责的后续任务一律 `send_message` 复用原角色（inactive 冷唤醒保留上下文与做错的经验教训），只有新职责才 `subagent` 新建稳定职责名角色，不按问题换人、不为了人数扩编；`SwarmTeamGuard` 以 `maxTeamMembers`（默认 15）硬拒超限新建（仅 `source='startup'` 检查，`resume` 不拦截，保证上限内仍可唤醒已有角色）；中高风险或需独立复现时成对创建实现任务与独立验证任务（验证者非实现者，只写测试/报告/隔离环境），文档同步与只读风险审查按需加，不默认全配；Goal 只给长期多阶段、预计跨多个自动 Goal Round 的任务。`a8-swarm-runtime` 为蜂群根会话自动开关 Team；停滞看门狗与调度巡检并列常驻、共用 `tickMs`（默认 15 秒）与同一份容量计数：看门狗在 worker 停滞或超时后调用原生中断，成功时由 DSH 自身的 stopped 完成通知唤醒 Lead（不重复通知）；连续 3 次中断失败进入 `interrupt_failed` 时额外投递 `a8-swarm-watchdog` 失败提醒（running 用 `inject`，idle 用 `followup`）；调度巡检对所有 live 且仍在推进的 `a8-swarm` 根生效（根 running，或根在事件之间 idle 但仍有实际运行中 worker；不依赖 Goal，不扩展到 Standard）；巡检按 `ctx.agents.list()` 中 `status='running'` 且 `rootOf(child)===root` 的子代理数计数，不把 idle 驻留/被中断占用的槽位当成运行中，容量上限仍取 `capacityOf(root).limit`。并行目标为 `min(minActiveWorkers, capacity.limit)`（默认阈值 4），实际运行中 worker 低于目标持续 `underuseMs`（默认 120 秒）后只提醒 Lead（根 running 用 `root.inject` 写入下一步，根 idle 用 `root.followup` 启动新回合并唤醒），此后每 `nudgeCooldownMs`（默认 180 秒）可重复提醒并按次数升级：首次要求先判断能否再拆、能拆就派工补位、确不可拆写明具体 `blocked_by`/独占写资源/真实串行依赖；第 2 次指出并行度未恢复，禁止把诊断/验证/文档全压给一个 worker 或由 Lead 接管实现；第 3 次起要求下一条回复先给出并行决策。恢复达标、根 idle 且无运行中 worker、被清理或切离 preset 即清零重新计数；巡检不自动建任务、不启动 worker，也不改 Team 模式。真实多会话端到端尚未验证；看门狗与巡检是监督资源，不计入交付并行度。DSH 侧不挂回合级 Stop Hook，`agents/*.md` 子代理与 Sidecar 看板尚未移植。 | [`plugins/a8-agent-mind/`](file:///e:/a8-devtools/plugins/a8-agent-mind/) | `a8-agent-mind`（Antigravity 原生插件）+ `@a8/dsh-agent-mind`（DSH bundle） | `Antigravity`, `DeepSeek Harness`, `Google Decisions API`, `Herdr GUI`, `Generative UI`, `Node.js` |
| **统一脚本与门禁** (`scripts/` & 根目录) | WinFsp 静默安装、一键发布打包 (`release.mjs` / `release.bat`)、多模式启动脚本及 `scripts/lints/` 机械防线 | [`scripts/`](file:///e:/a8-devtools/scripts/), [`start.bat`](file:///e:/a8-devtools/start.bat), [`release.bat`](file:///e:/a8-devtools/release.bat) | 启动、打包与机械检查脚本 | Win32 / Node.js ESM / Python 标库 |

---

## 三、核心常青文档索引表 (Evergreen Docs Index)

> **双层渐进式文档与术语表规范**：常青文档与工作记录共用 [项目术语表 (`docs/glossary.md`)](docs/glossary.md)（不在术语表中的非通用概念，要么补入术语表、要么用普通话直接写清）。根目录 `AGENTS.md` 与 `rules/*.md` 属于常驻 Rule（严控 `<= 20,000 B` 防 Antigravity `24 KB` 截断）；下方 `docs/` 内的根级契约（`docs/glossary.md`、`docs/verify.md`）、常青文档（`docs/evergreen/`）与工作记录（`docs/records/`）均属渐进按需加载，不设 20 KB 体积限制。

| 文档路径 | 类型 | 域/模块 | 关联源码 | 核心用途 |
| :--- | :--- | :--- | :--- | :--- |
| [项目术语表](docs/glossary.md) | GLOSSARY | 全仓共享术语 | 全仓库 | 常青文档与工作记录共用的项目专有概念普通话定义（写文档前先对齐） |
| [验证地图](docs/verify.md) | VERIFY | 真实验证路由 | `scripts/`, `modules/`, `plugins/a8-agent-mind/` | 改动模块→必跑验证面路由、D1~D6 实机执行卡物理判据与本地环境盲区清单 |
| [AI-研发工作流可视化指南.html](docs/evergreen/AI-研发工作流可视化指南.html) | VISUAL | 可视化总览 | `plugins/a8-agent-mind/`, `docs/` | 面向使用者的纯矢量图解指南：6 步双泳道、场景分流、9 大核心技能矩阵、快慢双轨与 5 级防错阶梯 |
| [平台架构与存储引擎](docs/evergreen/platform-and-storage.md) | EVERGREEN | 存储与桌面集成 | `Cargo.toml`, `modules/cowfs/`, `modules/cowlink_overlay/` | Cargo Workspace 单向分层、`.cowdiff` 存储与状态机、零重入与 `bindflt` 角标契约 |
| [桌面工作台与网速引擎](docs/evergreen/desktop-tray-and-settings.md) | EVERGREEN | 桌面工作台 | `modules/devtools/src/main.rs`, `modules/devtools/src/net_speed.rs`, `modules/devtools/src/taskbar_window.rs`, `modules/devtools/src/hotkey.rs`, `modules/devtools/src/shot.rs`, `modules/devtools/src/diag.rs`, `modules/devtools/src/settings.rs`, `modules/devtools/src/sidecar.rs` | Win32 零黑窗、单实例唤醒、网速采集、Win11 UIA 网速条、`Ctrl+Alt+A` 多屏冻结截图、诊断日志与开机自启设置 |
| [三端看板与研发工作流](docs/evergreen/dashboard-and-workflows.md) | EVERGREEN | 工作台与插件看板 | `modules/devtools/web/`, `modules/devtools/ui/`, `modules/devtools/src/agent_mind.rs`, `modules/devtools/src/brain_wiki.rs`, `modules/devtools/src/drift_log.rs`, `modules/devtools/src/sidecar.rs`, `plugins/a8-agent-mind/sidecars/panel/main.mjs`, `plugins/a8-agent-mind/sidecars/panel/drift_log.mjs` | 三端同源 IIFE 构建与防白屏不变量、Origin/Token 边界、代码审核、知识大脑、上下文漂移看板与 Grok 提案联动 |
| [A8 Agent Mind 治理与插件](docs/evergreen/agent-mind-governance.md) | EVERGREEN | 插件与治理 | `plugins/a8-agent-mind/`, `scripts/lints/` | 共享技能与规则真源、Antigravity 原生插件（hooks / agents / 看板）与 DSH bundle（技能注册、常驻规则与独立 `a8-repo-map` 全局仓库索引注入）、`a8-swarm` preset / 看门狗 / 按需派单与并行巡检口径、5 级防线阶梯、`a8-workflow`、`/a8-commit` 提交前强制红线与文档闸门、夜间 20:00 `scan_docs_sync.mjs` / `docs-sync`、DSH 与仓库门禁 |

---

## 四、开发与质量交付红线 (Gatekeeper Constraints)

1. **零黑窗原则 (Zero Console Flashing)**：
   - 严禁调用 `cmd.exe`、`powershell.exe`、`sc.exe`、`taskkill.exe` 探测或关闭进程；
   - 全链路采用原生 Win32 API（`windows` crate）或 `CREATE_NO_WINDOW`（`0x08000000`）执行后台工具调用。
2. **多模块强隔离与自闭环原则**：
   - `modules/cowfs` 必须保持无 GUI 依赖（纯系统内核），可独立测试与 CLI 分发；
   - `modules/devtools` 作为消费层只通过 `cowfs` 公开接口协同，严禁反向污染。
3. **驱动隔离与死锁免疫原则 (Zero Re-entrancy)**：
   - 物理存储层（Upper/Lower）绝对不能位于虚拟挂载点（Mount Point）内部；
   - 虚拟文件系统必须在解析层与遍历层对 `.cowdiff` 和 `.cowlink` 执行根级静默过滤，禁止工作区透视自身增量。
4. **Mount Manager 挂载点不变量 (canonicalize 可用)**：
   - COW 工作区的 WinFsp 卷必须以 `\\.\` 形式挂载，并由管理员一次性 `cowfs service-setup` 写入 `HKLM\SOFTWARE\WOW6432Node\WinFsp\MountUseMountmgrFromFSD = 1`；
   - 未登记 Mount Manager 时 `GetFinalPathNameByHandleW` 在该卷上失败，`canonicalize` / `realpath`（DSH、Rust、Go、Java 文件工具）在挂载点内全部不可用；`cowfs link` 必须前置拦截而不是静默退回 junction 挂载。
5. **双层文档、术语表与验证交卷门槛**：
   - **双层文档、验证地图与术语表**：普通小改靠单测与行内注释；重大变更写 `docs/records/` 后直接在当前上下文顺手轻更新 `docs/evergreen/`、`docs/verify.md` 与 `AGENTS.md`（勿额外起 `docs-sync` 子代理），全量对齐交由每晚 20:00 定时任务梳理补齐（`docs/` 根目录仅允许 `glossary.md` 与 `verify.md`）；文档写作遵循术语表二选一原则（不在 [`docs/glossary.md`](docs/glossary.md) 中的非通用概念，要么补入术语表并用普通话讲清，要么在正文直接用普通话解释）；
   - **真实验证面路由（禁止假绿交卷）**：严禁仅凭 `cargo check`、Vite 开发模式或 Mock 测试绿灯宣布完成；改动对应模块须对照 [验证地图](docs/verify.md) 跑通 D1~D6 对应真实运行表面并附第一现场实证；
   - **Rust 门禁**：`cargo test --workspace` 与 `cargo check --workspace` 全绿；
   - **前端与结构门禁**：`modules/devtools/web` 执行 `yarn run build`（`tsc -b && vite build`）；仓库静态结构与文档门禁由插件 `Stop` Hook 与 `/a8-commit` 自动执行（完整验证面见 [docs/verify.md](docs/verify.md)）。
