# A8 Agent Mind (`a8-agent-mind`)

> **面向自主智能体的工程良知与持续演进心智中枢**（12 大核心技能：2 个自动内功 + 10 个手动大招）。融合**精简研发主线工作流 (`a8-workflow`)**、**事前提示词深化重写 (`/a8-prompt`)**、**个人 LLM Wiki 知识大脑 (`/a8-brain`)**、**高危状态机穷举检验与状态图 (`/a8-statechart`)**、**Herdr GUI 编排与 OpenCode/DeepSeek 外部执行 (`/a8-herdr`)**、**开发决策过程 TSV 账本 (`/a8-trace`)**、**Google Gemini Decisions API 架构红线裁决 (`/a8-judge`)**、**跨文件有界深度终审 (`/a8-dsh-review`，当前依赖 Antigravity 的 `dsh-reviewer`、Herdr GUI 与 OpenCode)**、**标准化 Git 提交强制门禁 (`/a8-commit`)**、**经验沉淀与规则库清理 (`/a8-improve`)**、**独立 UI 验证 (`/a8-ui-verify`)**、**UI 设计规范 (`a8-ui-design`)**、**全局文档与双层仓库地图治理规范 (`mind-rules.md`)** 及 **DSH 蜂群 Agent preset（蜂群模式）**。

---

## 解决的核心痛点

1. **提交前强制红线闸门 (`/a8-commit` + `a8-judge`)**：彻底卸载每轮对话结束的 `Stop` Hook，日常编码零打扰；默认 `/a8-commit` 提交代码前**强制**跑完「敏感文件拦截 → 确定性 Lint → `judge_router.py` 路由 + Google Gemini Decisions API 初筛 → 告警/高危面 `arch-judge` 全仓语义终审 → 文档收口」（支持用户显式传 `fast` 仅跳过语义红线审查、`nopush` 仅本地提交，亦可开发途中手动 `/a8-judge`）；
2. **快慢双轨文档、共享术语表与地图治理 (The Blueprint)**：全局 `mind-rules.md` 确立 **共享术语表 (`docs/glossary.md`) + 验证地图 (`docs/verify.md`) + 常青文档 (`docs/evergreen/*.md`) + 按日期工作记录 (`docs/records/YYYYMMDD-*.md`) + 暂缓区 (`docs/deferred/`)** 分域结构；不在术语表中的非通用概念须补入术语表或用普通话直接解释，严禁未定义黑话；日间开发与 `/a8-commit` 提交前由当前对话顺手轻更新常青与地图（不额外起子代理），每晚 20:00 定时任务配合 `scripts/scan_docs_sync.mjs` 与 `docs-sync` 对有变动仓库做全量深度梳理（仅写盘不提交）；
3. **主动经验精炼与规则库体检 (`/a8-improve`)**：彻底取消回合级静默/弹窗打扰，只需输入 `/a8-improve`，由 Agent 自主决定按需抽查本机近期历史会话做跨会话交叉验证（确认是否值得沉淀）、提取五维纠偏信号、优先升格为静态检查并同步清理无效/冲突/重复规则，经交互式卡片编号确认后落盘；
4. **独立界面验证与跨文件深度终审 (`a8-ui-verify` / `a8-dsh-review`)**：标准化目标仓库 `scripts/tests/ui-verify/` 与 `logs/ui-verify/`，提供 `/a8-ui-verify` 界面验收流程（不随包提供浏览器/Playwright，需目标仓库已有脚本与浏览器环境）；`/a8-dsh-review` 的当前闭环依赖 Antigravity 的 `dsh-reviewer`、Herdr GUI 与 OpenCode，不是 DSH 开箱能力，终审流程默认 `medium` 推理深度并预打包 diff 摘要；
5. **上下文防火墙 (Context Firewall)**：研发期测试静音，杜绝海量测试报错冲垮主会话；全量单测与静态审查隔离在 Subagent 沙箱中用完即焚，彻底根除拆东墙补西墙的降智死循环。

---

## DSH 蜂群模式（`a8-swarm` preset）

蜂群模式把 DSH 当成一个可调度的软件团队来用：你只给结果要求，主会话里的 Lead 负责拆解、建共享任务、派单、审阅、集成和最终验收；worker 在共享任务板上领任务，并行完成具体工作。它只给 DSH 使用，不改 Antigravity 的运行清单和共享技能真源。

蜂群模式不是 `swarm_run` 工具，也不是全局提示段，而是一个独立 Agent preset（显示名“蜂群模式”）。旧的自建调度器工具已经删除。DSH 原生提供 Team 任务板、`subagent` / `subagent_fork`、成员消息与中断、Goal；本插件的 `a8-swarm-runtime` 提供蜂群根的自动开关 Team、`SwarmWatchdog` 看门狗与 `SwarmScheduler` 调度巡检：

- **共享任务板（DSH 原生）**：`team_task_create` / `team_task_get` / `team_task_update` / `team_task_list`；任务带验收标准、写作用域和 `blocked_by` 依赖，是 Lead 和 worker 之间唯一的交接面。
- **子代理与消息（DSH 原生）**：`subagent` / `subagent_fork` 启动 worker，`send_message` / `list_agents` / `interrupt_agent` 负责沟通、查看成员与停止跑偏成员；worker 自包含任务 ID、角色、写入范围和验收证据，完成后更新共享任务。
- **目标模式（DSH 原生）**：由 Lead 判断任务足够复杂后显式调用 `get_goal` / `create_goal` 创建目标，不是 runtime 自动创建；worker 完成后 Goal Round 自动叫醒 Lead 对照目标和真实证据。
- **自动开关 Team 与看门狗（插件 runtime）**：`a8-swarm-runtime` 只对 `a8-swarm` 根会话开启 Team，并在切离 preset 时关闭；`SwarmWatchdog` 监测该根下的 subagent 活动，停滞或超时后调用原生 `interrupt`。`SwarmScheduler` 调度巡检与看门狗并列常驻在同一 runtime，共用 `tickMs` 与同一份容量计数，不依赖 Goal（详见下文“团队保护与边界”），只提醒，不自动创建任务或启动 worker。

### 它适合什么任务

- **适合**：跨模块重构、目录迁移、批量修复、端到端交付，以及任何需要 2 个以上独立工作流、或多个 worker 分轮完成和验收的复杂工作。
- **轻量派单是默认**：普通问答、代码解释、方案/架构讨论、单文件查阅、只读调查，由 Lead 派 1 个只读 worker 快速调研并给结论，Lead 审查后答复；Lead 不亲自查/答。不建 Team 任务板、不建 Goal、不默认配独立验证/文档/风险审查。
- **小修由 worker 做**：单点低风险小修（1–2 个文件、行为和验收清晰、无需独立环境复现）由 1 个 worker 实现并自测，Lead 审查；需要独立复现或风险较高时最多加 1 个独立验证者（共 1–2 个）。不建 Goal；Lead 不直接改。只有多文件/多模块、实质行为/契约/权限变更或需要独立复现时，才启动 2–4 个 worker，并成对创建独立验证任务。
- **不是“每个请求都起一堆 worker”**：简单和复杂的区别是启动的 worker 数量以及是否真的进入目标模式；Lead 按任务证据判断，不为了显得忙、不为了 Deep Research 而堆人。
- **团队只在确有并行收益时持续补位**：一旦进入多工作流团队，worker 完成、失败或空闲后 Lead 应验收、重派或补下一批；优先复用已有 inactive 专家。剩余工作自然收窄为单实现者/真实串行时就结束并行，不硬凑 4–6 个。
- **看门狗不算交付并行度**：4–6 个目标只算正在交付实现、独立验证、文档或风险审查的 worker；看门狗/调度巡检是监督资源，不能用一个看门狗把实际只有 3 个交付工作流的队伍凑成“4 个并行”。
- **Lead 始终是管理层，不亲自干活**：所有调研、分析、实现、文档和验证都派给 worker；Lead 默认状态是调度和等待，以便随时接收新用户需求、方向调整、追加或改派 worker。中高风险团队任务的首轮单测/复跑由独立验证/文档 worker 出证据，Lead 审查后最终验收与提交；轻量任务由 worker 自答/自测，Lead 不填满主线。只有 worker 全部受阻或失败后才由 Lead 接管并记录原因。

### 一次复杂任务怎么走

1. **判断轻量派单还是团队通道**：普通问答、讨论、只读调查和单点低风险小修走轻量派单（Lead 派 1 个 worker，小修可 1–2 个），不建 Team 任务板；只有确实存在多个可并行的独立交付物，或中高风险/多模块变更需要并行时，才建 Team 任务板。走团队时 Lead 再拆出独立工作流、串行依赖和互斥写入范围，写清目标、验收标准、写作用域和 `blocked_by`。
2. **判断是否进入目标模式**：只有任务本身长期、多阶段、预计需要跨多个自动 Goal Round 或无人值守阶段验收时，才用 `get_goal` 查看并用 `create_goal` 创建目标；目标写用户可验收的完成目标、范围和验收标准。不要因为“有 2 个 worker”“用了 Team”就创建 goal；普通问答、普通并行任务和一轮能验收的团队任务不创建 goal。
3. **派工**：所有通道 Lead 都不领取实现/研究任务。轻量派单由 Lead 派 1 个只读/实现 worker（小修可到 2 个）并等待审查，brief 写明“快速收口、只做必要阅读、不扩成研究报告”；团队通道按独立交付物派实现者，只有中高风险/需要独立复现时才同时派出独立验证者（涉及契约/权限时再派文档同步、只读风险审查），不要默认全配。验证者可以按 `blocked_by` 等实现产物，但测试计划、隔离环境和复现准备应尽早开始。
4. **运行与守护**：Lead 用任务板、`list_agents`、`send_message` 协调，必要时用 `interrupt_agent` 停止跑偏成员；看门狗独立处理停滞和超时，失败时有界重试并留下失败状态。只要运行中的蜂群根会话里活跃 worker 持续低于并行目标（无论有没有 Goal），runtime 的调度巡检都会向 Lead 注入提醒，要求先判断能否再拆、给出并行决策或写明不可拆的具体理由；它只提醒，不自动创建任务或启动 worker，也不扩展到 Standard 会话。
5. **Goal Round 自动复盘**：worker 结束后，根 Agent 空闲时 DSH 自动推进下一轮 Goal Round。Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准和真实测试证据；未达标就继续派任务/worker，不把“做完一轮”当成“完成需求”。
6. **收尾**：团队任务只有必需任务为 completed 且证据可复核，Lead 才做最终验收、提交并给用户最终答复；中高风险任务的独立验证证据必须通过，低风险小修由实现者自测 + Lead 最终复核。`update_goal complete` 只在目标验收通过后调用；同一阻塞持续达到工具要求的连续轮数（默认 3 轮）才标记 blocked 并写明具体原因。目标模式不替代 Team 任务板。

### 怎么开始

1. 在 DSH 的 Plugins 页安装本目录下的 `dsh/`，安装返回 `application: applied` 后**新开一个会话**；已有会话锁定启动时的插件/preset 版本，不会热替换成新规则。
2. 新会话选择“蜂群模式”Agent preset。本机 profile 已把 `a8-swarm` 设为 `selectedDefault`；其他安装若没有设置，请在新会话里手动选择。Standard 保留作回退。
3. 直接描述需求即可。普通问题由 Lead 派 1 个只读 worker 快速调研，Lead 审查后答复；Lead 不亲自查/答，也不建 Team 任务板或 Goal。只有多独立交付物/中高风险并行任务才建 Team 任务板；只有长期多阶段任务才显式调用 `get_goal` / `create_goal` 创建 Goal（不是 runtime 自动创建）；GoalBar 显示目标、轮数和状态（实际呈现以真实 DSH 新会话为准）。
4. 快速确认是否生效：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头；需要团队时工具集应包含 `team_task_*`、`subagent` / `subagent_fork`、`interrupt_agent` 以及 `create_goal` / `get_goal` / `update_goal`；不再出现旧的 `swarm_run`。普通问答应只派 1 个 worker，不应出现 Team 任务板或 Goal；如果它自己查/改、先建 4 个研究 worker，或者连一个小修都由 Lead 亲手做，说明规则或会话版本不对。

### 团队保护与边界

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队。
- `tool-subagent-control` 开启 `interrupt`；预设不包含 `workflow-ptc` / `tool-workflow`，避免绕过 Team 任务板的第二套并发编排。
- 看门狗默认 10 分钟无活动或 30 分钟总时限触发中断；`a8-swarm` 根会话的 Team 模式由 runtime 自动开启，切离 preset 时关闭并收敛异步竞态。
- 调度巡检与停滞看门狗并列常驻在同一 `a8-swarm-runtime`，共用 `tickMs`（默认 15 秒）与同一份子代理容量计数，不另起第二套轮询；看门狗继续按心跳和总时限中断，巡检只提醒。巡检对所有 live 且 `running` 的 `a8-swarm` 根会话生效，不再要求 Goal 存在或处于 active/armed，也不扩展到 Standard 会话。并行目标为 `min(minActiveWorkers, capacity.limit)`（`minActiveWorkers` 默认 4）；活跃 worker 持续低于目标达到 `underuseMs`（默认 120000 毫秒）后，向 Lead 注入一条非人类提醒，内容含运行数/容量、低于目标的持续时长、任务板 in_progress/ready pending/completed 计数与“本轮欠饱和的第 N 次提醒”。此后每 `nudgeCooldownMs`（默认 180000 毫秒，即 3 分钟）可重复提醒，措辞随次数分三档：第 1 次要求先判断当前工作是否真的不能拆分，逐项找出还能并行的独立工作流（现场诊断、数据修复、独立验证、文档等），能拆就立刻派工或补位，确不可拆要写明具体 `blocked_by`、独占写资源或真实串行依赖，不为凑人数硬拆；第 2 次指出“并行度未恢复”，禁止把上述工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作；第 3 次起为“并行度持续欠饱和”，要求下一条回复先给出并行决策再继续其他工作。恢复达标、根不再 running、被清理或切离 preset 时清零起始时间、冷却与次数，恢复后重新累计满 `underuseMs` 并从第 1 次重新计；提醒成功注入后才推进次数与冷却，注入失败不消耗次数并在下一 tick 重试。它只注入提醒，不自动创建任务、不启动或停止 worker、不改变 Team 模式，也不强制扩编；确不可拆时 Lead 给出具体理由即可。轻量派单不建 Team 板，但若在运行中的蜂群根里持续欠饱和也会收到同样提醒，确不可拆写明具体理由即可。真实多会话中 DSH 如何渲染/唤醒该提醒与 Lead 的实际响应尚未验证。
- 目标模式的复杂度判断是 Lead 的语义判断，不是 runtime 硬门禁；DSH 也没有独立评估器，因此可能误判简单或长期任务。创建条件已写进 persona，锚定“是否长期多阶段/需要多轮自动续行”，不再以 worker 数量或“用了 Team”作为依据。
- `max_goal_rounds` 据当前文档口径缺省为 256（以所用 DSH 版本为准），是自动续行上限，不是 token/时间预算；需要严格预算时应在创建 goal 时显式设置或在 DSH 层另加策略。
- Lead 的“轻量派单 / 团队通道 / 永不做主线工作”判断、独立验证按需、Goal 只给长期任务的约束目前是 persona 提示词纪律，调度巡检升级也只是提醒，不是工具层强制；巡检可能出现在确属串行或轻量的小任务上，只要 Lead 写明具体不可拆理由即可，不算违规。若真实会话仍出现普通问题被扩成 Deep Research 或 Lead 自己干活，优先检查 worker 派单 brief 与 Goal 门槛，而不是再加 worker 数或强制对抗验证。

更细的安装、验证与故障边界见 [DSH 详细说明](dsh/docs/DETAIL.md)。

---

## 插件结构

```text
a8-agent-mind/
├── plugin.json                 # 插件元信息
├── config.json                 # Decisions API 等运行参数配置
├── scripts/
│   ├── herdr_runner.mjs        # 共享 Herdr GUI (`herdr-app`) + OpenCode 执行与 Tab 主动激活基础库（供 /a8-herdr 与 /a8-dsh-review 共用）
│   ├── scan_docs_sync.mjs      # 每晚 20:00 定时梳理前置增量扫描与静态健康体检
│   ├── run_repo_lints.py       # 跨仓执行 scripts/lints/ 并落盘 harness_metrics.jsonl
│   └── strip_html_text.py      # 邮件/HTML 噪音清洗，提取高密度纯文本
├── design.md                   # 核心设计与演进架构规范
├── readme.md                   # 使用与维护指南
├── repos.md                    # 宿主机全局仓库地图索引（本机数据，已 .gitignore）
├── repos/                      # 跨仓库详情卡片与关系定义（本机数据，已 .gitignore）
├── reviews/                    # 跨文件深度终审结构化归档（按项目目录隔离 reviews/<repo>/<ts>-<repo>-r<round>.md，已 .gitignore）
├── wiki/                       # 个人 LLM Wiki 知识库（供 /a8-brain 按需索引与沉淀）
├── templates/                  # 工作记录模板与定时自动化配置模板（含 nightly-evergreen-docs-sync）
├── sidecars/
│   └── panel/                  # 插件 Dashboard Web Sidecar（优先托管同源编译产物 modules/devtools/ui）
├── agents/
│   ├── arch-judge.md           # 专职语义红线审查 Subagent
│   ├── docs-sync.md            # 夜间慢轨 / 手工触发常青真源全量梳理 Subagent
│   └── dsh-reviewer.md         # 专职跨文件深度终审 Subagent（Antigravity 契约，由 Herdr GUI + OpenCode 执行；尚未移植到 DSH）
├── skills/
│   ├── a8-workflow/            # 【核心内功：全阶段自主工程工作流与 5 份场景指南】(自动生效 / /a8-workflow)
│   ├── a8-ui-design/           # 【自动内功：企业级秩序与极简美学的 UI 设计规范】
│   ├── a8-prompt/              # 【事前打磨：提示词专家级深化与重写】(/a8-prompt，重写即停)
│   ├── a8-brain/               # 【知识大脑：LLM Wiki 头脑风暴、概念定名、整理与体检】(/a8-brain)
│   ├── a8-statechart/          # 【状态机检验：零依赖 Node.js BFS 穷举与 Mermaid 状态图】(/a8-statechart)
│   ├── a8-herdr/               # 【外部执行调度：Neon 架构把关 + Herdr GUI OpenCode/DeepSeek 执行与代码亲审】(/a8-herdr)
│   ├── a8-judge/               # 【能力1：架构红线裁决】(/a8-judge · 嵌入 /a8-commit，平时不自动触发)
│   ├── a8-improve/             # 【能力2：经验沉淀与无效/重复规则清理】(/a8-improve · 含 references/ 按需参考)
│   ├── a8-ui-verify/           # 【能力3：跨仓库自动化 UI 验证】(/a8-ui-verify)
│   ├── a8-dsh-review/          # 【能力4：有界跨文件深度终审与归档（当前依赖 Antigravity dsh-reviewer + Herdr GUI + OpenCode）】(/a8-dsh-review)
│   ├── a8-trace/               # 【能力5：开发决策过程 TSV 账本（备选/回退/证据/风险）】(/a8-trace)
│   └── a8-commit/              # 【能力6：提交前强制审查与标准化 Git 推送（无 AI 署名）】(/a8-commit)
├── rules/
│   ├── mind-rules.md           # 【全局核心】通用架构红线（含显式状态机）、标准工程目录、AI 自主终审与地图治理总则
│   └── TOKENS.md               # 上下文节流 5 条核心原则
└── dsh/                        # DSH 双宿主适配层（技能根、常驻规则、仅 DSH 蜂群模式）
    ├── cordis.patch.yml        # a8-swarm Agent preset + a8-swarm-runtime 运行时行
    └── swarm-runtime.js        # 自动开关 Team + 常驻看门狗与调度巡检
```

---

## 脚本能力路由表 (`tools as files`)

> 各 `SKILL.md` 与规则仅保留路径指针，按需通过下方路径或 `--help` 查阅完整参数，避免在提示词中重复内联命令细节：

| 脚本路径 | 一句话职责 | 常用入口 / `--help` |
| :--- | :--- | :--- |
| `scripts/scan_docs_sync.mjs` | 增量扫描在管仓库变动、文档断链、标废缺失与常驻 Rule `<20KB` 体积体检 | `node scripts/scan_docs_sync.mjs [--force] [--mark-done <repo>]` |
| `scripts/run_repo_lints.py` | 执行目标仓 `scripts/lints/`（`*.py`/`*.mjs`）并记录遥测 | `py -3 scripts/run_repo_lints.py <repo>` |
| `scripts/strip_html_text.py` | 清除 HTML/邮件模板噪音标签，提取高密度纯文本 | `py -3 scripts/strip_html_text.py --help` |
| `skills/a8-judge/scripts/judge_router.py` | 提取 Git Diff 语法元特征并路由激活维度与 `AGENTS.md` 相关文档 | `py -3 skills/a8-judge/scripts/judge_router.py <repo>` |
| `skills/a8-judge/scripts/decisions_client.py` | 无损分片调用 Google Decisions API (`gemini-decision-1`) 概率初筛 | `py -3 skills/a8-judge/scripts/decisions_client.py <repo> <cats>` |
| `skills/a8-judge/scripts/test_judge_pipeline.py` | 校验裁判管线非后端文件过滤与上下文卫生单测 | `py -3 -m unittest skills/a8-judge/scripts/test_judge_pipeline.py` |
| `scripts/herdr_runner.mjs` | 共享 Herdr GUI (`herdr-app`) + OpenCode 执行、Tab 主动激活核验与 `.done` 即时唤醒基础库 | 被 `herdr.mjs` 与 `review.mjs` 复用 |
| `skills/a8-dsh-review/scripts/review.mjs` | 复用 `herdr_runner.mjs` 在 Herdr GUI 可见激活标签页运行只读深度终审并归档至 `reviews/` | `node skills/a8-dsh-review/scripts/review.mjs --workspace <repo>` |
| `skills/a8-statechart/scripts/statechart.mjs` | 零依赖 BFS 穷举状态机（Safety/死锁/陷阱）并输出 Mermaid 状态图与最短反例报告 | `node skills/a8-statechart/scripts/statechart.mjs <model.mjs> [--out <dir>]` |
| `skills/a8-herdr/scripts/herdr.mjs` | 经 `herdr-app` GUI 开标签页调度 OpenCode/DeepSeek 执行，并返回紧凑 diff/屏显摘要供 Neon 亲审 | `node skills/a8-herdr/scripts/herdr.mjs --help` |

---

## 安装与使用

### 1. 安装插件
本目录已通过 `bindflt` 直通映射挂载至 Antigravity 用户插件目录：
- Windows: `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind`
- Linux / macOS: `~/.gemini/config/plugins/a8-agent-mind`

**DeepSeek Harness 侧**：`dsh/` 是一个 DSH bundle，装一次即可让 DSH 接入 12 个技能与常驻红线段（3 个模型可见 + 9 个用户手动触发，正文按需加载；Antigravity 清单不受影响，两边共用同一份技能真源；各技能在 DSH 下的可用性与外部依赖见 [DSH 详细说明](dsh/docs/DETAIL.md)）：
- **安装**：DSH 的 **Plugins** 页 **Add plugin** 选本目录下的 `dsh/`，或用插件管理器 `install_bundle` 指向 `plugins/a8-agent-mind/dsh`；
- **生效**：安装返回 `application: applied` 后**新开会话**（已有会话锁定启动时的插件版本，不热替换）。新会话的模型可见目录应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 3 个 `a8-*`；其余 9 个手动技能（其中 `a8-herdr` 在 DSH 宿主内严禁自调）不进入日常模型清单，由用户显式输入 `/a8-commit`、`/a8-prompt` 等对应斜杠手势时按需注入正文。编目与斜杠注入仍需在真实新会话逐项核验，尚未端到端验收；
- **DSH 蜂群模式**：选择“蜂群模式”Agent preset（本机 profile 已设为新会话默认；其他安装未设置时请手动选择）后，主 Agent 按软件团队 Lead 工作；Team 任务板、子代理、自动看门狗和复杂任务目标模式都由 DSH 原生能力与本插件 runtime 配合完成，不再提供 `swarm_run` 工具。完整用法与验证方法见上文“DSH 蜂群模式”。
- **边界**：默认不挂回合级 Stop Hook（机械 Lint 归 `/a8-commit` 第 2 步），`agents/*.md` 子代理与 Sidecar 看板尚未移植；细节见 [`dsh/docs/DETAIL.md`](dsh/docs/DETAIL.md)。

### 2. 在任意仓库中触发

#### 场景 A：架构红线手动体检 (`/a8-judge`) & 跨文件深度终审 (`/a8-dsh-review`，Antigravity + Herdr GUI + OpenCode)
- **架构红线终审（平时不自动触发，提交兜底 + 按需手调）**：日常编码、修 Bug、重构及交卷前**严禁 AI 自动拉起 `a8-judge` / `arch-judge`**；仅在发起默认 `/a8-commit`（非 `fast`）的 Step 3 自动兜底，或大重构中途由你主动输入 `/a8-judge` 提前体检。
- **跨文件深层因果链终审（按需触发）**：若需对跨文件状态机与全生命周期闭环做深度多轮复核，输入：
```text
/a8-dsh-review
```
`/a8-dsh-review` 的当前闭环是 Antigravity 侧的 `dsh-reviewer` 子代理与 `review.mjs`（底层复用 `scripts/herdr_runner.mjs`）：在 Herdr GUI 桌面窗口的 `review-<repo>` 可见标签页中通过 OpenCode（DeepSeek）执行审查，`Round >= 2` 复用同一标签页并冻结战线（YAGNI $F \times S < 10$ 熔断，最多 3 轮、分歧早停），结论与报告归档至 `reviews/`，可在 A8 DevTools / A8 Agent Mind Dashboard「**DSH 终审记录**」页查看历史列表与完整报告。**这不是 DSH 开箱即用的能力**：`agents/dsh-reviewer.md` 仍是 Antigravity 的 frontmatter 契约，尚未移植为 DSH 原生子代理；原样跑通仍依赖 Antigravity + Herdr GUI + OpenCode，或后续改写为 DSH `subagent`。

#### 场景 B：提交前强制审查 (`/a8-commit`) 与主动复盘 (`/a8-improve`)
- **提交前强制质量闸门 (`/a8-commit`)**：日常开发零回合钩子打扰；默认发起 `/a8-commit` 时强制走完敏感/无关文件拦截、仓内门禁、`judge_router` + Decisions API + 按需 `arch-judge` 语义审查、重大变更文档收口、原子拆分与无署名提交推送（仅用户显式传 `fast`/`--fast` 可跳过第 3 步语义审查，严禁 AI 擅自启用；带 `nopush`/`onlycommit` 仅本地 commit，两者可组合）。
- **主动全面复盘与规则清理 (`/a8-improve`)**：只需输入 `/a8-improve`，无需记参数、无需启动子代理；Agent 发现疑似规则/流程/偏好/原则候选项时会自动抽查本机近期历史会话做交叉验证，一体化完成新防线提炼及历史规则库中的**无效、过时与重复逻辑清理**，通过交互卡片编号确认后落盘。

#### 场景 C：独立触发自动化界面验收 (`/a8-ui-verify`)
需要真机浏览器端到端检查界面状态与接口异常时，输入 `/a8-ui-verify`：优先调度目标仓库 `scripts/tests/ui-verify/` 自动化测试（兼容既有测试套件索引），截图与报告产物统一落盘 `logs/ui-verify/`（自动被 `.gitignore` 忽略）。

#### 场景 D：日常开发自动同步文档与两级查找（自动生效）
插件已全局生效 `mind-rules.md`，Agent 在各仓库中将自动遵循：
- 查找任何模块、代码、配置或文档时，先从当前仓库的**仓库大地图 (`AGENTS.md`)** 并按需阅读命中的 **`docs/evergreen/` 常青文档**（仅在深挖历史背景或排障细节时顺回链查阅 `docs/records/`）；跨仓库问题优先查全局**仓库地图 (`a8-agent-mind/repos.md`)**；
- 触及架构/契约/状态机/深层根因的变更在 `docs/records/YYYYMMDD-<TYPE>-<MODULE>-<SUBJECT>.md` 写入轻量工作记录后，**直接在当前上下文顺手轻量化同步** `docs/evergreen/*.md`、`docs/verify.md` 与 `AGENTS.md`（不额外启动 `docs-sync` 子代理）；每晚 20:00 定时梳理任务会通过 `scan_docs_sync.mjs` 自动跳过无变更仓，对有变动或体检异常的仓对照真实源码全面梳理补全并保留结果于工作区；常规局部改动与简单 Bug 修复严禁滥建文档。
