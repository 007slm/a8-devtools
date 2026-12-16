# a8-devtools 仓库大地图与全局文档索引 (AGENTS.md)

> **系统定位**：a8-devtools 是独立开源项目，主线和当前维护重点是 DeepSeek Harness（DSH）集成与智能体工程治理，不是 DeepSeek 官方产品，也没有官方背书。主线在 [`plugins/a8-agent-mind`](plugins/a8-agent-mind/)：通过 DSH bundle 提供共享技能编目与常驻规则，提供只在 DSH 生效的“蜂群模式”（`a8-swarm` Agent preset）及其 runtime（自动开关 Team、看门狗与调度巡检）；同一份技能与规则真源也供 Antigravity 使用。
> **保留的配套层**：Windows 桌面工作台、WinFsp 写时复制文件系统（`cowfs`）、Explorer 角标（`cowlink_overlay`）以及 Hosts 维护、环境诊断仍在仓库中维护，可独立使用，但不再作为项目第一定位。
> **两级查找与渐进式加载准则**：查找模块、代码或文档时，先查本仓 `AGENTS.md`、共享 [项目术语表](docs/glossary.md) 与 [验证地图](docs/verify.md)，并按需阅读命中的 `docs/evergreen/` 常青文档（仅在深挖历史背景或排障细节时顺回链打开 `docs/records/`）；跨仓库资源请查全局仓库地图（[`plugins/a8-agent-mind/repos.md`](file:///e:/a8-devtools/plugins/a8-agent-mind/repos.md) / `%USERPROFILE%/.gemini/config/plugins/a8-agent-mind/repos.md`）。

---

## 一、系统架构大地图 (Architecture Map)

```mermaid
flowchart LR
    subgraph Mind["主线 · plugins/a8-agent-mind · DSH bundle 与共享治理"]
        Bundle["dsh/ bundle<br/>a8-skill-root 共享技能编目 · a8-mind 常驻规则真源"]
        Swarm["a8-swarm Agent preset（蜂群模式）<br/>Lead 职责与工作方式 · 使用原生 Team 任务板 / subagent / Goal"]
        Runtime["a8-swarm-runtime<br/>自动开关 Team · 看门狗请求中断 · 调度巡检只提醒"]
        Gate["a8-* 治理技能与脚本<br/>a8-commit 闸门 · judge_router.py / arch-judge · scan_docs_sync.mjs 文档梳理"]
        Bundle --> Swarm
        Swarm -.->|蜂群根会话| Runtime
        Bundle --> Gate
    end

    subgraph DevTools["配套层 · modules/devtools · Windows 桌面工作台"]
        UI["ui/ (IIFE 单包)<br/>桌面端 / :18765 / Sidecar"]
        TauriCore["src/main.rs & sidecar.rs<br/>IPC + 进程内看板"]
        TrayEngine["net_speed.rs & taskbar_window.rs<br/>托盘位图 & Win11 UIA 网速条"]
    end

    subgraph CowFS["配套层 · modules/cowfs & cowlink_overlay"]
        WinFsp["cowfs.exe & libcowfs<br/>WinFsp / bindflt 直通"]
        State["LayerState & CopyUp<br/>读写分层解析与隐藏"]
        Overlay["cowlink_overlay.dll<br/>Explorer 角标扩展"]
    end

    UI -->|IPC / HTTP| TauriCore
    TauriCore -->|CLI / API| WinFsp
    WinFsp --> State
    WinFsp -.->|meta.json| Overlay
    Gate -->|rules & lints| DevTools
```

---

## 二、模块划分与代码映射 (Modules & Mapping)

| 模块名称 | 职责定位 | 源码目录 | 核心产物 | 依赖与特性 |
| :--- | :--- | :--- | :--- | :--- |
| **心智治理与 DSH 蜂群插件** (`plugins/a8-agent-mind`) | **主线**：面向 DeepSeek Harness（DSH）的智能体工程治理插件，同时与 Antigravity 共用技能和规则真源。`dsh/` bundle 以 `a8-skill-root` 注册共享技能编目（研发工作流、UI 设计与验证、状态机检验、提交闸门 `a8-commit` / `a8-judge` / `a8-dsh-review`、复盘 `a8-improve` 等），以 `a8-mind` 直读 `rules/mind-rules.md` 与 `rules/TOKENS.md` 作为常驻规则。`a8-swarm` Agent preset（显示名“蜂群模式”，只在 DSH 生效）定义 Lead 的职责与工作方式，使用 DSH 原生 Team 任务板、subagent 与 Goal 组队和验收。`a8-swarm-runtime` 为蜂群根会话自动开关 Team 模式，监测并对停滞或超时的 worker 请求中断；调度巡检仅对运行中蜂群根会话的 active 且 armed 的 goal 生效，活跃 worker 持续低于并行目标（目标默认 4 且不超过容量上限）达默认 2 分钟时向 Lead 注入补位提醒，不自动创建任务或启动 worker。插件还提供夜间 20:00 文档梳理的脚本与模板（`scan_docs_sync.mjs` / `docs-sync`）及 Sidecar 看板；DSH 侧不挂回合级 Stop Hook，`agents/*.md` 子代理与看板尚未移植。 | [`plugins/a8-agent-mind/`](file:///e:/a8-devtools/plugins/a8-agent-mind/) | `@a8/dsh-agent-mind`（DSH bundle）+ `a8-agent-mind`（Antigravity 插件） | `DeepSeek Harness`, `Antigravity`, `Google Decisions API`, `Herdr GUI`, `Node.js` |
| **工作台主程序** (`modules/devtools`) | Tauri 2.0 桌面工作台、任务栏透明网速条、全局快捷键 `Ctrl+Alt+A` 多屏冻结截图与标注、Hosts 维护、Doctor 诊断、进程内 `:18765` 看板、Git 代码审核与 Grok 提案联动 | [`modules/devtools/`](file:///e:/a8-devtools/modules/devtools/) | `a8-devtools.exe` | `tauri = "2"`, `rfd`, `arboard`, `image`, `cowfs`, `windows` |
| **写时复制文件系统** (`modules/cowfs`) | WinFsp 虚拟驱动、COW 状态机、原子 Copy-Up、源内 `.cowdiff` 自完整存储、`bindflt` 纯直通与服务自检 | [`modules/cowfs/`](file:///e:/a8-devtools/modules/cowfs/) | `cowfs.exe` & `libcowfs` | `winfsp`, `dashmap`, `parking_lot` |
| **桌面角标扩展** (`modules/cowlink_overlay`) | 基于 `IShellIconOverlayIdentifier` 的零侵入 Explorer 左下角 `>_` 徽章 COM DLL（内嵌图标与 1.5s TTL 缓存） | [`modules/cowlink_overlay/`](file:///e:/a8-devtools/modules/cowlink_overlay/) | `cowlink_overlay.dll` | `windows`, `serde_json` |
| **统一脚本与门禁** (`scripts/` & 根目录) | WinFsp 静默安装、一键发布打包 (`release.mjs` / `release.bat`)、多模式启动脚本及 `scripts/lints/` 机械防线 | [`scripts/`](file:///e:/a8-devtools/scripts/), [`start.bat`](file:///e:/a8-devtools/start.bat), [`release.bat`](file:///e:/a8-devtools/release.bat) | 启动、打包与机械检查脚本 | Win32 / Node.js ESM / Python 标库 |

---

## 三、核心常青文档索引表 (Evergreen Docs Index)

> **双层渐进式文档与术语表规范**：常青文档与工作记录共用 [项目术语表 (`docs/glossary.md`)](docs/glossary.md)（不在术语表中的非通用概念，要么补入术语表、要么用普通话直接写清）。根目录 `AGENTS.md` 与 `rules/*.md` 属于常驻 Rule（严控 `<= 20,000 B` 防 Antigravity `24 KB` 截断）；下方 `docs/` 内的根级契约（`docs/glossary.md`、`docs/verify.md`）、常青文档（`docs/evergreen/`）与工作记录（`docs/records/`）均属渐进按需加载，不设 20 KB 体积限制。

| 文档路径 | 类型 | 域/模块 | 关联源码 | 核心用途 |
| :--- | :--- | :--- | :--- | :--- |
| [项目术语表](docs/glossary.md) | GLOSSARY | 全仓共享术语 | 全仓库 | 常青文档与工作记录共用的项目专有概念普通话定义（写文档前先对齐） |
| [验证地图](docs/verify.md) | VERIFY | 真实验证路由 | `scripts/`, `modules/`, `plugins/a8-agent-mind/` | 改动模块→必跑验证面路由、D1~D6 实机执行卡物理判据与本地环境盲区清单 |
| [A8 Agent Mind 治理与插件](docs/evergreen/agent-mind-governance.md) | EVERGREEN | 插件与治理（主线） | `plugins/a8-agent-mind/`, `scripts/lints/` | 共享技能与规则真源、DSH bundle（技能注册与常驻规则）、`a8-swarm` preset / 看门狗 / 调度巡检、5 级防线阶梯、`/a8-commit` 提交前强制红线与文档闸门、夜间 20:00 `scan_docs_sync.mjs` / `docs-sync` |
| [AI-研发工作流可视化指南.html](docs/evergreen/AI-研发工作流可视化指南.html) | VISUAL | 可视化总览 | `plugins/a8-agent-mind/`, `docs/` | 面向使用者的纯矢量图解指南：6 步双泳道、场景分流、9 大核心技能矩阵、快慢双轨与 5 级防错阶梯 |
| [平台架构与存储引擎](docs/evergreen/platform-and-storage.md) | EVERGREEN | 存储与桌面集成 | `Cargo.toml`, `modules/cowfs/`, `modules/cowlink_overlay/` | Cargo Workspace 单向分层、`.cowdiff` 存储与状态机、零重入与 `bindflt` 角标契约 |
| [桌面工作台与网速引擎](docs/evergreen/desktop-tray-and-settings.md) | EVERGREEN | 桌面工作台 | `modules/devtools/src/main.rs`, `modules/devtools/src/net_speed.rs`, `modules/devtools/src/taskbar_window.rs`, `modules/devtools/src/hotkey.rs`, `modules/devtools/src/shot.rs`, `modules/devtools/src/diag.rs`, `modules/devtools/src/settings.rs`, `modules/devtools/src/sidecar.rs` | Win32 零黑窗、单实例唤醒、网速采集、Win11 UIA 网速条、`Ctrl+Alt+A` 多屏冻结截图、诊断日志与开机自启设置 |
| [三端看板与研发工作流](docs/evergreen/dashboard-and-workflows.md) | EVERGREEN | 工作台与插件看板 | `modules/devtools/web/`, `modules/devtools/ui/`, `modules/devtools/src/agent_mind.rs`, `modules/devtools/src/brain_wiki.rs`, `modules/devtools/src/drift_log.rs`, `modules/devtools/src/sidecar.rs`, `plugins/a8-agent-mind/sidecars/panel/main.mjs`, `plugins/a8-agent-mind/sidecars/panel/drift_log.mjs` | 三端同源 IIFE 构建与防白屏不变量、Origin/Token 边界、代码审核、知识大脑、上下文漂移看板与 Grok 提案联动 |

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
   - **前端与结构门禁**：`modules/devtools/web` 执行 `npm run build`（`tsc -b && vite build`）；仓库静态结构与文档门禁由插件 `Stop` Hook 与 `/a8-commit` 自动执行（完整验证面见 [docs/verify.md](docs/verify.md)）。
