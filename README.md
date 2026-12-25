<div align="center">

# a8-devtools

**简体中文** · [English](README.en.md)

**AI-native 开发 Harness：给 AI 编码用的 Windows 工程工作台**

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?style=flat-square&logo=windows)](https://microsoft.com) [![Stack](https://img.shields.io/badge/Stack-Rust%20%2B%20Tauri%202%20%2B%20Node.js-DEA584.svg?style=flat-square&logo=rust)](https://tauri.app/) [![Harness](https://img.shields.io/badge/Harness-DeepSeek%20Harness%20%2B%20Antigravity-6f42c1.svg?style=flat-square)](https://github.com/007slm/a8-devtools) [![Local-first](https://img.shields.io/badge/Local--first-local%20assets%20%2B%20external%20AI%20services-success.svg?style=flat-square&logo=shield)](https://github.com/007slm/a8-devtools) [![License](https://img.shields.io/badge/License-MITNC--1.0-red.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>让 AI 在一个"改不坏、丢不了、学得会"的环境里写代码</b><br/>
  项目地图、工程规则、隔离沙箱、提交审查、经验沉淀，打包成一条流水线。<br/>
  <b>DeepSeek Harness（DSH）</b>与<b>Antigravity</b>是两个并列的一等支持宿主：共享同一份 <code>skills/</code> 与 <code>rules/</code> 真源，各有宿主适配层；Windows 本地工作台、CowFS 与治理看板是原生底座。<br/>
  适合同时维护多个仓库、用 AI 写代码、又不想放弃工程控制的开发者。
</p>

[看界面](#-界面巡览) • [它解决什么](#-它解决什么) • [一条流水线](#-一条流水线) • [为什么是它](#-为什么是它) • [DeepSeek Harness 集成](#deepseek-harness-集成) • [Antigravity 支持](#antigravity-支持) • [快速上手](#-快速上手) • [深入了解](#-想深入了解)

**独立项目声明**：a8-devtools 不是 DeepSeek 或 Antigravity 的官方产品，也没有官方背书；DeepSeek Harness、DeepSeek 与 Antigravity 的名称和权益归各自权利人所有。

</div>

## 目录

- [它解决什么](#-它解决什么)
- [界面巡览](#-界面巡览)
- [一条流水线](#-一条流水线)
- [为什么是它](#-为什么是它)
- [共享内核与宿主对照](#共享内核与宿主对照)
- [DeepSeek Harness 集成](#deepseek-harness-集成)
- [Antigravity 支持](#antigravity-支持)
- [快速上手](#-快速上手)
- [想深入了解](#-想深入了解)
- [参与贡献与许可协议](#-参与贡献与许可协议)

---

## 🎯 它解决什么

| 你的日常 | 它怎么帮 |
| :--- | :--- |
| 同时开好几个仓库，AI 每次都要重新问"这是哪个项目、依赖谁" | **项目地图**：一次登记仓库、角色和依赖，之后按需下钻，不用把整个宿主机塞进上下文 |
| 规则写在脑子里，换个会话就忘；这个 IDE 调好，那个 IDE 又重来 | **规则只写一次**：Antigravity 与 DeepSeek Harness 共用同一份技能和红线 |
| 想让 AI 大胆改，又怕改坏源仓库、占满 C 盘 | **秒级工作区**：每个改动独立一份，改坏直接删，源仓库不动，磁盘只按差异层占用 |
| 提交前没人把关，AI 改完就推 | **提交前机器先审**：机械检查加架构裁决，再交给人拍板 |
| 踩过的坑、做过的决策，下次还要重来 | **经验持续沉淀**：知识库、工作记录、每日提案、夜间整理 |

---

## 📸 界面巡览

> 真实运行界面，每个菜单一张。点击图片可查看原图。图中数值仅用于界面展示，不是实测性能或收益数据。

[![仓库地图](assets/screenshots/repo-map.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/repo-map.webp?raw=true)

<sub>**仓库地图**：多仓库角色、Git 状态与文档计数一屏看清</sub>

[![规则规范](assets/screenshots/rules.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/rules.webp?raw=true)

<sub>**规则规范**：规则、检查与判定分开管，预算一眼可见</sub>

[![终审记录](assets/screenshots/reviews.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/reviews.webp?raw=true)

<sub>**终审记录**：AI 改动的事后复盘与通过率</sub>

[![上下文漂移](assets/screenshots/drift.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/drift.webp?raw=true)

<sub>**上下文漂移**：自动发现规则与文档冲突</sub>

[![可观测](assets/screenshots/observability.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/observability.webp?raw=true)

<sub>**可观测**：门禁趋势、置信度与提案采纳率</sub>

[![每日提案](assets/screenshots/proposals.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/proposals.webp?raw=true)

<sub>**每日提案**：每天一份 AI 改进建议，四态流转</sub>

[![知识大脑](assets/screenshots/brain.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/brain.webp?raw=true)

<sub>**知识大脑**：个人知识库、双向链接与素材收件箱</sub>

[![代码审核](assets/screenshots/code-review.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/code-review.webp?raw=true)

<sub>**代码审核**：提交前逐行审 Diff，批注直接回传 AI</sub>

[![虚拟镜像映射](assets/screenshots/workspaces.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/workspaces.webp?raw=true)

<sub>**虚拟镜像映射**：秒级工作区与实时磁盘节省</sub>

[![Hosts 维护](assets/screenshots/hosts.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/hosts.webp?raw=true)

<sub>**Hosts 维护**：本地域名一键切换</sub>

[![偏好设置](assets/screenshots/settings.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/settings.webp?raw=true)

<sub>**偏好设置**：任务栏网速条、开机自启与远控提醒</sub>

[![内核与驱动](assets/screenshots/doctor.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/doctor.webp?raw=true)

<sub>**内核与驱动**：WinFsp / BindFlt 一键体检与安装</sub>

[![模型参数](assets/screenshots/model.webp)](https://github.com/007slm/a8-devtools/blob/master/assets/screenshots/model.webp?raw=true)

<sub>**模型参数**：裁决模型、阈值与接口端点</sub>

---

## 🔁 一条流水线

```mermaid
flowchart LR
    A["① 开工<br/>地图 · 规则 · 知识库"] --> B["② 编码<br/>独立工作区"]
    B --> C["③ 收工<br/>机器审查 + 人工审核"]
    C --> D["④ 提交<br/>一键推送"]
    D --> E["⑤ 沉淀<br/>文档 · 知识 · 遥测"]
    E --> A
```

开工前，AI 先读项目地图、工程规则、知识库和每日提案；编码时在独立工作区里改；收工前机器先跑检查和裁决；提交后经验和文档自动留下，下一轮直接复用。

这是产品的完整形态。两个宿主按各自的原生机制接入流水线：Antigravity 侧由原生插件、回合级 Stop Hook、专职子代理与夜间调度承载；DSH 侧由仓内 bundle 的共享技能、常驻规则、显式提交闸门与仅在 DSH 生效的蜂群模式承载。哪些自动、哪些需要显式触发，下面两节分别说清。

---

## ✨ 为什么是它

- **本地优先**：桌面工作台、COW 工作区、规则、知识库与看板等本地资产都保存在本机，工作台本身不要求注册本项目的账号或订阅。模型推理与按需启用的外部服务不在这个范围内：所选模型服务、DSH 宿主、可选 Decisions API、Grok 每日提案、OpenCode/Herdr 等会按各自配置访问外部服务，通常需要网络、账号、密钥或相应环境。
- **原生 Windows**：托盘、任务栏网速条、多屏冻结截图、Explorer 角标与写时复制文件系统全部原生实现；后台探测与外部命令走原生 Win32 API 或 `CREATE_NO_WINDOW`，不弹黑窗。桌面程序启动后会常驻托盘，并按设置采样网速、显示远控警示，这些是本机后台能力，不是"零后台占用"。
- **同一 harness，两个一等宿主**：Antigravity 与 DeepSeek Harness 不是"两个 IDE 共用一份插件"，而是共用 `skills/` 与 `rules/` 真源、各有宿主适配层的两个前沿。Antigravity 侧保留原生 Hook、专职子代理与看板闭环；DSH 侧有独立 bundle 与仅在 DSH 生效的"蜂群模式"并行编排。
- **敢让你试错**：写时复制工作区秒级创建，改坏了删掉即可，源仓库不被改写；实际磁盘占用取决于差异层大小，`bindflt` 直通映射是另一条路径，不等同于写时复制隔离。
- **源码可用、可改**：[MITNC-1.0（MIT + NO CLAUDE License）](LICENSE)，桌面层 Rust + Tauri 2，治理插件与 DSH 适配层为 Node.js / Python 脚本，规则和检查都放在明面上。

---

## 共享内核与宿主对照

Antigravity 支持与 DeepSeek Harness 集成不是"主线与备选"的关系，而是同一个 AI-native harness 的两个前沿：同一份 `plugins/a8-agent-mind/skills/`（12 个技能）、`rules/`（`mind-rules.md` 与 `TOKENS.md`）真源，外加同一套脚本、模板与决策规范；两边各自有一个宿主适配层，负责把这份真源接进各自的原生机制。改一次技能或规则，两边同步受益，不需要维护两份副本。

| 维度 | DeepSeek Harness 集成 | Antigravity 支持 |
| :--- | :--- | :--- |
| 适配层 | 仓内 bundle `plugins/a8-agent-mind/dsh/`（`private`，未发布，需从完整仓库安装） | 仓内原生插件 `plugins/a8-agent-mind/`（`plugin.json`、`hooks.json`、`agents/`、`sidecars/`） |
| 真源接入 | `a8-skill-root` 挂载技能根；`a8-mind` 直读 `rules/` 注入常驻提示段 | Antigravity 原生读取同一份 `skills/` 与 `trigger: always_on` 规则 |
| 宿主原生机制 | Team 任务板、`subagent` / `subagent_fork`、Goal 与 Goal Round | 回合级 Stop Hook、专职子代理、MCP、Sidecar 看板、schedule 调度模板 |
| 插件自有增强 | `a8-swarm` 独立 preset：自动开关 Team、看门狗、调度巡检 | 确定性 `stop_lint.py`、`judge_router` / Decisions API 语义闸门、夜间 `docs-sync` |
| 不提供的部分 | 无回合级 Stop Hook；`agents/*.md` 与看板面板未移植 | 不启用 `a8-swarm` 蜂群模式（仅 DSH） |

两者共享同一块原生底座：Windows 桌面工作台、CowFS、代码审核、治理看板、知识大脑与每日提案既可独立使用，也为 Antigravity 的"回到 Antigravity 整理/推进"联动提供承载。DSH 用户可以只用 bundle，不必构建工作台或安装 WinFsp。

---

## DeepSeek Harness 集成

DeepSeek Harness（DSH）侧是一等支持宿主。适配层是仓内 bundle `plugins/a8-agent-mind/dsh/`（包名 `@a8/dsh-agent-mind`，版本 `0.3.0`，`private: true`）：它把与 Antigravity 共用的 12 个技能挂进 DSH，把共享规则直读为常驻系统提示段，并提供只在 DSH 生效的"蜂群模式"Lead preset 与"蜂群执行者"worker preset。`cordis.patch.yml` 声明六条接入行：`a8-skill-root`、`a8-mind`、`a8-swarm-runtime`、`a8-swarm-worktree`（默认关闭的可选 worktree 行）、`preset-a8-swarm-worker`、`preset-a8-swarm`。DSH 集成与桌面工作台互不依赖，只装 bundle 不需要先构建工作台或安装 WinFsp。

### 从完整仓库安装 bundle

bundle 未发布到 npm 或插件市场，也不能只拷走 `dsh/` 单独分发：运行时它会从包目录向上查找仓库里的 `skills/` 与 `rules/`。

1. **Clone 完整仓库**到本地（已有本地仓库可跳过）：
   ```powershell
   git clone https://github.com/007slm/a8-devtools.git
   cd a8-devtools
   ```
2. **在 DSH 里安装**（二选一）：打开 DSH 的 **Plugins** 页 → **Add plugin** → 选择仓库内的 `plugins/a8-agent-mind/dsh/`；或让 DSH 调用 `plugin_manager` 的 `install_bundle`，目标指向同一目录。
3. **确认安装结果**：成功应返回 `application: applied`，其他状态不算成功。
4. **重启 DSH 并新开会话**：已有会话锁定启动时加载的插件与 preset 版本，不会热替换；重启是稳妥做法，新开会话是硬要求。
5. **进入蜂群模式**：只有 profile 配置了 `agent-preset-registry.selectedDefault: a8-swarm`，新会话才默认进入"蜂群模式"；其他安装或其他 profile 请在新会话手动选择。Standard 始终保留，可随时切回。

装好后请在**真实新会话**里核对：模型可见的 `a8-*` 技能只有 3 个；输入 `/a8-prompt` 等手势进入对应技能正文；让模型复述首条交互铁律，应来自 `rules/mind-rules.md`；切到"蜂群模式"后应看到 `team_task_*`、`subagent`（worker 默认进入独立的 `a8-swarm-worker` 执行者预设）、`interrupt_agent`、`create_goal` / `get_goal` / `update_goal` 等工具，不再出现 `subagent_fork`，Standard 不注入蜂群提示段，也不应再出现旧的 `swarm_run`。若报 `a8-agent-mind: skills directory not found` 或 `rules/mind-rules.md not found`，先检查安装源是否为完整仓库、是否新开了会话。

### 共享技能与常驻规则

- **技能编目**：`a8-skill-root` 把共享 `skills/` 的 12 个技能挂入 DSH（`includeDefaultRoots: false`，只贡献插件自己的技能目录），正文按需加载。模型日常可见 3 个：`a8-workflow`（研发主线与 5 份场景指南路由）、`a8-ui-design`（界面审美自动内功，无手动斜杠命令）、`a8-brain`（知识大脑；虽可见，纪律上由用户显式唤起）。
- **手动技能**：其余 9 个（`a8-prompt`、`a8-statechart`、`a8-trace`、`a8-commit`、`a8-judge`、`a8-improve`、`a8-ui-verify`、`a8-dsh-review`、`a8-herdr`）不进入日常模型可调用清单，由用户输入对应 `/a8-*` 手势时注入正文。其中 `a8-herdr` 在 DSH 宿主内严禁自调。
- **常驻规则**：`a8-mind` 直接读取与 Antigravity 共用的 `rules/mind-rules.md` 与 `rules/TOKENS.md`（剥离 frontmatter 后拼接），注册为系统提示段 `a8-mind-rules`（`order: 150`，字节上限 `24,000`，超出按行截断并附全文指针）。当前两份规则文件合计约 18 KB，会随相关模型请求常驻输入、占用真实上下文预算；字节数不等于 token 数。
- **单一真源**：DSH 没有另写一套规则副本；技能、脚本、模板、决策规范与 Wiki 只有一份真源，由两个宿主各自的适配层读取。

### 蜂群模式：事件驱动的 Coordinator + 按需派单

 "蜂群模式"是只在 DSH 生效的独立 Agent preset（`a8-swarm`，显示名"蜂群模式"），不是 `/swarm` 命令，也不是 `swarm_run` 工具。它不替换 Standard，也不是默认的全员 Deep Research。主 Agent 是 Lead，一个常驻、非阻塞、事件驱动的协调者（Coordinator），负责拆解、派单、审阅、集成、最终验收与提交；按需派单是默认工作方式：

- **普通问答、代码解释、方案讨论、单文件查阅、只读调查**：派 1 个只读 worker 做最少必要阅读、快速给结论，Lead 审查后答复；不建 Team 任务板、不建 Goal，不配独立验证、文档或风险审查，不扩成多角度 Deep Research。
- **单点低风险小修**（1–2 个文件、行为和验收清晰、无需独立环境复现）：派 1 个 worker 实现并自测，Lead 审查；需要独立复现或风险较高时最多加 1 个独立验证者（共 1–2 个 worker）。不建 Goal，Lead 不直接改。
- **多文件/多模块、行为/契约/权限/安全有实质变化，或有多个独立交付物**：才走团队通道，按独立工作流启动 2–4 个 worker；中高风险或需要独立复现时，实现任务与独立验证任务成对建卡（验证者不是实现者，只写测试、报告或隔离环境）；文档同步与只读风险审查按需加，不默认全配。
- **Lead 始终是 Coordinator，不亲自干活**：调研、分析、实现、文档和验证都派给 worker，不领取实现/研究任务；只有 worker 全部受阻或失败后才接管实现并记录原因。中高风险团队任务的首轮验证由独立验证者完成（验证者不是实现者），文档同步与只读风险审查按需参与、不包办首轮验证；Lead 保留最终证据复核、最终验收与提交；低风险小修的 worker 自测由 Lead 最终复核。
- **Lead 在事件循环上工作，任务执行中途也能追加或改向**：`subagent` 启动后立即返回，worker 默认进入 `a8-swarm-worker` 执行者预设（精简 worker persona 与工具集，不含嵌套委派、Goal、workflow、ask-user、interrupt；本模式不挂 `subagent_fork`），worker 完成通知会唤醒空闲的 Lead；每次唤醒处理一个事件（用户新消息、worker 完成通知或调度巡检），读取现场并做最小动作后结束本轮，不调用 `wait_agent` 空等或轮询。用户中途提出独立且写作用域不重叠的新需求时直接新开 worker；依赖前置任务时先在 Team 板建带 `blocked_by` 的 pending 任务，完成后再派工。修改在跑 worker 按代价从轻到重选择：`send_message` 下一步注入；`interrupt_agent` 停当前回合后再 `send_message` 唤醒；旧方向整体作废时 `interrupt_agent` 后放弃旧 worker，用 `subagent` 新开干净 worker。当前 DSH 没有给模型用的本地 worker 销毁工具，旧 worker 仍占并发容量；`subagent` 不接收目录参数、Desktop 默认未挂载 worktree 工具，worker 共享工作区，写作用域重叠的任务仍要串行。
- **只在确有并行收益时补位**：worker 完成、失败、中断或空闲后，Lead 先看板验收，再重派或启动下一批，优先用 `send_message` 复用 inactive 专家；剩余工作自然收窄为单个实现者或真实串行时结束并行，不硬凑 4–6 个。只有真实写冲突、独占共享环境写操作或明确 `blocked_by` 才串行；看门狗和调度巡检是监督资源，不计入交付并行度。
- **Goal 只给长期多轮任务**：只有长期、多阶段、预计跨多个自动 Goal Round 的任务，才由 Lead 用 `create_goal` 显式创建 Goal（不是 runtime 自动创建）。普通问答、单点小修、一次并行即可验收的任务不建 Goal，不因"用了 Team"而建。每个自动 Goal Round 开始，Lead 用 `get_goal` 与 `team_task_list` 对照 `objective`、验收标准与真实证据，达标才 `update_goal complete`；同一阻塞持续达到工具要求的连续轮数（默认 3 轮）并写清原因才标记 blocked。是否建 Goal、是否达标是 Lead 的语义判断，不是独立评估器或运行时硬保证。

### 原生能力与插件 runtime 的分工

| 能力 | 归属 | 实际做什么、边界在哪 |
| :--- | :--- | :--- |
| Team 任务板 | DSH 原生 | `team_task_create` / `team_task_get` / `team_task_update` / `team_task_list` 提供共享任务、依赖、写作用域与状态，是 Lead 与 worker 的交接面；插件不另造 DAG。 |
| 子代理与成员协作 | DSH 原生 + `a8-swarm-worker` | `subagent` 启动 worker 后立即返回，worker 默认进入独立 `a8-swarm-worker` 执行者预设（精简 worker persona 与工具集，不含嵌套委派/Goal/workflow/ask-user/interrupt；`maxDepth: 1`）；本模式不挂 `subagent_fork`。完成通知会唤醒空闲的 Lead；`send_message` 对运行中 worker 做下一步注入，`interrupt_agent` 停当前回合，`list_agents` 负责查看。当前没有给模型用的本地 worker 销毁工具，`subagent` 也不接收目录参数。 |
| Goal 目标模式 | DSH 原生 | `create_goal` / `get_goal` / `update_goal` 与 Goal Round 续行由 DSH 提供；是否建 Goal 由 Lead 判断，runtime 不创建 Goal、不驱动续行。 |
| 独立 preset | DSH 原生 `agent-preset` + 插件 persona | 注册 `a8-swarm`：Lead persona + Standard 工具集；不含 `workflow-ptc` / `tool-workflow`，没有绕过 Team 任务板的第二套并发编排。 |
| 自动开关 Team | `a8-swarm-runtime` 插件 runtime | 识别 `a8-swarm` 根会话后自动开启 Team，切离 preset 时关闭并清理状态；不改其他 Standard 会话已有的 Team 状态。首轮工具装配以真实新会话为准。 |
| 看门狗 `SwarmWatchdog` | `a8-swarm-runtime` 插件 runtime | 确定性计时器，不是 LLM：每 15 秒巡检根下子代理，连续 10 分钟无宿主可观察活动或总运行满 30 分钟即调用原生中断；同步中断失败按退避重试，最多 3 次，之后记为 `interrupt_failed`。成功中断后由 DSH 自身的 `Background subagent ... was stopped before it finished` 完成通知唤醒 Lead，看门狗不重复通知（真实 DSH E2E 已验证）；连续 3 次中断失败进入 `interrupt_failed` 时才额外按根状态投递 `source.kind='a8-swarm-watchdog'` 失败提醒（根 `running` 用 `root.inject`，根 idle 用 `root.followup`），通知失败只记 warn、不改判中断失败。它不重派、不评质量、不改任务板，可能误伤长时间无宿主事件但仍在外部正常工作的 worker，后续处置归 Lead。 |
| 调度巡检 `SwarmScheduler` | `a8-swarm-runtime` 插件 runtime | 与停滞看门狗并列常驻在同一 runtime，共用 `tickMs`（默认 15 秒）与同一份 live 子代理观测，不另起第二套轮询；巡检按 `ctx.agents.list()` 中 `status='running'` 且 `rootOf(child)===root` 的实际运行中 worker 计数，容量上限取 `capacityOf(root).limit`，不把 idle 驻留/被中断占用的槽位当成运行中；对所有 live 且仍在推进的 `a8-swarm` 根会话生效（根 `running`，或根在两次事件之间 idle 但仍有实际运行中 worker；根 idle 且无实际运行中 worker 时清零），不依赖 Goal 是否存在或处于 active/armed，不扩展到 Standard 会话。并行目标为 `min(minActiveWorkers, capacity.limit)`（`minActiveWorkers` 默认 4）：实际运行中 worker 持续低于目标达 `underuseMs`（默认 120000 毫秒，即 2 分钟）后，只提醒 Lead（根 `running` 用 `root.inject` 写入下一步，根 idle 用 `root.followup` 启动新回合并唤醒），投递一条带运行数/容量、持续时长、任务板计数、“本轮欠饱和的第 N 次提醒”和“派完工结束本轮、不用 wait_agent 空等或轮询”的非人类提醒；此后每 `nudgeCooldownMs`（默认 180000 毫秒，即 3 分钟）可重复提醒。措辞按次数分三档：第 1 次要求 Lead 先判断当前工作是否真的不能拆分，逐项找出还能并行的独立工作流（现场诊断、数据修复、独立验证、文档等），能拆就立刻派工或补位，确不可拆要写明具体 `blocked_by`、独占写资源或真实串行依赖；第 2 次指出“并行度未恢复”，禁止把上述工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作；第 3 次起为“并行度持续欠饱和”，要求下一条回复先给出并行决策再继续其他工作。恢复达标、根 idle 且无运行中 worker、被清理或切离 preset 时清零起始时间、冷却与次数，恢复后重新累计满 `underuseMs` 并从第 1 次重新计；提醒成功投递后才推进次数与冷却，投递失败（`inject`/`followup` 抛错）不消耗次数并在下一 tick 重试。它只提醒，不自动建任务、不启停 worker、不改 Team，也不保证并行度；轻量派单若在运行中的蜂群根里持续欠饱和也会收到提醒，确不可拆时 Lead 写明具体理由即可，不为凑人数硬拆。真实多会话中 DSH 如何渲染/唤醒该提醒与 Lead 的实际响应尚未验证。 |

**可选工作树隔离（默认关闭）**：在启动 DSH 前设置环境变量并重启 DSH、再新开会话后，`A8_SWARM_WORKTREE=1` 才启用 `a8-swarm-worktree` 宿主行与 Lead 的 `enter_worktree`/`exit_worktree` 工具（`A8_SWARM_GIT` 可指定 Git，默认 `git`；`A8_SWARM_NODE` 可指定 node，默认 `node`）。Windows 示例：`$env:A8_SWARM_WORKTREE="1"`、`$env:A8_SWARM_GIT="$env:LOCALAPPDATA\GitHubDesktop\app-3.5.4\resources\app\git\cmd\git.exe"`、`$env:A8_SWARM_NODE=(Get-Command node).Source`（GitHub Desktop 版本号按本机实际目录替换）。Lead 按 `enter_worktree(任务名)` → `subagent`（子代理继承当前目录）→ `exit_worktree` 顺序让 worker 在独立工作树执行，再派 worker 集成验证。需要现代 Git：本机系统 Git 2.20.1 不兼容（实测用 GitHub Desktop 自带 Git 2.47.3 + `danger-full-access` 通过，`workspace-write` 可能受 Windows ACL 限制）；默认关闭时工具不可见，DSH worktree 运行时不自动合并或清理分支。

另外，只有确认的 P1/阻断缺陷才立即拆成独立修复任务与独立验证任务，未确认的候选先开最小验证任务；看门狗与调度巡检是提醒和中断机制，不是自动修复器或质检员，分工、补位与 Goal 判断仍靠 Lead 的提示词纪律，不是运行时硬强制。

### 有机会减少等待，但不保证更快

仓库里**没有任何 DSH 蜂群对单代理的耗时、吞吐、token、成本或成功率基准**，所以这里只谈机制，不给百分比或倍数承诺。

- **有机会受益**：任务能拆成多个写入范围互斥的独立工作流；任务板持续有就绪工作且 Lead 及时验收补位；跨多轮的长任务靠 Goal 与共享板保持目标不漂移；worker 长时间无宿主动作时由看门狗中断、释放并发槽位；规则共享、技能正文按需加载。
- **也可能更慢更贵**：每个 worker 都增加模型调用、token 与费用；强串行、小任务或需求不清的任务，组队、建板、审阅与集成的固定成本可能超过收益；集成与验收本身会成为瓶颈；常驻规则仍占上下文。实际墙钟还受模型响应、外部 API 限流、宿主容量与工具耗时影响。是否并行要看任务、模型、容量与账单，不能只看开关。

### DSH 侧边界与未移植能力

| 关注点 | 现实边界 |
| :--- | :--- |
| 发布与安装 | 未发布 npm/插件市场；必须从完整仓库安装，不能只拷 `dsh/`；bundle 是 Node.js/JS 适配层，目前只在 Windows 环境核验。 |
| 回合级 Stop Hook | 不挂 Antigravity 的 Stop Hook，`hooks.json` 在 DSH 不生效；机械 Lint 归 `/a8-commit` 第 2 步与仓库门禁，不会每回合自动拦截。 |
| 提交与语义审查 | `/a8-commit`、`/a8-judge` 都由用户显式触发，需 Git、Node、Python 3（如 `py -3`）、目标仓编译/单测/Lint 与按需 Decisions API 凭据（`config.json` 或 `GEMINI_API_KEY`）。默认 `/a8-commit` 的语义段先由 `judge_router.py` 路由、`decisions_client.py` 调 Decisions API 初筛，告警或高危面才由 `arch-judge` 结合文档与调用链终审；`arch-judge` 未原生移植，需用通用 `subagent` 携带角色与红线适配，完整六步流程尚待 DSH 端到端验收。 |
| 未移植的子代理 | `agents/arch-judge.md`、`docs-sync.md`、`dsh-reviewer.md` 仍是 Antigravity 的 frontmatter 契约，未移植为 DSH 原生子代理。 |
| 看板、知识大脑面板与卡片 | `sidecars/panel` 看板、Brain 的 Antigravity 面板与"回到 Antigravity 整理/推进"未移植；`<agent-embed>` 只在 Antigravity 生效，DSH 用普通 Markdown 或 `present`。DSH 可用通用文件工具读写 Wiki 文件（默认插件根 `wiki/`），但没有面板、一键唤起与自动入库闭环，完整入库与体检未端到端验证。 |
| 夜间整理与自动沉淀 | DSH bundle 没有接入每晚 20:00 的 `scan_docs_sync.mjs` / `docs-sync` 自动梳理；需要时仍可在仓库手动运行脚本，提交、复盘、文档收口由用户显式触发。 |
| 外部审查与执行引擎 | `a8-dsh-review` 依赖 Antigravity 的 `dsh-reviewer`、Herdr GUI（`herdr-app`）与 OpenCode，不是 DSH 开箱能力；`a8-herdr` 在 DSH 宿主内严禁自调；`a8-ui-verify` 只提供流程，不随包提供浏览器或 Playwright，`browser` 子代理未在 preset 声明，需目标仓已有脚本与浏览器环境或由宿主额外提供。 |
| 其他使用边界 | `a8-statechart` 脚本零第三方依赖，但示例路径是维护者机器特定；`a8-commit` 技能里的脚本示例同样需换真实路径；Mermaid 在 DSH 聊天中的渲染未验证；`a8-improve` 的真实写盘与历史会话检索范围未端到端验证。 |
| 当前验证到哪一步 | `swarm-preset.test.mjs` 1/1、`swarm-runtime.test.mjs` 23/23、`repo-map-injection.test.mjs` 13/13 共 37/37 通过（`swarm-preset.test.mjs` 校验 Lead/Worker 双预设、无 `subagent_fork`、worktree 环境门禁；`swarm-runtime.test.mjs` 中调度器 10 项，其余覆盖自动开关 Team、看门狗中断/通知与退避等）；运行时单测均为假上下文与假时钟的接线逻辑单测；调度器用例覆盖无 Goal 也提醒（含 0/1/3 个 running）、Goal 任意状态不阻断不重置且巡检不读取 Goal、目标随容量缩放与默认/自定义阈值、默认 120000 毫秒触发与 180000 毫秒重复节奏、第 1/2/3/4 次提醒的分档文案与事件循环提示、根 idle 但仍有运行中 worker 时继续巡检、idle 驻留/被中断槽位不计入实际运行数（占用 4 槽但仅 1 个运行仍会提醒）、根 idle 且无运行中 worker 时清零并重新从第 1 次计、不补发陈旧提醒、`forget` 清理，以及 `inject`/`followup` 抛错时记日志、不消耗次数并在下一 tick 重试；看门狗成功中断时不重复发 `a8-swarm-watchdog` 通知（由 DSH 原生 stopped 完成通知唤醒 Lead）、连续 3 次中断失败进入 `interrupt_failed` 时按根状态用 `followup`/`inject` 发出失败提醒。另已用安装版 DSH `0.3.0-rc.5` 的 headless 组合与本地 mock LLM 跑通真实 Agent 循环的十组隔离 E2E：首轮工具与 persona（隔离组合下 Lead 31 个、worker 21 个工具，worker 使用独立 `a8-swarm-worker` 执行者预设）；非阻塞派单后完成通知唤醒；idle 根由调度巡检 `followup` 唤醒并追加第二个 worker；看门狗中断后由 DSH 原生 stopped 通知唤醒且不重复通知；用户中途追加需求后新增 worker；在途 `send_message` payload 进入下一请求；`interrupt_agent` 后 `send_message` 恢复；真实 Team 板 `team_task_create` → worker `claim` → `complete`；Goal Round 自动续行；模式 C 中断旧 worker 后用 `subagent` 重开干净 worker（新请求不含旧 prompt）；以及 opt-in worktree（`A8_SWARM_WORKTREE=1` + GitHub Desktop 自带 Git 2.47.3 + `danger-full-access` 下 `enter_worktree` 创建 `e2e-wt` → worker 请求 cwd 含 `worktrees/e2e-wt` → `exit_worktree` 回主仓 → worker 完成唤醒；默认关闭时 `enter_worktree`/`exit_worktree` 不可见）。真实 Desktop GUI 新会话、真实模型响应质量/成本与工作树自动合并/清理尚未实测，更不是性能基准。真实首轮工具装配、9 个手动技能的斜杠正文注入、真实模型是否遵守按需派单、事件循环与 Goal 判断仍需在真实新会话逐项确认。 |

---

## Antigravity 支持

Antigravity 侧同样是一等支持宿主。`plugins/a8-agent-mind/` 本身就是一个 Antigravity 原生插件：`plugin.json` 声明元信息与建议提示词，`hooks.json` 挂回合级 Stop Hook，`agents/*.md` 是三个专职子代理，`mcp_config.json` 预加载漂移传感器，`sidecars/panel/` 提供看板侧栏；`skills/`、`rules/`、`scripts/`、`templates/` 与 DSH 共用同一份真源。DSH 的 `dsh/` 适配层没有改动这些清单，Antigravity 侧也不启用蜂群 preset；两者不是主备或替代关系。

### 安装与原生入口

- **放置位置**：把整个 `plugins/a8-agent-mind/` 安装或挂载到 Antigravity 的用户插件目录——Windows 为 `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind`，Linux/macOS 为 `~/.gemini/config/plugins/a8-agent-mind`。本仓维护者机器通过 `bindflt` 直通映射把仓库目录挂到该位置，改仓库即时映射；其他环境请保持整个插件目录完整就位，再按 Antigravity 的插件加载方式重载并新开会话。不要只拷 `skills/`：hooks、agents、sidecars 与 scripts 都按插件根相对路径查找。
- **插件清单**：`plugin.json` 当前版本 `1.6.0`，显示名 `A8 Agent Mind Dashboard`，带 7 条 `suggestedPrompts`（头脑风暴、Herdr 执行、提交、决策账本、深度终审、复盘、UI 验证）。`config.json` 保存 Decisions API 的裁决模型 `gemini-decision-1`、端点、超时与置信度阈值 `0.85`，密钥经环境变量占位 `${GEMINI_API_KEY}` 读取。
- **预加载 MCP**：`mcp_config.json` 注册零依赖 MCP 服务器 `a8-agent-mind-drift`（`mcp/drift_sensor.mjs`），只暴露 `report_inconsistency(category: "conflict" | "stale")`，把日常撞见的规则/文档冲突与过时失配静默追加到 `${PLUGIN_DATA}/context_drift.jsonl`，供看板"上下文漂移"与夜间 `docs-sync` 消费；不暴露重复类上报，避免无谓轮次。
- **看板侧栏**：`sidecars/panel/sidecar.json` 声明 `has_web_ui: true` 与 `SIDECAR_UI_ENTRYPOINT_AUX_PANE`，由 Antigravity 的 Sidecar 进程托管或透传同源看板；桌面工作台、进程内 `:18765` 看板与插件侧栏加载的是同一份前端构建产物。

### 共享技能与自动工作流

Antigravity 读取与 DSH 完全相同的 12 个 `a8-*` 技能与两份规则真源，触发方式由 Antigravity 的原生清单决定：

- **常驻规则**：`rules/mind-rules.md` 与 `rules/TOKENS.md` 均带 `trigger: always_on` frontmatter，由 Antigravity 随会话注入，覆盖沟通铁律、架构红线、文档治理与 Token 节流；DSH 的 `a8-mind` 直读的是同一份文件。红线要求常驻 Rule 文件不超过 `20,000 B`（防 24 KB 截断），DSH 的 `a8-mind` 另有 `24,000` 字节的段落上限。
- **自动内功**：`a8-workflow` 在写代码、修 Bug、查报错、分析源码、重构或性能排障前默认加载，并路由到 `analyze`、`bug-fix`、`perf`、`feature`、`long-task` 五份场景指南；`a8-ui-design` 在新建或重构页面、看板与前端交互时自动生效（`disable-slash-command: true`，无手动斜杠命令）。
- **知识大脑**：`a8-brain` 保留模型可见，支持自然语言触发或 `/a8-brain`，由用户显式唤起，整理默认位于插件根 `wiki/` 的 LLM Wiki（`SCHEMA.md` 整理规范、`index.md` 导航索引、`raw/` 收件箱、`pages/` 互链知识页），也可从看板一键回到 Antigravity 整理、头脑风暴或体检。
- **手动斜杠技能**：其余 9 个统一 `disable-model-invocation: true`，不进入日常模型清单，由用户手敲 `/a8-prompt`、`/a8-statechart`、`/a8-trace`、`/a8-commit`、`/a8-judge`、`/a8-improve`、`/a8-ui-verify`、`/a8-dsh-review`、`/a8-herdr` 触发；其中 `/a8-herdr` 用于外部执行编排，`/a8-dsh-review` 用于只读跨文件深度终审，二者都经 Herdr GUI 的可见标签页调度 OpenCode。
- **日常文档同步**：开发中触及架构、契约、状态机或深层根因时，当前会话先写 `docs/records/` 工作记录，并顺手轻更 `docs/evergreen/`、`docs/verify.md` 与 `AGENTS.md`，不为此另起 `docs-sync` 子代理；全量校准交给夜间慢轨。

### 常用入口速查

| 我想…… | 在 Antigravity 里怎么触发 |
| :--- | :--- |
| 按研发流程写功能、修 Bug 或做性能排障 | 直接描述任务，`a8-workflow` 自动路由到对应场景指南 |
| 把需求想深、重写成可执行提示词 | `/a8-prompt`（只改写、不直接改代码） |
| 头脑风暴、查/整理/体检知识库、概念定名 | `/a8-brain`，或从看板"知识大脑"一键回到 Antigravity |
| 穷举状态机、找最短反例或画状态转换图 | `/a8-statechart` |
| 提交代码并走质量闸门 | `/a8-commit`（默认含语义审查；`fast` 仅跳过语义段，`nopush` / `onlycommit` 只本地提交） |
| 语义红线体检 / 跨文件深度终审 | `/a8-judge` / `/a8-dsh-review`（后者经 Herdr GUI 可见标签页调用 OpenCode） |
| 独立 UI 验收 / 外部 Herdr 执行 / 决策账本 / 经验复盘 | `/a8-ui-verify` / `/a8-herdr` / `/a8-trace` / `/a8-improve` |

### 回合级 Stop Hook 与提交闸门协作

Antigravity 侧把防线拆成三层，各自在明确时机执行：

- **回合级 Stop Hook（确定性 Lint）**：`hooks.json` 注册 `a8-repo-lint` 的 `Stop` 钩子，执行 `py -3 hooks/stop_lint.py`（超时 25 秒）。它不调 LLM、不联网、0 Token：纯问答或本轮无写入、目标仓没有 `scripts/lints/`、或检查全绿时静默放行；发现违规才返回 `continue` 并附报错与改法，驱动当场修复；`continuationActive` 防死循环。它只做机械检查，不替代语义审查。
- **提交闸门 `/a8-commit`**：由用户显式发起（AI 不得擅自提交），依次走敏感/无关文件拦截 → 目标仓编译、单测与 `scripts/lints/` → 语义审查 → 文档收口 → 原子拆分与无 AI 署名提交；通过后默认推送 origin 当前分支。仅显式 `fast` 跳过第 3 步语义审查（敏感文件与确定性门禁仍强检），`nopush` / `onlycommit` 只本地提交。
- **语义红线审查 `/a8-judge`**：只在默认 `/a8-commit` 的 Step 3 自动接入，或用户显式输入 `/a8-judge` 时运行，平时严禁 AI 自动触发。`judge_router.py` 先按 Diff 路由维度与相关文档，`decisions_client.py` 再按需调 Google Gemini Decisions API 做概率初筛，告警或高危面由专职子代理 `arch-judge` 结合 `AGENTS.md`、常青文档、完整源码与上下游调用链终审；`VIOLATED` 必须修，`REQUIRES_APPROVAL` 交人拍板。它不是每次全跑架构终审，也不是自动质量保证。

### 专职子代理与 Antigravity 原生闭环

| 能力 | Antigravity 侧形态 |
| :--- | :--- |
| 专职子代理 | `agents/arch-judge.md` 负责语义红线终审；`agents/docs-sync.md` 在隔离干净上下文中对照真实源码梳理常青文档、验证地图、术语表与仓库地图；`agents/dsh-reviewer.md` 通过共享基础库 `scripts/herdr_runner.mjs` 在 Herdr GUI 的 `review-<repo>` 可见标签页调度 OpenCode（DeepSeek）做只读跨文件终审，最多 3 轮、分歧早停，报告归档 `reviews/`。三者 frontmatter 均显式声明 `subagent: true`、`mainAgent: false` 与工具清单。 |
| 夜间文档整理 | `templates/nightly-evergreen-docs-sync.sidecar.json` 是 Antigravity 的夜间慢轨模板：`builtin: schedule` 按 `CRON_TZ=Asia/Shanghai 0 20 * * *` 每天 20:00 经 `agentapi new-conversation` 唤起 `docs-sync`。先跑 `scripts/scan_docs_sync.mjs` 增量预检：无变更且体检通过的在管仓直接跳过；仅对 `needs_review` 的仓以"真实源码 > 工作记录 > 旧文档"全量校准，修断链、处理失效记录横幅、给超预算常驻 Rule 瘦身，门禁全绿后 `--mark-done` 推进水位。它只写盘、不 commit/push，不改业务源码与状态为"进行中"的记录。模板内是维护者机器的绝对路径与权限授权，其他机器需按自己的仓库与插件路径改写后再启用。 |
| 经验沉淀与复盘 | `/a8-improve` 显式触发，主会话零子代理复盘当前现场并抽查近期历史会话，把真实纠偏按"架构消除 > 编译器类型 > 静态 Lint > 语义 Decision/行为单测 > 自然语言规则"沉淀或清理，必须经交互卡片编号确认后才落盘；`/a8-trace` 产出 7 列 TSV 决策账本（默认落 `logs/trace-*.tsv`）；`a8-dsh-review` 的终审报告归档 `reviews/`，知识大脑与双层文档承载长期经验。 |
| 看板与知识闭环 | 插件 Dashboard（Sidecar）与桌面工作台、进程内看板同源，展示仓库地图、规则预算、终审记录、上下文漂移、可观测（门禁趋势、Decisions API 置信度、Token 负载、提案采纳）、每日提案与知识大脑。每日提案汇聚的是外部 Grok 每日工程复盘产出的改进建议，按待推进、推进中、已采纳、暂不采纳四态跟进，并可带批注回到 Antigravity 推进；它不是 DSH 蜂群自动产出的提案流。 |

### 在 Antigravity 里怎么走完一轮

下面是一条典型路径（走法示意，不是实测记录）；哪些环节发生取决于任务与你的显式指令：

1. **开工**：`a8-workflow` 先路由任务类型（analyze / bug-fix / perf / feature / long-task）；要先打磨需求用 `/a8-prompt`，要头脑风暴或查知识库用 `/a8-brain`，要穷举状态机用 `/a8-statechart`。常驻红线要求先查项目地图与常青文档，再动工。
2. **编码**：由 Antigravity 直接读写目标仓、运行命令；想隔离试错时，可在桌面工作台的 CowFS 工作区里改，源仓库不被改写。
3. **回合收工**：Stop Hook 静默跑目标仓 `scripts/lints/`，违规当场回传改法与报错；触及架构、契约、状态机或深层根因的改动，同步写 `docs/records/` 工作记录并顺手轻更 `docs/evergreen/`、`docs/verify.md` 与 `AGENTS.md`。
4. **提交前**：你显式输入 `/a8-commit`；它依次做敏感/无关文件拦截、确定性门禁、按需的 Decisions API 初筛与 `arch-judge` 终审、文档收口，最后原子提交并按需推送；有 `VIOLATED` 或 `REQUIRES_APPROVAL` 会停下请人处理。
5. **提交后与夜间**：需要跨文件因果链复盘时用 `/a8-dsh-review` 由 Herdr GUI 中的 OpenCode 只读出报告；需要经验升格或规则清理时用 `/a8-improve`，经交互卡片编号确认后落盘；每晚 20:00 的夜间任务只对有变动的仓库做 `docs-sync` 全量校准，只写盘不提交。
6. **看板回看**：在桌面工作台、进程内看板或插件侧栏查看仓库地图、规则预算、终审记录、上下文漂移、可观测指标、每日提案与知识大脑，把需要推进的事项带回 Antigravity 继续处理。

### Antigravity 侧适用场景与边界

- **适合**：希望把工程治理直接嵌入 Antigravity 日常会话的开发者——每轮改动后自动跑目标仓确定性 Lint，提交前显式走 `/a8-commit` 闸门，需要专职 `arch-judge`、`dsh-reviewer` 与 `docs-sync` 子代理，或依赖夜间 20:00 自动文档校准、交互确认卡片、插件侧栏看板与知识大脑的团队。
- **外部依赖**：`/a8-judge` 与 `/a8-commit` 语义段需要配置好的 Decisions API 凭据（如 `GEMINI_API_KEY`）、Python 3、Node.js、Git 与目标仓门禁（`/a8-commit` 的脚本步骤如 `scan_docs_sync` 推进文档水位会调用 `node`）；`/a8-herdr` 与 `/a8-dsh-review` 需要外部 `herdr-app` GUI、`hc`、`opencode` 与可用的 Herdr GUI 标签页；`/a8-ui-verify` 不随包提供浏览器或 Playwright，需目标仓已有脚本与浏览器环境；回合级 Stop Hook 需要目标环境可执行 `py -3`。
- **与 DSH 的分界**：Antigravity 侧不启用蜂群模式（`a8-swarm` 仅 DSH），也没有 DSH 的 Team 自动开关、看门狗与调度巡检；反过来，DSH 不会自动继承 Antigravity 的回合级 Stop Hook、`agents/*.md` 子代理、Sidecar 看板、一键回 Antigravity 与夜间自动梳理。共享的是真源，不是运行形态。
- **与桌面工作台的关系**：Windows 桌面工作台、CowFS 与治理看板可独立于 Antigravity 使用；"回到 Antigravity 整理/推进"、知识大脑的一键唤起与夜间 `agentapi` 调度则需要对应的 Antigravity 环境。截图与界面中显示的数值仅用于展示，不是实测收益或性能数据。

---

## 🚀 快速上手

> 两个宿主插件都可以脱离桌面工作台单独安装；只用桌面工作台也不需要先启用任一宿主插件。DSH 安装见上文的 [DeepSeek Harness 集成](#deepseek-harness-集成)，Antigravity 安装见 [Antigravity 支持](#antigravity-支持)。本节面向普通使用者的桌面工作台。

```powershell
git clone https://github.com/007slm/a8-devtools.git
cd a8-devtools
.\start.bat
```

1. 首次运行会自动构建并启动工作台：`start.bat` 在 `target\release\a8-devtools.exe` 已存在时直接启动，否则先执行 `cargo build --release --workspace`，需要本机 Rust/Cargo 工具链，耗时取决于机器与依赖缓存。
2. 打开「设置 → 内核与驱动」，点一键安装 WinFsp；也可以管理员运行 `scripts\install_driver.bat`，确认 `winfsp` 服务已启动。
3. 在「仓库地图」登记你的项目，开始用。未受 Git 管理的仓库会提示 `无 Git`，此时 Diff 审核与 `/a8-commit` 不可用。

<details>
<summary>只用命令行？</summary>

```powershell
cowfs service-setup
cowfs doctor
cowfs link E:\BaseRepo E:\Workspaces\FeatureA
cowfs status E:\Workspaces\FeatureA
cowfs unlink E:\Workspaces\FeatureA
```

- `service-setup` 需管理员权限，一次性写入 WinFsp 的 Mount Manager 登记开关；未登记时挂载点内可能能读写但 `canonicalize` / `realpath` 失败（`ERROR_UNRECOGNIZED_VOLUME`），`cowfs link` 会前置拦截并提示，不会静默退回 junction 挂载。
- `doctor` 检查驱动与就绪状态；`link` 建写时复制工作区；`status` 查看状态；`unlink` 解除映射。若 `cowfs` 不在 `PATH`，可用 `target\release\cowfs.exe` 或 `cargo run -p cowfs --` 代替。

</details>

> 只支持 Windows 10 / 11 x64；首次使用写时复制工作区需要安装 WinFsp（仓库里自带安装包）。实际磁盘占用取决于差异层大小，不是零占用。

---

## 📚 想深入了解

- [项目术语表](docs/glossary.md)：先把概念对齐
- [验证地图](docs/verify.md)：改哪块要跑哪些真实测试
- [平台与存储](docs/evergreen/platform-and-storage.md)：写时复制工作区怎么工作
- [桌面与网速](docs/evergreen/desktop-tray-and-settings.md)：网速条、截图、红带
- [看板与工作流](docs/evergreen/dashboard-and-workflows.md)：代码审核、提案、知识库
- [Agent Mind 治理](docs/evergreen/agent-mind-governance.md)：规则、审查、夜间整理
- [架构地图](AGENTS.md)：仓库级开发入口
- [DSH 集成详细说明](plugins/a8-agent-mind/dsh/docs/DETAIL.md)：六条接入行（含默认关闭的可选 worktree 行与 Lead/Worker 双 preset）、蜂群 runtime、验证清单与边界
- [插件总说明](plugins/a8-agent-mind/readme.md)：Antigravity 与 DSH 双宿主安装、技能路由、脚本与治理工作流

---

## 🤝 参与贡献与许可协议

本项目自有部分以 [MITNC-1.0（MIT + NO CLAUDE License）](LICENSE) 发布，欢迎 Issue 与 Pull Request。这是 source-available 许可证，不是 OSI 认可的开源许可证：仅排除 Anthropic 及许可证列明的 Claude 相关主体，其他主体仍按 MIT 式条款获授权。仓内改编自 pstack 的部分、打包的第三方依赖及其他有独立版权声明的部分，仍受各自原许可证约束；此前已按 MIT 发布的版本仍适用当时的 MIT 授权。

- 动手前先读 [AGENTS.md](AGENTS.md) 的架构地图与红线；
- 改动后按 [docs/verify.md](docs/verify.md) 跑对应验证；
- 提交前用 `/a8-commit`，不要绕过敏感文件拦截与编译门禁。在 DSH 中它需要用户显式触发，且不挂回合级 Stop Hook；在 Antigravity 中回合级 Stop Hook 只做确定性 Lint，语义闸门仍由 `/a8-commit` 显式驱动。
