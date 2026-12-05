<div align="center">

# a8-devtools

**给 AI 编码用的 Windows 研发辅助系统：上下文 · 约束 · 隔离 · 审查 · 沉淀**

[![Rust](https://img.shields.io/badge/Rust-2024-DEA584.svg?style=flat-square&logo=rust)](https://www.rust-lang.org/) [![Tauri](https://img.shields.io/badge/GUI-Tauri%202.0-FFC131.svg?style=flat-square&logo=tauri)](https://tauri.app/) [![React](https://img.shields.io/badge/Web-React%20%2B%20Tailwind%20v4-61DAFB.svg?style=flat-square&logo=react)](https://react.dev/) [![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Filesystem](https://img.shields.io/badge/VFS-WinFsp%20%2F%20BindFlt-success.svg?style=flat-square&logo=files)](https://winfsp.dev/) [![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>它不是补全工具，是一套工程约束系统</b><br/>
  一个 Cargo Workspace 交付 <code>a8-devtools.exe</code> 工作台、<code>cowfs.exe</code> 写时复制文件系统、<code>cowlink_overlay.dll</code> 资源管理器角标，<br/>
  外加 <code>a8-agent-mind</code> 治理插件：同一份规则与技能同时跑在 Antigravity 与 DeepSeek Harness。
</p>

[闭环](#-一条闭环) • [界面速览](#-界面速览) • [开工前](#1-开工前) • [编码中](#2-编码中) • [收工前](#3-收工前) • [收工后](#4-收工后) • [效率工具](#-日常效率工具箱) • [快速开始](#-快速开始)

</div>

---

## 🎯 这是什么

AI 编码真正的瓶颈不是模型能力，而是四件事没人管：**它不知道仓库全貌、不受工程约束、不敢放心试错、写完也不会沉淀**。这套系统的设计目标就是把这四件事变成一条可执行的流水线。

| AI 开发的断点 | 典型表现 | 这套系统的回答 | 阶段 |
| :--- | :--- | :--- | :---: |
| **不知道全局** | 只看到当前文件，跨仓依赖、文档位置靠人现场解释 | **项目地图**：仓库总表 + 跨仓依赖 + 仓库档案，按需下钻而不是全塞上下文 | ① |
| **没有约束** | 红线写在人脑里，换个会话就忘；规则、检查、判定混成一锅 | **Agent Mind**：常驻规则 + 11 个技能 + Rule / Lint / Decision 三线分离 | ①③ |
| **不敢试错** | 整仓拷贝几个 GB、污染源仓、C 盘被构建产物写爆 | **CowFS**：秒级派生虚拟工作区，0 拷贝、删除可回滚、源仓零污染 | ② |
| **不会沉淀** | 决策、踩坑、文档一次性，下次重来 | **提交闸门 + 双层文档 + 知识大脑 + 夜间梳理**：每次开发都往资产里加一笔 | ③④ |
| **只在单个 IDE 生效** | 在 Antigravity 调好的规则，换 DSH 又要重配 | **双宿主插件**：同一份技能与红线，两个宿主共用真源 | ① |

**组合拳（一条流水线，不是一堆工具）：**

`项目地图` → `规则注入` → `写时复制沙箱` → `机械 Lint` → `语义裁决` → `提交闸门` → `双层文档` → `知识大脑 / 每日提案` → `漂移与遥测` → 回到规则

---

## 📸 界面速览

> 界面为真实运行截图（`a8-devtools` v0.1.0）；为避免泄露本机仓库信息，截图中的仓库名与路径使用演示数据。点击图片可放大。

![项目地图](assets/screenshots/repo-map.png)

<sub>**项目地图**（演示数据）：5 个仓库的生态位、Git 状态、README 与治理文档计数一屏总览</sub>

| **虚拟镜像映射**<br/><sub>演示数据：BindFlt 直通、双引擎状态与实时节省空间统计</sub> | **提交前代码审核**<br/><sub>Split / Unified Diff、行级批注与 Markdown 反馈导出</sub> |
| :---: | :---: |
| ![虚拟镜像映射](assets/screenshots/workspaces.png) | ![提交前代码审核](assets/screenshots/code-review.png) |

| **每日 AI 提案**<br/><sub>Grok 日报提炼、四态流转与一键回 IDE 推进</sub> | **桌面设置**<br/><sub>任务栏网速条、开机自启、远控红带与进程名单</sub> |
| :---: | :---: |
| ![每日 AI 提案](assets/screenshots/proposals.png) | ![桌面设置](assets/screenshots/settings.png) |

---

## 🔁 一条闭环

```mermaid
flowchart TB
    subgraph Pre["① 开工前 · 装上下文"]
        Map["项目地图<br/>repos.md + relations.md"]
        Rule["Agent Mind 规则<br/>红线 + 场景工作流"]
        Wiki["知识大脑<br/>LLM Wiki"]
        Prop["每日提案<br/>Grok 日报"]
    end

    subgraph Work["② 编码中 · 隔离执行"]
        Cow["CowFS 工作区<br/>秒级派生 / 0 拷贝"]
        Host["双宿主<br/>Antigravity / DSH"]
    end

    subgraph Gate["③ 收工前 · 机器审查"]
        Lint["机械 Lint<br/>0 Token"]
        Judge["语义裁决<br/>Decisions API + arch-judge"]
        Commit["提交闸门<br/>/a8-commit"]
    end

    subgraph Post["④ 收工后 · 沉淀反馈"]
        Docs["工作记录 / 常青文档"]
        Night["夜间 20:00 梳理"]
        Drift["漂移哨兵"]
        Metrics["遥测趋势"]
    end

    Map --> Rule
    Wiki --> Rule
    Prop --> Rule
    Rule --> Cow
    Cow --> Host
    Host --> Lint
    Lint --> Judge
    Judge --> Commit
    Commit --> Docs
    Docs --> Night
    Night --> Drift
    Night --> Metrics
    Drift --> Rule
    Metrics --> Rule
```

| 阶段 | 你只需要 | 系统自动 / 半自动完成 | 留下什么 |
| :--- | :--- | :--- | :--- |
| **① 开工前** | 说清要做什么 | 读地图定位仓库、注入红线、调取 Wiki 与提案、拆解任务路线 | 任务路线 + 约束上下文 |
| **② 编码中** | 改代码 | 秒级派生工作区、隔离差异、技能直通 | 独立工作区 + 可回滚 diff |
| **③ 收工前** | 说"提交" | 机械 Lint → Decisions API 初筛 → 高危面 arch-judge → 文档收口 | 审查结论 + 原子 commit |
| **④ 收工后** | 不用管 | 夜间全量梳理、遥测趋势、漂移队列 | 常青文档 + 规则库 + 知识页 |

**一块看板贯穿四个阶段**：同一份前端产物跑在桌面端、`:18765` 进程内网页与 `:18766` IDE 侧栏，心智治理、项目地图、每日提案、知识大脑、代码审核、漂移与可观测都在里面，三个入口不维护三套页面。

---

## 1. 开工前

**把正确的上下文装进 AI。**

AI 的第一大浪费是"重新解释项目"。开工前要回答三个问题：这是哪个仓、有什么规矩、以前踩过什么坑。

### 项目地图：多项目开发的单一事实源

多仓库并行时，靠聊天记录同步拓扑迟早失真。项目地图把"有哪些仓库、各自什么角色、谁依赖谁、文档在哪"固化成可查询的事实。

| 文件 | 作用 |
| :--- | :--- |
| `repos.md` | 宿主机全量仓库总表：仓库代号、物理绝对路径、生态位（`CORE` / `TOOLING` / `TEST-BED` / `REFERENCE`）、一句话定位、详情下钻链接 |
| `repos/<slug>.md` | 仓库详情卡：职责边界、核心模块、关键质量门禁、与外部仓库的协作关系 |
| `repos/relations.md` | 跨仓依赖关系：服务调用、共享插件真源、部署耦合方向（仅在跨仓联调时按需读取） |

- **卡片即拓扑**：看板里每个仓库一张卡，直接看到生态位、`无 Git` 告警、`README` / `术语表` / `验证地图` / `常青 N` / `docs N` 角标与物理路径；
- **点卡下钻**：进仓详情是 `主页 README → 常青文档 → docs 文档` 三段导航，右侧抽屉可编辑该仓的「仓库地图档案」；
- **红线内置**：`TEST-BED`（测试靶场）在写操作上被显式拒绝，防止 AI 为了迁就本仓去改靶场源码；
- **渐进式披露**：日常单仓开发只读 `repos.md` 与当前仓 `AGENTS.md`；跨仓联调才下钻 `relations.md`。

### 规则注入：A8 Agent Mind 双宿主

`plugins/a8-agent-mind/` 不绑定单一 IDE：**同一份技能、规则与决策同时运行在 Antigravity 和 DeepSeek Harness（DSH）**，两边共用一套真源。

| 宿主 | 接入方式 | 运行形态 |
| :--- | :--- | :--- |
| **Antigravity** | 插件目录：`plugin.json` / `hooks.json` / `skills/` / `agents/` / `mcp_config.json` | 技能直通 + Sidecar 看板（`:18766`）+ MCP 漂移哨兵 + 夜间梳理 |
| **DeepSeek Harness** | `dsh/` bundle（`@a8/dsh-agent-mind`，`cordis.patch.yml` 两行） | 注册 11 个技能根 + 注入 `a8-mind-rules` 常驻红线段；不挂回合级 Stop Hook |

**三线分离，各司其职**：

- **Rule（提示词）**：`rules/mind-rules.md` / `.agents/rules/` 只写规范要求，不写检查脚本路径；
- **Lint（机械检查）**：`scripts/lints/` 在回合结束后静默执行，0 Token、违规直接回传改法；
- **Decision（语义判定）**：`*.decision.json` + `arch-judge`，只在提交前做跨文件架构裁决，不打扰日常编码。

上下文预算也受契约约束：`TOKENS.md` 固化 5 条节流规则（先搜后读、局部送审、日志降噪、子代理分层、按可验证单元推进）。

### 知识大脑与每日提案

- **知识大脑（A8 Brain）**：`wiki/` 下按 `raw/`（随手记收件箱）+ `pages/`（互链知识页）+ `index.md` / `log.md` / `SCHEMA.md` 组织；支持 `[[slug]]` 双链、反向引用、断链与孤立页统计，`config.json` 的 `wiki_dir` 可改指向外部私有目录。
- **每日提案**：看板读取 `logs/grok-proposals/<YYYY-MM-DD>.md`，按 `pending / in_progress / adopted / dismissed` 四态流转；支持划词批注，一键"回到 Antigravity 推进"，把外部情报变成可执行任务。
- **调用方式**：`/a8-brain` 做头脑风暴、概念定名与素材整理；`a8-workflow` 会把跨仓任务先落到地图定位，再只下钻需要的那一个仓库。

### 上下文漂移哨兵

编码过程中如果发现文档与规则冲突、或某条规范已经过时，不需要打断主线去记 TODO：MCP 工具 `a8-agent-mind-drift` 只暴露 `report_inconsistency(conflict | stale)`，静默追加到 `context_drift.jsonl`；看板「上下文漂移」集中核对、流转状态、一键回 IDE 修复，夜间梳理也会消费这份队列。

---

## 2. 编码中

**在写时复制沙箱里大胆试错。**

AI 敢不敢放开改，取决于改坏了的代价。CowFS 把"整仓拷贝"换成"秒级派生一个隔离工作区"。

### CowFS 写时复制工作区

- **秒级派生，初始占用接近 0**：无论源仓库多大，新建工作区只写元数据；真正改文件时才触发 Copy-Up。
- **源内自完整 `.cowdiff`**：差异物理存放在源目录内的 `.cowdiff/<slug>_<8位hex>/`，支持单源派生多个工作区；差异与源码同盘同速，系统盘只放轻量索引。
- **删除标记（Whiteout）**：工作区删除源文件时，只在差异层生成 `.cow_deleted.<文件名>`，原始源码零污染，卸载重挂后状态完整保留。
- **零重入死锁**：物理存储层绝不位于虚拟挂载点内部；路径解析与目录遍历层对 `.cowdiff` / `.cowlink` 做根级静默过滤，工作区里的 IDE、Git、构建工具永远看不到自己的增量。
- **两种挂载模式**：默认 WinFsp 用户态 COW（读写分层合并、支持差异统计与回滚）；`--direct` 走 BindFlt 内核直通（双向直连、呈现纯正物理目录）。
- **磁盘收益**：多个工作区共享同一份源码，磁盘增量只等于每个工作区真正改过的文件；看板「虚拟镜像映射」实时统计累计节省空间。
- **组合价值**：**地图管拓扑，CowFS 管隔离**。地图登记的物理路径不变，每个仓库都能再派生多个工作区并行试改，互不污染。

### 场景工作流与技能矩阵

`a8-workflow` 是自动内功，按任务类型分流到 5 条路线：只读分析、缺陷根治、性能排障、新功能、长任务；1～2 行小改免开。11 个技能按阶段分布如下：

| 技能 | 阶段 | 作用 |
| :--- | :--- | :--- |
| `a8-workflow` | 全程（自动） | 研发主线总控与场景分流 |
| `a8-ui-design` | 编码（自动） | 界面设计规范：企业级秩序、极简边线 |
| `/a8-prompt` | 开工前 | 提示词深化重写，答完专家四问即停，严禁改码 |
| `/a8-brain` | 开工 / 收工 | 知识大脑头脑风暴、概念定名、素材整理与体检 |
| `/a8-statechart` | 编码 | 零依赖 Node.js BFS 穷举状态机，检出安全违例、死锁与陷阱 |
| `/a8-judge` | 收工前 | 架构红线语义裁决，通常嵌入 `/a8-commit` |
| `/a8-dsh-review` | 收工前 | DSH 无头终审，`dsh-reviewer` 有界收敛（硬上限 3 轮） |
| `/a8-ui-verify` | 收工前 | 真实浏览器端到端界面验证，截图留证 |
| `/a8-trace` | 全程 | 导出开发决策 TSV 账本：分叉、否决方案、证据锚点、未覆盖风险 |
| `/a8-commit` | 收工前 | 提交前强制闸门 + 中文 Conventional Commits |
| `/a8-improve` | 收工后 | 复盘纠偏信号，规则库去重清理，优先升格为机器检查 |

---

## 3. 收工前

**先让机器审一遍。**

人最容易在"写完了"的时候放松。这一阶段把机械错误和架构错误分开拦。

### 机械 Lint：0 Token 的确定性防线

仓库自带 4 道门禁：Antigravity 侧回合结束由轻量 Stop Hook 静默执行（纯问答/无改动直接放行，`continuationActive` 防死循环）；DSH 侧不挂回合级 Hook，统一归 `/a8-commit` 第 2 步兜底。

| 门禁 | 拦什么 |
| :--- | :--- |
| `check_swallowed_exceptions.mjs` | 空 `catch`、只打日志吞异常、无意义原样重抛 |
| `check_workspace_hygiene.mjs` | 规则/技能/Agent 清单超 `20 KB` 截断风险、规则 frontmatter 激活契约、`.ps1` 行数约束 |
| `check_work_records.mjs` | `docs/` 分域、记录命名、元数据头、失效横幅与 4 段骨架 |
| `check_plugin_agents.py` | `plugins/*/agents/*.md` 必须显式 `subagent: true` / `mainAgent: false` / 单行 `tools` |

### 语义裁决：Decisions API + arch-judge

机械检查管不到"这个改法会不会破坏全生命周期闭环"。提交前由 `judge_router.py` 提取 diff 特征、命中常青文档的红线摘要，按 4 个正交维度送 Google Gemini Decisions API（`gemini-decision-1`）做概率初筛：全生命周期与演进、单向分层与边界、并发与性能、实现卫生。告警或高危面再派 `arch-judge` 做跨文件语义终审。

- 只审后端架构面，前端 UI 与纯文档自动跳过；
- 整文件删除折叠成 1 行墓碑，避免 Diff 噪音；
- 平时不自动触发，只在 `/a8-commit` 第 3 步或显式 `/a8-judge` 时执行。

### 提交闸门：`/a8-commit`

```text
敏感文件拦截 → 编译与基础单测 + scripts/lints/ → judge_router → Decisions API → 按需 arch-judge
            → 文档收口（records/ 与 evergreen/） → 原子拆分 → 中文 Conventional Commits → push
```

- `fast`：仅跳过语义红线审查，敏感文件拦截与编译门禁仍强制执行；
- `nopush` / `onlycommit`：只本地提交不推送。

### 看板代码审核

提交前在「代码审核」页按文件审 Git 工作区与暂存区 Diff：`Split` / `Unified` 双视图、行内字符级高亮、按行/跨行批注、问题分类标记，最后一键组装 Markdown 审查反馈回传给 AI 闭环修复。

---

## 4. 收工后

**把一次性经验变成资产。**

如果一次开发结束就清空上下文，下一次还要重新踩坑。这一阶段负责把结果留下来。

### 双层文档：常青与工作记录

- **常青文档（`docs/evergreen/`）**：只保留当前生效的架构边界、状态机、共享契约与生死阈值，高频主读；
- **工作记录（`docs/records/`）**：`ADR` / `SPEC` / `BUG` 三类历史快照，重大决策才写；
- **共享根文档**：`docs/glossary.md` 管术语，`docs/verify.md` 管真实验证路由；`docs/` 根目录只允许这两篇；
- **体积门禁**：常青与规则文件严控 `20,000 B`，防止宿主按 24 KB 截断后 AI 只读到半截规范。

### 夜间慢轨：每晚 20:00 全量梳理

`scan_docs_sync.mjs` 动态扫描 `repos.md`，跳过测试靶场与无变更仓库，只对 `needs_review=true` 的仓库核验源码：修断链、补常青、标废旧记录、更新地图与术语表；写盘但不提交，水位落在 `nightly_docs_sync_state.json`。

### 复盘与知识沉淀

- `/a8-improve`：从主会话提取五维纠偏信号，优先把重复问题升格为机器检查，同时清理无效、冲突、重复的旧规则；
- `/a8-brain`：把开发中的判断与踩坑写进知识页，建立 `[[双链]]`，下次开工直接调取。

### 遥测与反馈

`harness_metrics.jsonl` 记录 Lint、文档闸门、自动学习与 Decisions API 调用，看板「可观测」给出 14 日趋势；长期 0 违规的检查器会被提示清理，避免规则库只增不减。

---

## 🧰 日常效率工具箱

与 AI 闭环解耦，但同样是 Windows 原生的硬功夫，主程序全程不弹命令行黑窗。

| 能力 | 一句话 | 关键点 |
| :--- | :--- | :--- |
| **任务栏网速条** | 贴通知区左侧的透明实时速率 | Win11 UIA 事件驱动停靠、静止期 0 次跨进程调用、全屏 1 秒自动隐身、拖拽锁定与右键复位 |
| **托盘双行位图** | 32×32 图标直接画上下行速率 | 内置 3×5 微点阵、5 秒采样、零字体依赖、隐入托盘即停止推送 |
| **多屏冻结截图** | `Ctrl+Alt+A` 冻结全部屏幕并标注 | 矩形 / 椭圆 / 箭头 / 画笔 / 马赛克 / 文字 + 6 色，双击复制、保存 PNG、`Esc` 退出 |
| **远控红带警示** | 检测到会议/远控进程时任务栏上沿流光红带 | 默认 `wemeetapp.exe` / `SunloginClient.exe` / `ToDesk.exe`，`WDA_EXCLUDEFROMCAPTURE` 本机可见、共享画面不可见 |
| **Hosts 维护** | 原生读写系统 hosts | 失败直接提示需要管理员权限，不经过外部命令 |
| **Doctor + 开机自启** | WinFsp / BindFlt 诊断与自启 | 注册表 `HKCU\...\Run\a8-devtools` 是唯一事实源 |
| **单实例唤醒** | 再次双击不会开第二个进程 | 命名互斥锁按桌面隔离，唤醒并置前已有窗口 |
| **Explorer 角标** | 活动工作区目录显示 `>_` 徽章 | `IShellIconOverlayIdentifier`、7 个前导空格抢占槽位、1.5 秒 TTL 缓存 |

---

## 🏛️ 系统架构

```mermaid
flowchart LR
    subgraph Desktop["桌面层"]
        Win["a8-devtools.exe<br/>Tauri 2 主窗"]
        Tray["任务栏网速条 / 托盘位图"]
        Shot["Ctrl+Alt+A 多屏截图"]
        Alert["远控红带警示"]
    end

    subgraph Storage["存储层"]
        Cow["cowfs.exe<br/>WinFsp COW"]
        Bind["bindflt 内核直通"]
        Ovl["cowlink_overlay.dll<br/>Explorer 角标"]
    end

    subgraph Web["三端同源看板"]
        UI["React + Tailwind 单包 IIFE"]
        P1[":18765 进程内看板"]
        P2[":18766 插件 Sidecar"]
    end

    subgraph Gov["治理层"]
        Plugin["a8-agent-mind<br/>11 技能 + 规则 + 决策"]
        RepoMap["项目地图<br/>repos.md + relations"]
        MCP["MCP 漂移哨兵"]
        Cron["每晚 20:00 文档梳理"]
    end

    Win --> Tray
    Win --> Shot
    Win --> Alert
    Win --> Cow
    Win --> Bind
    Cow --> Ovl
    UI --> Win
    UI --> P1
    UI --> P2
    Plugin --> P2
    Plugin --> RepoMap
    Plugin --> MCP
    Plugin --> Cron
```

**单向分层契约：**

```text
modules/devtools  ──调用公开接口──►  modules/cowfs  （严禁反向依赖 GUI 框架）
modules/cowlink_overlay            （只读工作区 meta.json，零侵入 Explorer）
Cargo Workspace 根托管 3 个成员，resolver = "2"
```

---

## 📦 快速开始

### 运行环境

| 依赖 | 要求 |
| :--- | :--- |
| 操作系统 | Windows 10 / 11 x64 |
| 文件系统驱动 | WinFsp 2.x（仓库 `scripts/` 内置 `winfsp-2.1.25156.msi` 与静默安装脚本） |
| 开发构建 | Rust 1.85+（edition 2024）、Node.js 18+（仅前端改动需要）、Python 3（仓库 Lint 需要） |

### 一键启动

```text
start_gui.vbs   # 推荐：静默无黑窗直接唤起工作台
start.bat       # 有 release 产物直接启动，否则先 cargo build --release
```

首次使用若提示驱动未就绪，在「系统设置 → 内核与驱动诊断」点一键安装即可。

### 源码构建

```powershell
git clone https://github.com/007slm/a8-devtools.git
cd a8-devtools

cargo build --release --workspace
cargo test --workspace

# 仅前端改动时重建 UI 产物（modules/devtools/ui 已入库，普通构建无需此步）
cd modules/devtools/web
npm install
npm run build
```

产物：`a8-devtools.exe`（工作台）、`cowfs.exe`（文件系统 + 服务）、`cowlink_overlay.dll`（角标）。

### 打包发布

```powershell
.\release.bat --restart
```

流水线：4 项静态门禁 → 前端 `npm run build` → `cargo test --workspace` → `cargo build --release --workspace` → 归档 `dist/a8-devtools-v0.1.0-win-x64/`，生成 `SHA256SUMS.txt` 与 `.zip`。

---

## 💻 `cowfs` 命令行

```powershell
# 1. 诊断 WinFsp 与 BindFlt 驱动状态
cowfs doctor

# 2. 创建写时复制工作区（自动在源目录生成 .cowdiff）
cowfs link E:\BaseRepo E:\Workspaces\FeatureA

# 3. 指定私有差异目录（默认自动分配）
cowfs link E:\BaseRepo E:\Workspaces\FeatureA --diff-dir E:\Diffs\FeatureA

# 4. 创建内核直通镜像（bindflt，不保留差异层）
cowfs link --direct E:\BaseRepo E:\Workspaces\Mirror

# 5. 查看差异：已修改 / 新增 / 已删除
cowfs status E:\Workspaces\FeatureA

# 6. 卸载工作区（差异 100% 持久化在源目录 .cowdiff 中）
cowfs unlink E:\Workspaces\FeatureA

# 7. 安装 / 运行内核桥接服务（需管理员）
cowfs service-setup
cowfs service-run
```

> 恢复工作区、跨机导入 `.cowdiff`、统计节省磁盘等操作，在桌面端「虚拟镜像映射」页一键完成。

---

## 📂 数据与日志落在哪

| 阶段 | 内容 | 路径 |
| :--- | :--- | :--- |
| 开工前 | 项目地图 | `plugins/a8-agent-mind/repos.md` + `repos/*.md` + `repos/relations.md`（已 gitignore） |
| 开工前 | 每日提案 | `logs/grok-proposals/<YYYY-MM-DD>.md`（已 gitignore） |
| 开工前 | 知识大脑 | `plugins/a8-agent-mind/wiki/`（已 gitignore，可改指向外部目录） |
| 编码中 | 工作区差异（最高事实源） | `<源目录>\.cowdiff\<slug>_<8位hex>\meta.json` + `diff/` |
| 编码中 | 本机工作区索引 | `%LOCALAPPDATA%\cowlink\workspaces\<pathHash>\meta.json` |
| 收工前 | DSH 终审归档 | `plugins/a8-agent-mind/reviews/<repo>/`（已 gitignore） |
| 收工后 | 治理遥测 | `%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\harness_metrics.jsonl` |
| 收工后 | 上下文漂移 | `%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\context_drift.jsonl` |
| 全局 | 应用设置 | `%LOCALAPPDATA%\cowlink\devtools_settings.json` |
| 全局 | 诊断日志 | `%LOCALAPPDATA%\cowlink\devtools.log`（超过 2MB 启动时重写） |
| 全局 | 角标图标 | `%LOCALAPPDATA%\cowlink\overlay-badge.ico` |

---

## 🧩 模块划分

| 模块 | 在闭环里的位置 | 产物 | 关键依赖 |
| :--- | :--- | :--- | :--- |
| [`modules/cowfs`](modules/cowfs) | ② 编码中：隔离沙箱 | `cowfs.exe` / `libcowfs` | `winfsp`、`windows`、`dashmap` |
| [`modules/devtools`](modules/devtools) | 全阶段：宿主与看板 | `a8-devtools.exe` | `tauri` 2、`windows`、`cowfs` |
| [`modules/cowlink_overlay`](modules/cowlink_overlay) | ② 编码中：工作区标识 | `cowlink_overlay.dll` | `windows`、`serde_json` |
| [`plugins/a8-agent-mind`](plugins/a8-agent-mind) | ①③④：规则、裁决、沉淀 | Antigravity Plugin + DSH Bundle | Node.js、Python 3 |
| [`scripts`](scripts) | 全局：驱动、打包、门禁 | `release.mjs`、`scripts/lints/` | Node.js、Python 3 |

---

## 🛡️ 工程红线与验证

1. **零黑窗**：探测服务、进程、注册表一律用 `windows` crate 原生 API 或 `CREATE_NO_WINDOW`，严禁 `cmd.exe` / `powershell.exe` / `sc.exe` / `taskkill.exe`。
2. **单向分层**：`modules/cowfs` 不依赖任何 GUI 框架；`modules/devtools` 只通过公开接口调用底层。
3. **零重入死锁**：物理存储层不得位于挂载点内部；`.cowdiff` / `.cowlink` 在解析层与遍历层做根级过滤。
4. **真实验证，不认假绿**：只跑 `cargo check`、Vite 开发模式或 Mock 测试不算完成，必须按 [验证地图](docs/verify.md) 落到真实驱动、真实端口、真实构建产物。
5. **提交前强制闸门**：`/a8-commit` 默认强制跑敏感文件拦截、编译与 Lint、语义红线审查与文档收口；`fast` 也不能跳过前两步。

```powershell
# Rust
cargo check --workspace
cargo test --workspace

# 仓库机械门禁
node scripts/lints/check_swallowed_exceptions.mjs
node scripts/lints/check_workspace_hygiene.mjs
node scripts/lints/check_work_records.mjs
py -3 scripts/lints/check_plugin_agents.py

# 前端产物
cd modules/devtools/web
npm run build
```

---

## 📚 文档地图

| 文档 | 用途 |
| :--- | :--- |
| [项目术语表](docs/glossary.md) | 全仓专有概念的普通话定义 |
| [验证地图](docs/verify.md) | 改哪个模块必须跑哪张实机执行卡（D1~D6） |
| [平台架构与存储引擎](docs/evergreen/platform-and-storage.md) | CowFS 状态机、`.cowdiff` 契约、`bindflt` 与角标机制 |
| [桌面工作台与网速引擎](docs/evergreen/desktop-tray-and-settings.md) | 网速条、托盘、截图、红带、设置与诊断日志 |
| [三端看板与研发工作流](docs/evergreen/dashboard-and-workflows.md) | 三端同源、代码审核、每日提案、知识大脑、漂移看板 |
| [Agent Mind 治理与插件](docs/evergreen/agent-mind-governance.md) | 三线分离、5 级防线、提交闸门、夜间梳理、DSH 适配 |
| [AI 研发工作流可视化指南](docs/evergreen/AI-研发工作流可视化指南.html) | 浏览器直接打开的图解指南 |
| [工作记录](docs/records/) | 重大决策 ADR、规范 SPEC 与深层排障 BUG 的历史快照 |

---

## 🤝 参与贡献与开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎 Issue 与 Pull Request。

- 动手前先读 [AGENTS.md](AGENTS.md) 的架构地图与红线；
- 改动后按 [docs/verify.md](docs/verify.md) 跑对应真实验证面；
- 提交前用 `/a8-commit`，不要绕过敏感文件拦截与编译门禁。
