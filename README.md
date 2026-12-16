<div align="center">

# a8-devtools

**简体中文** · [English](README.en.md)

**给 DeepSeek Harness 用户的 Windows 开发工作台与蜂群模式**

[![DSH Bundle](https://img.shields.io/badge/DSH%20bundle-%40a8%2Fdsh--agent--mind%400.3.0%20private-4D6BFE.svg?style=flat-square)](plugins/a8-agent-mind/dsh/package.json) [![Workbench](https://img.shields.io/badge/Workbench-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20Node.js-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Local-first](https://img.shields.io/badge/Local--first-local%20assets%20%2B%20external%20AI%20services-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Swarm it：把独立的工作流交给团队并行推进，把证据留在同一块板上。**

给 DSH 用户：装好仓库内的蜂群 bundle，让 Lead 拆任务、派 worker、统一验收；技能与规则和 Antigravity 共用一份真源。<br/>
给 Windows 开发者：同仓还有原生桌面工作台、写时复制工作区、代码审核与治理看板。

**独立开源项目声明**：a8-devtools 不是 DeepSeek 官方产品，也没有官方背书；这是第三方社区集成，DeepSeek Harness 与 DeepSeek 的名称和权益归其权利人所有。

</div>

## 目录

- [为什么 DSH 用户值得看](#为什么-dsh-用户值得看)
- [DSH 快速上手](#dsh-快速上手)
- [Swarm it 蜂群模式](#swarm-it-蜂群模式)
- [DSH 能力全景](#dsh-能力全景)
- [Windows 开发工作台](#windows-开发工作台)
- [工作台快速上手](#工作台快速上手)
- [想深入了解](#想深入了解)
- [参与贡献与开源协议](#参与贡献与开源协议)

## 为什么 DSH 用户值得看

a8-devtools 不是再包一层聊天的外壳，也不做第二个 IDE。它把三件与 DSH 原生能力互补的事放进一个仓库内 bundle，同时把边界说清楚：

- **把独立工作变成团队并行**：选“蜂群模式”，Lead 用 DSH 原生 Team 任务板拆解、派工、验收；worker 各做一块，不必所有事都排在主对话后面。
- **让长任务有目标、有交接**：复杂任务由 Lead 用原生 Goal 模式锚定验收标准，每轮对照任务板与证据；任务、写入范围和结果留在共享板，不靠聊天记忆口口相传。
- **把工程纪律带进 DSH**：研发工作流、UI 审美、状态机穷举、决策账本、提交闸门与复盘都在技能编目中；常驻规则直接读共享真源，不用维护 DSH 专用副本。
- **不是“全靠自动”**：纯流程类技能跨宿主较稳，涉及外部引擎、审查 API 或提交的技能各有依赖；下面把可用性和限制全部摊开写。

只想要桌面工具的 Windows 开发者，可以直接看第二幕：[Windows 开发工作台](#windows-开发工作台)。两个入口互不依赖。

## DSH 快速上手

> 只装 DSH bundle 不需要先构建桌面工作台，也不需要安装 WinFsp。需要外部脚本的能力另见[能力全景](#dsh-能力全景)。

### 装之前先知道

- **位置与身份**：bundle 在本仓库的 `plugins/a8-agent-mind/dsh/`，包名 `@a8/dsh-agent-mind`，版本 `0.3.0`，`private: true`。它**未发布到 npm 或插件市场**，也**不能只拷走 `dsh/` 单独分发**：运行时还要向上找到仓库内的 `skills/` 与 `rules/`。
- **版本与默认值**：已有会话锁定启动时加载的插件/preset 版本，更新后不会热替换；安装 bundle 本身也不会替你修改 profile 的默认 preset。

### 五步装上并看见它

1. **Clone 本仓库到本地**（已有本地仓库可跳过）。
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   ```
2. **在 DSH 里安装 bundle**（二选一）：
   - 打开 DSH 的 **Plugins** 页 → **Add plugin** → 选择仓库内的 `plugins/a8-agent-mind/dsh/`；
   - 或让 DSH 调用 `plugin_manager` 的 `install_bundle`，目标指向 `plugins/a8-agent-mind/dsh/`。
3. **确认安装结果**：成功应返回 `application: applied`，其他状态不算成功。
4. **重启 DSH 并新开会话**：重启是稳妥做法，**新开会话是硬要求**。已有会话不热替换插件与规则，重启后请务必新开一个会话。
5. **选择 Agent preset**：在新会话里选择 **“蜂群模式”**。只有 profile 已配置 `agent-preset-registry.selectedDefault: a8-swarm` 时，新会话才会默认进入蜂群；本仓库维护者本机的 desktop profile 这样配置，其他安装或其他 profile 请手动选择。随时可切回 **Standard**。

### 怎么确认生效

没有一条命令能替你自证。请在安装后的**真实新会话**里逐项看：

| 检查项 | 预期看到什么 |
| :--- | :--- |
| 模型可见技能 | 日常可见的 a8 技能只有 `a8-workflow`、`a8-ui-design`、`a8-brain` 三个；前两个由模型按任务需要加载，`a8-brain` 按技能纪律由你显式唤起。 |
| 手动技能 | 输入例如 `/a8-prompt` 这样的手动手势时，进入对应技能正文而不是普通聊天文本。想试提交闸门再用 `/a8-commit nopush`（会实际执行门禁，通过后只做本地提交）。 |
| 常驻规则 | 请模型复述首条交互铁律，应能复述 `rules/mind-rules.md` 中「人机协作与交互铁律」的内容。 |
| 蜂群 preset | 系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头，首轮工具集应出现 `team_task_*`、`subagent`/`subagent_fork`、`interrupt_agent`、`create_goal`/`get_goal`/`update_goal` 等。Standard 会话不应注入 A8 Swarm 提示段，也不应再出现 `swarm_run`。 |

若提示 `a8-agent-mind: skills directory not found` 或 `rules/mind-rules.md not found`，先检查是否从完整仓库安装、是否新开了会话。以上是验收方法，不是已经完成的端到端实测结论；详见[已验证与尚未验证](#已验证与尚未验证)。

### 技能怎么调用

- **3 个模型可见**：`a8-workflow`、`a8-ui-design`、`a8-brain`。模型平时只看到技能名和描述，正文按需加载；`a8-brain` 虽可见，技能纪律要求由用户显式触发。
- **9 个手动隐藏**：`a8-prompt`、`a8-statechart`、`a8-trace`、`a8-commit`、`a8-judge`、`a8-improve`、`a8-ui-verify`、`a8-dsh-review`、`a8-herdr`。它们不进入日常模型可调用清单，由用户在 DSH 输入对应 `/a8-*` 手势触发。其中 `a8-herdr` 在 DSH 宿主内严禁自调。
- **蜂群不靠命令**：入口是 Agent preset“蜂群模式”，不是 `/swarm` 命令，也没有 `swarm_run` 工具。`a8-prompt` 文中出现的 `/plan`、`/swarm`、`/goal` 只是复制到其他流程的示例，不是本 bundle 提供的命令。

## Swarm it 蜂群模式

> **把独立的工作流交给团队并行推进，把证据留在同一块板上。**

蜂群模式是只在 DSH 生效的独立 Agent preset“蜂群模式”（`a8-swarm`）。它不替换 Standard，也不是一个新工具：DSH 原生提供任务板、子代理、消息、中断和 Goal；本插件提供 Lead 的工作方式、自动开关 Team 的 runtime、看门狗与调度提醒。Antigravity 侧不启用蜂群。

```mermaid
flowchart TB
    U["你：给出目标、范围与验收标准"] --> L["Lead：拆解、建板、派工、审阅、集成、最终验证"]
    L -->|"team_task_* 建板与验收"| B["DSH 原生 Team 任务板"]
    L -->|"派发独立工作流"| W["DSH 原生 worker：subagent / subagent_fork"]
    W -->|"交付实现与证据"| B
    B -->|"按证据验收后完成"| L
    G["DSH 原生 Goal 与 Goal Round"] -.->|"复杂任务持久目标与自动续行"| L
    R["a8-swarm-runtime 插件 runtime"] -.->|"只提醒"| L
    R -.->|"只请求中断"| W
```

### 和纯聊天式单代理差在哪

| 维度 | 纯聊天式单代理 | 蜂群模式 |
| :--- | :--- | :--- |
| 分工 | 一个主对话自己查、自己改、自己验。 | Lead 不默认领实现：把具体实现交给 worker，自己负责拆解、派单、审阅、集成与最终验证。 |
| 交接 | 靠聊天上下文和口头总结。 | 共享任务板写清目标、验收标准、`write_scopes`、`blocked_by` 与状态，交接可查、可复核。 |
| 并行 | 无关工作也容易排队。 | 独立且写作用域互斥的工作流同时推进；同一文件、共享环境真实写操作或明确依赖仍串行。 |
| 长任务 | 需要用户一轮轮催。 | 复杂的多轮任务由 Lead 显式创建 Goal，DSH Goal Round 自动续行；每轮用 `get_goal` 与 `team_task_list` 对账，达标才标记完成。 |

### 原生能力与插件各做什么

| 能力 | 归属 | 实际做什么、边界在哪 |
| :--- | :--- | :--- |
| Team 任务板 | DSH 原生 | `team_task_create`、`team_task_get`、`team_task_update`、`team_task_list` 提供共享任务板、依赖、写作用域和状态；插件不另造 DAG，runtime 只在巡检时读取任务计数。 |
| 子代理与成员协作 | DSH 原生 | `subagent` / `subagent_fork` 执行任务，`send_message` / `list_agents` / `interrupt_agent` 沟通与纠偏。preset 把 `maxDepth` 设为 1：worker 不能嵌套团队。 |
| Goal 目标模式 | DSH 原生 | `create_goal` / `get_goal` / `update_goal` 与 Goal Round 续行由 DSH 提供；是否值得建 Goal 由 Lead 判断，插件 runtime 不创建 Goal、不驱动续行。 |
| 独立 preset | 原生 `agent-preset` + 插件 persona | 注册独立 `a8-swarm`（显示名“蜂群模式”）：插件提供 Lead 提示前缀，工具行来自 DSH 原生。没有 `workflow-ptc` / `tool-workflow`，避免绕过任务板的第二套并发编排；没有 `swarm_run`；不改 Standard。 |
| 自动开关 Team | 插件自研 runtime | 识别 `a8-swarm` 根会话后自动开启 Team；切换到其他 preset 时关闭并清理状态，不改动 Standard 已有的 Team 状态。目标是首轮就有 Team 工具，实际首轮装配需新会话验证。 |

另外两条由插件自研 runtime 提供，不是 DSH 原生能力：

- **看门狗 `SwarmWatchdog`**：确定性计时器，不是 LLM。每 15 秒巡检蜂群根下的子代理：连续 **10 分钟无宿主可观察活动**，或总运行时间满 **30 分钟**，就调用原生中断。同步中断失败按退避重试，最多 3 次，之后记为失败态。它只中断，不重派、不评质量、不改任务板；可能误伤长时间无宿主事件但仍在外部正常工作的 worker，后续处置归 Lead。
- **调度提醒 `SwarmScheduler`**：只对 `running` 的蜂群根会话且存在 `active` 且 `armed` 的 Goal 生效。活跃 worker 持续 **2 分钟**低于并行目标（默认 `min(4, 宿主容量上限)`），就在 Lead 下一步注入一条巡检提醒，带运行数、容量与任务板计数；同一根冷却 **10 分钟**。它只提醒，不自动建任务、不启停 worker、不改 Team，也不验证是否真有可并行工作；Lead 可因真实串行依赖或独占资源说明理由后忽略。

看门狗负责中断疑似停滞成员，调度提醒负责暴露可能欠饱和；分工、补位、何时用 Goal 等要求都是 persona 的工作流纪律，不是运行时硬性强制，也不保证效果。模型可能判断失误；Lead 仍须主动用 `list_agents`、`send_message`、`interrupt_agent` 处理异常，并对最终验证与交付负责。

### 团队规模与分工

“爆兵”在这里不是无上限扩编，而是**按独立工作流快速组队、及时补位**：

- **纯事实问答**（不读仓库、不改文件、不多步验证）：Lead 直接答。
- **小改动、单文件、单个简单调查**：至少 1 个 worker。
- **中等任务**：按独立工作流开 2–4 个 worker。
- **复杂任务**：独立工作流足够时，目标模式下保持 4–6 个活跃 worker，或按宿主容量调整；没有足够独立工作就不硬凑人数。

Lead 与 worker 的日常配合：

- **Lead 是最终交付人**：主责拆解、建板、派工、审阅、集成和最终验证；正常只领取集成、审查、验收任务，不默认自己做实现。只有 worker 全部受阻或失败后才接管具体实现，并在任务板记录原因。Lead 对证据、集成、最终验证和答复负责，不能把责任甩给 worker。
- **worker 做具体实现**：每个任务在共享板写清目标、验收标准、`write_scopes` 与 `blocked_by`；写入范围不重叠，先后关系用依赖表达，不靠口头约定。worker 不能嵌套团队。
- **持续补位与复用**：worker 完成、失败、中断或空闲都是调度信号。Lead 先看板验收，再关闭、重派或启动下一批，不等全员结束才处理；按专长用 `send_message` 复用 inactive 专家，不每次新建。确认的阻断缺陷拆成独立修复任务与独立验证任务，写入范围互斥；未确认的候选先开最小验证任务。
- **验收看证据**：以用户目标和验收标准为准，核对代码 diff、测试命令结果、反例或文档等可复核证据；worker 的文字自述不算通过，running 人数或报告数量也不代替交付质量。收尾时关闭相关成员、清理临时任务。

### 复杂任务与 Goal

Lead 先做初步拆解并在任务板建任务，再判断是否进入目标模式。需要 **≥2 个 worker 或 ≥2 条独立工作流**，或预计跨多个自动轮次/阶段才能验收的任务，才值得创建 Goal；单文件小修、一轮可完成的小任务不创建，不因为用了 Team 就自动建 Goal。

Goal 的 `objective` 写清可验收的完成目标、范围和标准。一个会话只保留一个当前 goal；已有未完成 goal 不重复创建或覆盖；用户暂停、阻塞或恢复/fork 后的 goal，不自行 resume，除非用户明确要求继续。

每个自动 Goal Round 开始，Lead 先用 `get_goal` 与 `team_task_list` 对照目标、验收标准和真实证据；未达标就继续派任务或 worker，达标才 `update_goal complete`。同一阻塞持续达到工具要求的连续轮数（默认 3 轮）且写清具体原因，才可标记阻塞。Goal 不替代任务板；是否建 Goal、是否真的达标，是 Lead 的语义判断，不是独立评估器，也不是运行时自动完成保证。

### 一个复杂任务怎么走

以“给订单服务补上支付回调的幂等与重试边界，保持现有订单状态机兼容”为例（走法示意，不是实测记录）：

- **你 · 提需求**：选择蜂群模式，给出目标、不能破坏的现有行为与验收标准：重复回调不重复处理、重试有上限与退避、现有状态流转不回归。
- **Lead · 建板定目标**：先探清边界，在 Team 板建任务并写明写作用域、依赖和证据要求；判断需要多轮并行后，派工前创建 Goal，把可验收目标写入 `objective`。
- **Lead · 并行派工给 4 个 worker（示意）**：以下四条工作流各有写入范围，互不抢同一批文件：
  - **幂等修复**：只改回调入口与对应单测，回传 diff 和测试输出。
  - **重试守卫**：只改重试模块，回传配置、边界用例与测试结果。
  - **状态机验证**：只写独立 JS/TS 状态模型，用确定性 BFS 穷举重复回调、重试耗尽等分支，回传最短反例。
  - **只读盘点**：梳理旧重试参数、调用方与外部协议约束，产出风险清单。
- **Lead · 验收与补位**：核对 diff 是否越界、测试是否真正断言验收标准、反例是否成立、风险清单是否指向真实调用链。确认的阻断缺陷立即拆独立修复任务，并另派不写同一范围的验证任务；worker 卡住先沟通纠偏，跑偏或停滞用 `interrupt_agent`。若持续有独立任务可做但活跃数偏低，按调度提醒复核补位；若只剩真实串行集成或独占环境，可说明理由不补。
- **Lead · 集成与最终验证**：合并修复，拿状态机反例与风险清单逐项复核，再验证重复回调、并发重入、重试上限与原有状态机回归。核对代码、命令结果和文档，不把 worker 的“已完成”当验收；最后由 Lead 交付，并如实说明已实现内容、风险与未覆盖边界。

### 什么时候真的更快，什么时候不会

仓库里**没有任何 DSH 蜂群对单代理的耗时、吞吐、token、成本或成功率基准**，所以这里只谈机制与条件，不给百分比或倍数承诺。更快不是开关的自带属性，而是下面这些机制在合适条件下成立的结果。

**有机会减少等待、排队或返工的时候**

- **任务能拆成独立工作流，且写入范围互斥或可隔离**：源码修复、测试设计、状态机反例、调用方盘点可以同时推进，有机会缩短墙钟等待。
- **任务板上有持续就绪的工作**：worker 完成或空闲后立即验收、重派、复用 inactive 专家，减少“等全员结束才派下一批”的空档。这取决于 Lead 是否遵守纪律，不是自动调度保证。
- **任务跨多轮且容易跑偏**：Goal 持久保存目标，共享板保存任务与证据，减少多轮目标漂移、重复交代和交接丢失。
- **worker 长时间没有宿主动作**：确定性看门狗可中断疑似停滞成员，减少对并发槽位的继续占用；它不判断产出质量，重派与修复仍由 Lead 负责。
- **规则与技能按需取用**：共享一份规则真源减少重复维护；技能正文按需加载，减少未使用技能正文的上下文占用。

**不会更快，甚至更慢更贵的时候**

- **任务本身强串行**：同一文件或同一写作用域、共享环境的真实写操作、明确的 `blocked_by` 只能排队；硬拆会制造冲突、返工和集成负担。
- **任务很小或需求不清**：开团队、建板、写任务说明、审阅与集成都有固定成本，可能超过收益。小改直接 1 个 worker；纯事实问答 Lead 直接答。
- **并行要花更多模型调用**：每个 worker 都消耗额外 token 与费用；实际墙钟还受模型响应、外部 API 限流与延迟、宿主容量和工具耗时影响，总成本可能上升。
- **集成与验收成为瓶颈**：worker 产出越多，Lead 审阅 diff、解除冲突、核对证据和最终验证的工作越多；证据不合格还要返工。
- **常驻规则仍占上下文**：`a8-mind-rules` 当前约 18 KB，会在相关模型请求中持续占用输入预算；字节数不等于 token 数，但确实会持续消耗上下文。按需加载省的是未使用技能正文。
- **质量闸门以时间与成本换风险控制**：`/a8-commit` 等可能需要编译、单测、Lint、语义初筛或终审，甚至多轮修复；它的价值是证据可追溯、减少盲目推送，不是已测得的提速。

**判断很简单**：能拆出独立工作流、写入不打架、结果可拆证据验收，就值得用更大的团队；任务小、强耦合或验收标准还说不清，小团队更划算。请按自己的任务、模型、宿主容量与账单评估收益。

## DSH 能力全景

bundle 的编目有 **12 个技能**，但“编目里有”不等于“DSH 里开箱即用”。先看它实际怎么接进 DSH，再按场景看每个技能的用途与依赖。

### Bundle 的四条实装

| 接入行 | 来源 | 实际作用 |
| :--- | :--- | :--- |
| `a8-skill-root` | DSH 原生 `skill-filesystem` | 把插件共用的 `skills/` 挂入技能根；模型会话开始只看到可见技能的名称与描述，正文按需加载。 |
| `a8-mind` | 插件 `index.js` | 直接读取共享 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册常驻系统提示段 `a8-mind-rules`（`order: 150`，字节上限 24,000）。 |
| `a8-swarm-runtime` | 插件自研 Host runtime | 为 `a8-swarm` 根自动开关 Team；运行看门狗 `SwarmWatchdog` 与调度巡检 `SwarmScheduler`。任务板、子代理、Goal 仍是原生能力。 |
| `preset-a8-swarm` | DSH 原生 `agent-preset` + 插件 persona | 声明独立 `a8-swarm` preset：“蜂群模式”的 Lead persona 加 DSH 原生工具行；不替换 Standard，不包含 `workflow-ptc`/`tool-workflow`，不再有 `swarm_run`。 |

### 常驻规则、按需技能与共享真源

- **常驻规则**：`a8-mind-rules` 把 `mind-rules.md` 与 `TOKENS.md` 合并注入系统提示。当前合计约 **18 KB（18,228 字节）**，低于 24,000 字节上限，尚未触发截断；但每次相关模型请求仍会携带它，占用真实上下文预算。它直读 Antigravity 与 DSH 共用的规则文件，不是 DSH 专用副本。
- **按需技能**：bundle 共编目 12 个 `a8-*` 技能。日常对模型可见的只有 **3 个**：`a8-workflow`、`a8-ui-design`、`a8-brain`；其余 **9 个**在 frontmatter 中隐藏于模型日常清单，只能由用户输入斜杠命令触发；每个技能的正文按需加载。
- **两套宿主入口**：Antigravity 与 DSH 的关系是“**共用 `skills/` 与 `rules/` 真源 + 各有一套宿主入口**”。Antigravity 保留自己的清单、Stop Hook、配置与 `agents/*.md`；DSH 用独立 bundle `dsh/`。不是“两个 IDE 共用一个插件”，DSH 本身也不是 IDE。

### 研发主线与界面体验

| 技能 | 做什么 | DSH 使用提示 |
| :--- | :--- | :--- |
| `a8-workflow`（模型可见） | 研发主线总控：写代码、修 Bug、查源码、重构或性能排障动工前先读，并按任务进入 `analyze`、`bug-fix`、`perf`、`feature`、`long-task` 五份场景指南。 | 纯指令、跨宿主最稳；1–2 行文字或配置微调、纯问答可跳过。 |
| `a8-ui-design`（模型可见，无斜杠命令） | 界面设计与工业美学自动内功：新建或重构页面、看板、排版、交互卡片时的结构与审美规范。 | 纯指令，随界面任务按需加载；纯后端或 CLI 跳过。 |

### 想清楚、查彻底与留证据

| 技能 | 做什么 | DSH 使用提示 |
| :--- | :--- | :--- |
| `a8-brain`（模型可见，纪律上显式触发） | 个人 LLM Wiki 知识大脑：头脑风暴、概念定名与重构、素材整理入库、知识体检。 | 通用文件工具可读写 Wiki（默认插件根 `wiki/`，可用 `config.json` 的 `wiki_dir` 改指向）；DSH 未移植 Antigravity 面板与一键唤起，完整入库、体检未端到端验证。 |
| `a8-prompt`（手动 `/a8-prompt`） | 事前把粗糙想法深化、重写成可执行提示词；只挖深不扩范围，改写完立即停步，不直接改代码。 | 纯指令，改写结果可作普通交付文本；文中的 `/plan`、`/swarm`、`/goal` 只是其他流程示例，不是本 bundle 命令。 |
| `a8-statechart`（手动 `/a8-statechart`） | 把高危并发、协议或多阶段状态机写成 JS/TS 模型，用确定性 BFS 穷举安全性、死锁、陷阱与死分支，生成 Mermaid 图与最短反例；不证明强公平性。 | Node.js 可直接运行，仅用内置模块、零第三方依赖；模型自己写；示例路径是维护者机器特定；DSH 聊天里 Mermaid 渲染未验证。 |
| `a8-trace`（手动 `/a8-trace`） | 开发决策过程 TSV 账本：事后只读还原或事中边做边记，固定 7 列记录取舍、试错与回退、证据锚点与风险，默认落目标仓 `logs/trace-*.tsv`，做 TSV 清洗与防公式注入。 | 纯指令加文件写入，DSH 的文件与 shell 工具可承载；事后还原模式严禁改业务源码。 |

### 提交闸门与经验复盘

| 技能 | 做什么 | DSH 使用提示 |
| :--- | :--- | :--- |
| `a8-judge`（手动 `/a8-judge`） | 语义架构红线裁判：路由后调 Google Gemini Decisions API 做概率初筛，告警或高危面再由 `arch-judge` 结合文档与调用链终审。 | 仅手动或作为默认 `/a8-commit` 第 3 步；需 Python 3、Git、配置好的 Decisions API 凭据；裁决角色需适配，完整三段式待 DSH 验收。 |
| `a8-commit`（手动 `/a8-commit`） | 提交前质量闸门：拦截敏感/无关文件 → 编译、单测、Lint → 语义审查 → 文档收口 → 原子提交/推送。`fast` 只跳过语义审查，`nopush`/`onlycommit` 只本地提交。 | 只由用户显式触发，不挂自动 Stop Hook；需 Git、Node、Python 3、目标仓门禁与按需 API 凭据；有风险会停下请人拍板，完整六步待 DSH 验收。 |
| `a8-improve`（手动 `/a8-improve`） | 工程复盘：基于当前现场与近期历史会话，把真实纠偏沉淀为防线、规则或 Lint，并清理过期重复规则；必须人工编号确认后才写盘。 | 纯指令、显式触发；DSH 用 `present` 交付卡片或直接给文件路径，不用 Antigravity 内嵌卡片。真实写盘与历史会话检索范围未端到端验证。 |

### 外部执行与浏览器验收

| 技能 | 做什么 | DSH 使用提示 |
| :--- | :--- | :--- |
| `a8-dsh-review`（手动 `/a8-dsh-review`） | 跨文件因果链、状态机与文档一致性的只读终审：最多 3 轮、分歧早停，报告归档 `reviews/`。 | **不是 DSH 原生能力**：当前依赖 Herdr GUI + OpenCode + Antigravity 的 `dsh-reviewer`，该子代理未移植到 DSH。 |
| `a8-ui-verify`（手动 `/a8-ui-verify`） | 真实浏览器 UI 自动化验证与截图验收流程：脚本入目标仓 `scripts/tests/ui-verify/`，产物落 `logs/ui-verify/`。 | 纯流程，**不随包提供浏览器或 Playwright**；需目标仓已有 UI 脚本、浏览器依赖与可启动服务，重型自动化仅显式点名时用。 |
| `a8-herdr`（手动 `/a8-herdr`） | 外部执行编排：把重执行交给 Herdr GUI（`herdr-app`）可见标签页里的交互式 OpenCode（DeepSeek），主会话亲审核心代码。 | **DSH 宿主内明确禁止自调**，技能写明“DSH 内严禁套娃自调”。依赖外部 `herdr-app`、`hc`、`opencode` 与 GUI；编目里有它，不等于 DSH 内可用，不属于 DSH 蜂群能力。 |

### DSH 侧尚未移植与使用边界

| 关注点 | 现实边界 |
| :--- | :--- |
| 自动钩子 | DSH 不挂 Antigravity 的回合级 Stop Hook，`hooks.json` 不生效；机械 Lint 归 `/a8-commit` 第 2 步与仓库门禁，不会每回合自动拦截。 |
| 手动触发与夜间整理 | DSH bundle 没有把夜间 20:00 的 `scan_docs_sync.mjs` / `docs-sync` 梳理接入为自动流程；需要时仍可在仓库里手动运行相关脚本。提交、复盘、文档收口等由用户显式触发。 |
| 语义审查路由 | `/a8-commit` 的语义段由 `judge_router.py` 路由，命中维度才由 `decisions_client.py` 用配置好的 Decisions API 凭据初筛；告警或高危面才由 `arch-judge` 结合文档与调用链终审，不是每次全跑架构终审。 |
| 提交依赖与角色适配 | 需要 Python 3（如 `py -3`）、Git/仓内脚本、Node、目标仓编译单测 Lint 与配置好的 `config.json` 或 `GEMINI_API_KEY`。`arch-judge` 未原生移植，由通用 `subagent` 携带角色与红线适配；通过后默认提交并推送 origin 当前分支。不是自动护栏或全自动质量保证，会增加时间与成本。 |
| 未移植的子代理与看板 | `agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，未移植为 DSH 原生子代理；`sidecars/panel` 看板、Brain 的 Antigravity 面板与“回到 Antigravity 整理”未移植；`<agent-embed>` 只属 Antigravity，DSH 用普通 Markdown 或 `present`。 |
| 外部引擎与浏览器 | `a8-dsh-review` 依赖 Antigravity 的 `dsh-reviewer`、Herdr GUI（`herdr-app`）与 OpenCode，原样跑通仍需这些外部环境或未来改写为 DSH `subagent`；`a8-herdr` 在 DSH 内严禁自调；`a8-ui-verify` 不随包提供 Playwright，`browser` 子代理未在 preset 声明，需宿主额外提供或使用目标仓已有脚本。 |
| 路径、渲染与平台 | `a8-statechart` 脚本零第三方依赖，但示例路径是维护者机器特定；`a8-commit` 的脚本示例同样需换真实路径；Mermaid 在 DSH 聊天中的渲染未验证；bundle 是 Node.js/JS 适配层，目前只在 Windows 环境核验。 |

### 已验证与尚未验证

- **已有实测**：`swarm-runtime.test.mjs` 的 **14 项单测通过**；同时核对了 12 个技能目录与可见性、规则合并体量约 18 KB、bundle 静态结构与本地链接。这里的 14 项是**运行时接线级（fake ctx）单测**，覆盖自动开关 Team、看门狗调用中断与失败退避、调度提醒与冷却等逻辑；**不代表真实 DSH 新会话、真实长时中断、Goal 续行或调度效果已完成端到端验收，更不是性能证据**。
- **需要你在真实新会话确认**：首轮工具装配是否带 `team_task_*` 等原生工具、Standard 是否不注入 A8 Swarm 提示段、9 个手动技能的斜杠正文注入、真实模型是否遵守 Lead 工作流与 Goal 判断、调度提醒渲染后 Lead 是否补位或说明串行理由、真实 10 分钟无活动或 30 分钟总时长是否触发中断、Goal Round 自动续行与 worker 交接是否顺畅。旧会话不会热替换，必须新开 `a8-swarm` 会话验证；在这些项目逐项确认前，不能把它们写成已完成的端到端验收。

## Windows 开发工作台

第二幕：如果你想要的是 Windows 上看得见、摸得着的本地开发工具，仓库里的桌面工作台与文件系统仍然完整保留。**它和 DSH bundle 是两个入口**：DSH 用户不必先构建它；工作台用户也不必启用 DSH 才能使用写时复制工作区与看板。

- **写时复制工作区 CowFS**：基于 WinFsp，把只读源仓库与虚拟工作区叠加起来。未修改的文件直接读源；某个工作区第一次写文件时，才把该文件复制到自己的差异层，删除则写删除标记。因此每个工作区有独立改动，源仓库不被改写，也不必为每个变体完整拷贝仓库；实际磁盘占用取决于差异层大小。另提供 `bindflt` 内核直通映射（`cowfs link --direct`），它是透明直通，不等同于写时复制隔离。`cowlink_overlay.dll` 还会为活动工作区目录在 Explorer 显示角标；工作区内部的 IDE 与构建工具看不到 `.cowdiff` 等内部目录。
- **仓库地图与治理看板**：登记多个仓库的路径、角色、Git 状态、文档计数与跨仓依赖；桌面端查看规则预算、治理文档与仓库文档浏览、终审报告归档、上下文漂移、可观测数据和每日提案，也提供按文件审阅 Git Diff、写行级批注并整理 Markdown 审查反馈的代码审核台。
- **知识大脑**：本地 LLM Wiki，默认放在 `plugins/a8-agent-mind/wiki/`，由素材收件箱、互链知识页、索引与日志组成，可在桌面看板浏览，并回到 Antigravity 整理、头脑风暴。它属于桌面工作台与 Antigravity 生态，DSH 内可读写文件但没有这套面板。
- **桌面原生能力**：Rust + Tauri 2 桌面应用，包含任务栏透明网速条、托盘、开机自启、`Ctrl+Alt+A` 多屏冻结截图与标注、本机 Hosts 编辑并刷新 DNS 缓存。还可监控指定的远程/共享控制类进程，命中时在任务栏上沿显示红色流光带警示，仅本机可见、不出现在共享画面中。后台探测和外部命令遵循原生 Win32 API 或 `CREATE_NO_WINDOW` 的零黑窗设计。
- **每日提案**：汇聚 Grok 每日工程复盘产生的改进提案，按待推进、推进中、已采纳、暂不采纳四态跟踪，并可带着批注回到 Antigravity 推进。它不是 DSH 自动产生的提案流。

**本地优先的范围要先说清**：桌面工作台、COW 工作区、规则与知识库等本地资产保存在本机；模型推理、DSH 宿主服务，以及可选的 Decisions API、Grok 提案、OpenCode/Herdr 等外部审查与执行引擎会按配置访问外部服务，通常需要自备网络、账号、密钥或相应环境。桌面工作台与 COW 文件系统是原生 Windows 部分；DSH bundle 是 Node.js/JS 适配层。Antigravity 侧的回合级 Hook、夜间整理等自动治理流程，DSH 默认不继承，边界见上文。

<details>
<summary>展开 13 张界面截图（界面语言为中文，图中数据为演示样例）</summary>

> 仓库随附的真实界面截图，点击图片可查看原图。图中数值仅用于界面展示，不是实测性能或收益数据。

[![仓库地图](assets/screenshots/repo-map.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/repo-map.webp?raw=true)

<sub>**仓库地图**：多仓角色、Git 是否就绪与文档计数一屏总览</sub>

[![规则规范](assets/screenshots/rules.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/rules.webp?raw=true)

<sub>**规则规范**：规则、治理文档、语义裁决与 Lint 检查集中管理，规则字节预算一目了然</sub>

[![终审记录](assets/screenshots/reviews.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/reviews.webp?raw=true)

<sub>**终审记录**：查看已归档的深度终审报告，按通过、拦截、待拍板筛选回看</sub>

[![上下文漂移](assets/screenshots/drift.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/drift.webp?raw=true)

<sub>**上下文漂移**：汇总 MCP 哨兵上报的规则/文档冲突与过时摘录，集中核对并回到 Antigravity 修复</sub>

[![可观测](assets/screenshots/observability.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/observability.webp?raw=true)

<sub>**可观测**：门禁/裁决事件趋势、Decisions API 置信度分布、Token 负载与提案采纳情况</sub>

[![每日提案](assets/screenshots/proposals.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/proposals.webp?raw=true)

<sub>**每日提案**：汇聚 Grok 每日工程复盘产出的改进建议，四态跟进并回到 Antigravity 推进</sub>

[![知识大脑](assets/screenshots/brain.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/brain.webp?raw=true)

<sub>**知识大脑**：本地 LLM Wiki 的条目、素材收件箱、双向链接、断链与孤立页面提示</sub>

[![代码审核](assets/screenshots/code-review.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/code-review.webp?raw=true)

<sub>**代码审核**：按文件审阅本地 Git Diff，行级批注并整理为 Markdown 审查反馈，供复制回传 AI</sub>

[![虚拟镜像映射](assets/screenshots/workspaces.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/workspaces.webp?raw=true)

<sub>**虚拟镜像映射**：查看写时复制与 BindFlt 直通工作区、源到工作区的映射、差异开销与空间节省汇总</sub>

[![Hosts 维护](assets/screenshots/hosts.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/hosts.webp?raw=true)

<sub>**Hosts 维护**：直接编辑本机 Windows hosts 文件，保存并刷新 DNS 缓存</sub>

[![偏好设置](assets/screenshots/settings.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/settings.webp?raw=true)

<sub>**偏好设置**：任务栏网速条、开机自启、采样间隔与远程/共享进程红光带警示（仅本机可见）</sub>

[![内核与驱动](assets/screenshots/doctor.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/doctor.webp?raw=true)

<sub>**内核与驱动**：查看 WinFsp 与 BindFlt 服务状态，一键安装/启动内核服务并即时体检</sub>

[![模型参数](assets/screenshots/model.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/model.webp?raw=true)

<sub>**模型参数**：配置 Decisions API 的裁决模型、置信度阈值、接口端点、请求超时与密钥环境变量</sub>

</details>

## 工作台快速上手

> 只用 DSH 蜂群可跳过本节。只要桌面工作台的话，不需要先安装 DSH 插件；但写时复制工作区需要 WinFsp。

1. **Clone 并启动**：
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   .\start.bat
   ```
   `start.bat` 会在 `target\release\a8-devtools.exe` 已存在时直接启动；否则先执行 `cargo build --release --workspace` 再启动，所以首次运行需要本机 Rust/Cargo 工具链，耗时取决于机器与依赖缓存。
2. **安装并检查内核与驱动**：首次使用 COW 工作区需要安装并启动 WinFsp，仓库自带安装包。打开「设置 → 内核与驱动」，可一键安装/启动内核服务并立即体检。手工安装时，以管理员运行 `scripts\install_driver.bat`（安装 `scripts\winfsp-2.1.25156.msi`），确认 `winfsp` 服务已启动。
3. **登记仓库**：打开「仓库地图」，登记项目路径、角色与依赖，然后开始使用。未受 Git 管理的仓库会提示 `无 Git`，此时 Diff 审核与 `/a8-commit` 不可用。
4. **在隔离工作区里改代码**：在「虚拟镜像映射」里为源仓库新建工作区；日常改动走 CoW 隔离，需要 BindFlt 直通时再选直通映射。改坏可删除该工作区，源仓库在 COW 模式下保持不变。

> **WinFsp 与 Mount Manager 说明**：COW 工作区要在挂载点内正常使用 `canonicalize` / `realpath`（Rust、Node、Go、Java 与 DSH 文件工具都会用到），需要 Windows 的 Mount Manager 登记。未登记时可能出现工作区能读写、但真实路径规范化失败并报 `ERROR_UNRECOGNIZED_VOLUME`。解决方式是以管理员身份一次性执行 `cowfs service-setup`，写入 WinFsp 的 `MountUseMountmgrFromFSD` 开关；`cowfs link` 会前置检查并提示，不会静默退回 junction 挂载。

<details>
<summary>只用命令行管理 COW 工作区</summary>

```powershell
cowfs service-setup
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

- `service-setup` 需管理员权限，用于一次性写入上述 Mount Manager 登记开关。
- `doctor` 检查驱动与就绪状态；`link` 建工作区；`status` 查看状态；`unlink` 解除映射。
- 若 `cowfs` 不在 `PATH`，可用 `target\release\cowfs.exe` 或 `cargo run -p cowfs --` 代替。

</details>

## 想深入了解

- [项目术语表](docs/glossary.md)：先把 CowFS、蜂群、Goal、调度巡检等概念对齐
- [验证地图](docs/verify.md)：改哪块要跑哪些真实测试与实机判据
- [平台与存储](docs/evergreen/platform-and-storage.md)：写时复制工作区、差异存储、BindFlt 与 Mount Manager 不变量
- [桌面与网速](docs/evergreen/desktop-tray-and-settings.md)：网速条、截图、进程红光带与诊断日志
- [看板与工作流](docs/evergreen/dashboard-and-workflows.md)：三端同源看板、代码审核、知识大脑、提案与漂移
- [Agent Mind 治理](docs/evergreen/agent-mind-governance.md)：规则、技能、审查闸门与夜间整理
- [AGENTS.md](AGENTS.md)：仓库级架构地图与开发入口
- [DSH 集成扩展说明](plugins/a8-agent-mind/dsh/docs/DETAIL.md)：四条接入行、运行时配置与验证清单，作为本页的扩展材料
- [插件总说明](plugins/a8-agent-mind/readme.md)：Antigravity 入口、脚本与治理工作流

## 参与贡献与开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎 Issue 与 Pull Request。

- 动手前先读 [AGENTS.md](AGENTS.md) 的架构地图与红线。
- 改动后按 [docs/verify.md](docs/verify.md) 的路由跑对应真实测试，不用编译通过代替验证。
- 提交前使用 `/a8-commit`，不要绕过敏感文件、无关改动拦截与编译门禁；在 DSH 中它需要用户显式触发，并依赖本机已配置的工具链与按需外部凭据。
