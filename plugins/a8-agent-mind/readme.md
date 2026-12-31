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

## DSH 常驻提示段与全局仓库索引

DSH 的 `a8-mind` 行在系统提示里注册两个彼此独立的段，配置都写在 `dsh/cordis.patch.yml` 的同一行，也可在 profile 的 `cordis.patch.yml` 中按行 id `a8-mind` 覆盖：

| 系统提示段 | 固定名称 / 顺序 | 默认配置 | 注入内容与预算 |
|---|---|---|---|
| 常驻规则段 | `a8-mind-rules` / `150` | `sectionFiles: ["rules/mind-rules.md", "rules/TOKENS.md"]`、`maxSectionBytes: 24000` | 剥离 frontmatter 后拼接共享规则真源；超出 `maxSectionBytes` 时只截断规则段并附全文指针 |
| 全局仓库索引段 | `a8-repo-map` / `151` | `repoMapFile: repos.md`、`repoMapOrder: 151`、`repoMapMaxBytes: 12000` | 运行时规范头（标题、来源绝对路径、权威说明与相对链接基准）+ 剥离旧 H1/引用说明后的 `repos.md` 数据正文；固定 `interpolate: false` |

- **配置边界**：`repoMapFile` 的相对路径按插件根目录解析，也可填绝对路径；`repoMapMaxBytes` 只约束地图段，`maxSectionBytes` 只约束规则段，`sectionFiles` 不含 `repos.md`。两个字节上限都是本插件自己的预算，DSH 宿主不自带该限制；`dsh/cordis.patch.yml` 的值与代码默认值一致，旧配置只给前三项时，新三项自动取默认值，地图段仍默认启用。
- **注入内容与原文规范化**：**宿主机 `repos.md` 原文不被修改**。每次读取原文后，先剥离开头的一行 H1 标题（`# ` 开头）、其后连续的 Markdown 引用行（`>` 旧说明）以及紧邻的分隔线/空行，保留索引表与红线等数据正文；再拼上运行时生成的规范头：标题 `# 全局仓库索引（跨仓仓库地图）`、来源文件运行时绝对路径、四条权威说明（下方是宿主机索引数据，“仓库地图/全局仓库索引”均指本索引、不指 `AGENTS.md`，`AGENTS.md` 是本仓入口/本仓地图；定位前先看地图说明——准备做磁盘目录搜索、`glob`/`grep` 或查找未知目录、路径、服务实例、运行环境、别名前，先查本表与本仓地图的条目说明，用路径/别名/详情卡确定候选根目录后有界搜索并核实存在，地图是时点说明、磁盘/当前环境才是真源；目标在本工作区先读本仓 `AGENTS.md`，跨仓或只给仓库代号/业务名先按本表代号→绝对路径定位目标根目录再读该仓 `AGENTS.md`，本索引被截断/未命中/过期时先读上方来源文件完整内容或相关详情卡，再在当前工作区/已登记根目录做有界搜索，确实未登记时报告并做最小确认、不盲目遍历未登记仓库；下方相对详情链接相对于来源文件所在目录解析，不相对当前工作区）。这样做的原因是 `repos.md` 是 `.gitignore` 的本机数据，历史文件可能仍写着旧“先从 `AGENTS.md` 找”口径；在注入端规范化可保证 DSH 系统提示口径一致，又不动用户文件。没有前导 H1/引言的纯数据正文原样保留可用；注入端不筛选或编造仓库条目。
- **读取时机与插值**：DSH 每次组装系统提示（`systemPrompt.assemble()`，对应每个拟议模型步骤）同步调用一次地图段 `text()`，读取磁盘最新原文并重新规范化；同一步骤的重试复用同一次组装，不是每个 HTTP 请求都重读，也不跨步骤缓存。`repos.md` 修改后，下一个模型步骤即可看到。`interpolate: false` 保证仓库正文里的 `{{...}}` 原样保留，不被宿主当模板变量求值。
- **缺失、读失败或没有正文**：`repos.md` 不存在、读取报错、文件为空，或去掉开头标题/引用说明后没有正文时，地图段给出带期望运行时绝对路径（或错误码）的明确警告（后两种为“没有可注入的索引正文”），不抛异常，规则段照常完整注入。默认的 `repos.md` 是宿主本机数据（已 `.gitignore`），不随发布包分发。
- **超限只截地图且只留完整行**：仅地图段（规范头+正文）超过 `repoMapMaxBytes` 时，只在换行边界保留能完整放下的正文行；预算落在某索引行中间时整行丢弃，不输出半截行或 `U+FFFD` 乱码；无完整正文行可留时只输出规范头与截断说明。说明包含 `repoMapMaxBytes=<值>`、“仅地图段被截断且只保留完整行，规则段不受影响”，并指向段首的完整来源路径；规则段不受影响。反过来规则段超出 `maxSectionBytes` 也只截规则段，地图段保持完整。正常默认值下本机当前数据两段都不截断（当前只读渲染规则段 20351 B、地图段 2121 B）；若预算小到连规范头与截断说明的固定开销都放不下，固定包络仍保留，输出可能超过该不可行配置值。
- **查找顺序与术语**：“仓库地图”在共享规则 `mind-rules.md` 中专指“全局仓库索引”，不指 `AGENTS.md`；`AGENTS.md` 称为“本仓入口/本仓地图”。凡准备做磁盘目录搜索或查找未知目录、路径、服务实例、运行环境、别名，先看本仓地图与全局仓库索引的条目说明，用地图给出的候选根目录再做有界搜索并核实路径；目标在本工作区时先读本仓 `AGENTS.md` 与 `docs/verify.md`，再按需读常青文档与工作记录；目标在其他仓库，或只给仓库代号/业务名时，先查全局仓库索引拿到目标仓根目录绝对路径，再读该仓 `AGENTS.md`；地图截断、未命中或过期时先读完整地图源文件或相关详情卡，再做有界搜索；确实未登记时明确报告已查全局仓库索引未登记，再做最小确认，不盲目遍历未登记仓库。索引入口按宿主取用：DSH 首选系统提示已注入的 `a8-repo-map` 段；未注入该段的 Antigravity 宿主，按共享规则直接读 Agent Mind 插件根目录下与 `rules/` 同级的 `repos.md`。
- **生效与边界**：`a8-repo-map` 只在 DSH 自动注入，Antigravity 清单与注入方式未改，不注入该段；共享规则里的 Antigravity 文件回退已写入并由单测守卫，但 Antigravity 运行面尚未实测，且该回退直接读原始 `repos.md`，旧文件开头引言不经 DSH 的注入端规范化。本机 DSH profile 以 `link:E:/a8-devtools/plugins/a8-agent-mind/dsh` 安装，插件由真实路径上探到整插件目录才能同时读到共享 `rules/` 与本机 `repos.md`；打包成 tarball 或只复制 `dsh/` 缺少 `rules/` 与 `repos.md`，是既有分发边界，详见 [DSH 详细说明的边界](dsh/docs/DETAIL.md#边界与已知限制)。**独立复验已通过**（隔离真实包渲染与边界夹具）：隔离加载安装版 DSH/SystemPrompt/Cordis 后对生产 `apply` 做真实 `assemble()`/`renderPrompt()`，规则段 20351 B、地图段 2121 B、整份渲染 22524 B，旧冲突串 0 命中；9433 个预算点的整行截断扫描无半行、无乱码；33 项测试通过；宿主原文哈希未变。隔离渲染不等于 live GUI 新会话，真实新会话尚未执行，Antigravity 运行面、本机真实数据无 `system-20` 与 tarball 缺口仍是未覆盖边界；验收步骤见该文档“怎么验证”。

## DSH 蜂群模式（`a8-swarm` preset）

蜂群模式把 DSH 当成一个可调度的软件团队来用：你只给结果要求，主会话里的 Lead 是一个常驻、非阻塞、事件驱动的协调者（Coordinator），负责拆解、建共享任务、派单、审阅、集成和最终验收；worker 在共享任务板上领任务，并行完成具体工作。它只给 DSH 使用，不改 Antigravity 的运行清单和共享技能真源。

蜂群模式不是 `swarm_run` 工具，也不是全局提示段，而是一组独立 Agent preset：Lead 使用 `a8-swarm`（显示名“蜂群模式”），worker 默认使用 `a8-swarm-worker`（“蜂群执行者”，精简执行者 persona 与工具集，不含嵌套委派/Goal/workflow/ask-user/interrupt）。旧的自建调度器工具已经删除，本模式不挂 `subagent_fork`。DSH 原生提供 Team 任务板、`subagent`、成员消息与中断、Goal；本插件的 `a8-swarm-runtime` 提供蜂群根的自动开关 Team、`SwarmWatchdog` 看门狗与 `SwarmScheduler` 调度巡检：

- **共享任务板（DSH 原生）**：`team_task_create` / `team_task_get` / `team_task_update` / `team_task_list`；任务带验收标准、写作用域和 `blocked_by` 依赖，是 Lead 和 worker 之间唯一的交接面。
- **子代理与事件循环（DSH 原生 + `a8-swarm-worker`）**：`subagent` 启动 worker 后立即返回，worker 默认进入 `a8-swarm-worker` 执行者 preset；worker 完成通知会唤醒空闲的 Lead；`send_message` 对运行中 worker 做下一步注入，`interrupt_agent` 停当前回合，`list_agents` 查看成员。Lead 每次唤醒处理一个事件（用户新消息、worker 完成通知或调度巡检），派完工就结束本轮，不调用 `wait_agent` 空等或轮询。worker 自包含任务 ID、角色、写入范围和验收证据，完成后更新共享任务；其精简 persona 要求直接执行、只改授权写作用域并回报证据，不承担编排。
- **目标模式（DSH 原生）**：由 Lead 判断任务足够复杂后显式调用 `get_goal` / `create_goal` 创建目标，不是 runtime 自动创建；worker 完成后 Goal Round 自动叫醒 Lead 对照目标和真实证据。
- **自动开关 Team 与看门狗（插件 runtime）**：`a8-swarm-runtime` 只对 `a8-swarm` 根会话开启 Team，并在切离 preset 时关闭；`SwarmWatchdog` 监测该根下的 subagent 活动，停滞或超时后调用原生 `interrupt`；成功中断由 DSH 自身的 stopped 完成通知唤醒 Lead，看门狗不重复通知；连续 3 次中断失败进入 `interrupt_failed` 时才额外投递 `a8-swarm-watchdog` 失败提醒（根 running 用 `root.inject`，根 idle 用 `root.followup`）。`SwarmScheduler` 调度巡检与看门狗并列常驻在同一 runtime，共用 `tickMs` 与同一份 live 子代理观测（按实际运行中 worker 计数，容量上限取 `capacity.limit`，不把 idle 驻留/被中断占用的槽位当成运行中），不依赖 Goal（详见下文“团队保护与边界”），只提醒，不自动创建任务或启动 worker。
- **长期团队角色复用与成员上限（`SwarmTeamGuard`）**：Lead persona 把“长期团队与角色复用”列为最高优先级：团队按职责保有 7–15 个稳定角色（轻量任务 1–2 个），同职责后续任务先 `list_agents` 再用 `send_message` 复用原角色（inactive 冷唤醒保留上下文与教训），只有新职责才 `subagent` 新建稳定职责名角色，团队设计不合理时优先调整已有角色职责/提示词。worker persona 也声明自己是长期角色、保留探索/失败/未决项。运行时新增 `maxTeamMembers`（默认 15，`cordis.patch.yml` 显式配置）硬守卫：在 `agent/created` 只对 `origin='subagent'` 且 `source='startup'` 的新建子代理，沿 `session.header.parentSession` 找到 `a8-swarm` 根并读取 `ctx.subagents.listDescendants(root.id, signal)`，统计 `kind='child'`、`depth=1` 且非当前新 child 的既有直接成员；达到上限即抛出含现有成员名、拒绝新建序号与 `send_message` 复用指引的错误，使 `subagent` 工具失败；花名册读取失败带 `cause` 上抛（Fail-Closed）；`source='resume'` 不检查，保证达到上限后仍可冷唤醒已有角色。

### 它适合什么任务

- **适合**：跨模块重构、目录迁移、批量修复、端到端交付，以及任何需要 2 个以上独立工作流、或多个 worker 分轮完成和验收的复杂工作。
- **轻量派单是默认**：普通问答、代码解释、方案/架构讨论、单文件查阅、只读调查，由 Lead 派 1 个只读 worker 快速调研并给结论，Lead 审查后答复；Lead 不亲自查/答。不建 Team 任务板、不建 Goal、不默认配独立验证/文档/风险审查。
- **小修由 worker 做**：单点低风险小修（1–2 个文件、行为和验收清晰、无需独立环境复现）由 1 个 worker 实现并自测，Lead 审查；需要独立复现或风险较高时最多加 1 个独立验证者（共 1–2 个）。不建 Goal；Lead 不直接改。只有多文件/多模块、实质行为/契约/权限变更或需要独立复现时，才启动 2–4 个 worker，并成对创建独立验证任务。
- **不是“每个请求都起一堆 worker”**：简单和复杂的区别是启动的 worker 数量以及是否真的进入目标模式；Lead 按任务证据判断，不为了显得忙、不为了 Deep Research 而堆人。
- **团队只在确有并行收益时持续补位**：一旦进入多工作流团队，worker 完成、失败或空闲后 Lead 应验收、重派或补下一批；先 `list_agents` 按职责匹配，再用 `send_message` 复用已有角色（inactive 角色冷唤醒保留此前上下文、探索与做错的教训），只有新职责才新建稳定角色。剩余工作自然收窄为单实现者/真实串行时就结束并行，不硬凑 4–6 个。
- **看门狗不算交付并行度**：4–6 个目标只算正在交付实现、独立验证、文档或风险审查的 worker；看门狗/调度巡检是监督资源，不能用一个看门狗把实际只有 3 个交付工作流的队伍凑成“4 个并行”。
- **Lead 始终是 Coordinator，不亲自干活**：所有调研、分析、实现、文档和验证都派给 worker；Lead 默认在事件循环上等待，派完工结束本轮，用户新消息、worker 完成通知或调度巡检会唤醒它，因此任务执行中途仍可追加工作或改向。用户中途提出独立且写作用域不重叠的新需求时，先按职责用 `send_message` 复用已有角色，确无对应角色才新建稳定角色；依赖正在跑的 worker 时，在 Team 板建带 `blocked_by` 的 pending 任务，前置完成后再唤醒对应职责角色。修改在跑 worker 时按代价从轻到重选择：`send_message` 下一步注入；`interrupt_agent` 停当前回合后再 `send_message` 唤醒；仅当原角色上下文彻底污染且无法纠正时，才 `interrupt_agent` 放弃旧 worker，并用 `subagent` 新开干净 worker（新 worker 占新的成员名额）。当前 DSH 没有给模型用的本地 worker 销毁工具，旧 worker 仍占并发容量；`subagent` 也不接收目录参数、Desktop 默认未挂载 worktree 工具，worker 共享工作区，写作用域重叠的任务仍要串行。中高风险团队任务的首轮单测/复跑由独立验证/文档 worker 出证据，Lead 审查后最终验收与提交；轻量任务由 worker 自答/自测，Lead 不填满主线。只有 worker 全部受阻或失败后才由 Lead 接管并记录原因。

### 一次复杂任务怎么走

1. **判断轻量派单还是团队通道**：普通问答、讨论、只读调查和单点低风险小修走轻量派单（Lead 派 1 个 worker，小修可 1–2 个），不建 Team 任务板；只有确实存在多个可并行的独立交付物，或中高风险/多模块变更需要并行时，才建 Team 任务板。走团队时 Lead 再拆出独立工作流、串行依赖和互斥写入范围，写清目标、验收标准、写作用域和 `blocked_by`。
2. **判断是否进入目标模式**：只有任务本身长期、多阶段、预计需要跨多个自动 Goal Round 或无人值守阶段验收时，才用 `get_goal` 查看并用 `create_goal` 创建目标；目标写用户可验收的完成目标、范围和验收标准。不要因为“有 2 个 worker”“用了 Team”就创建 goal；普通问答、普通并行任务和一轮能验收的团队任务不创建 goal。
3. **派工**：所有通道 Lead 都不领取实现/研究任务。轻量派单由 Lead 派 1 个只读/实现 worker（小修可到 2 个），派完即结束本轮，由完成通知唤醒后再审查，brief 写明“快速收口、只做必要阅读、不扩成研究报告”；团队通道按独立交付物派实现者，只有中高风险/需要独立复现时才同时派出独立验证者（涉及契约/权限时再派文档同步、只读风险审查），不要默认全配。验证者可以按 `blocked_by` 等实现产物，但测试计划、隔离环境和复现准备应尽早开始。
4. **运行与守护**：Lead 用任务板、`list_agents`、`send_message` 协调，必要时用 `interrupt_agent` 停止跑偏成员；派完工后结束本轮，由用户新消息、worker 完成通知或调度巡检唤醒，不用 `wait_agent` 空等。团队累计成员上限由 `SwarmTeamGuard` 硬守卫（默认 `maxTeamMembers=15`），超限新建会被拒绝并提示先复用已有角色；已有角色冷唤醒不拦截。看门狗独立处理停滞和超时，失败时有界重试并留下失败状态。只要仍在推进的蜂群根里实际运行中 worker 持续低于并行目标（无论有没有 Goal，根处于空闲但仍有实际运行中 worker 也算；idle 驻留/被中断占槽不算运行中），runtime 的调度巡检都会向 Lead 注入提醒，要求先判断能否再拆、给出并行决策或写明不可拆的具体理由；它只提醒，不自动创建任务或启动 worker，也不扩展到 Standard 会话。
5. **Goal Round 自动复盘**：worker 结束后，根 Agent 空闲时 DSH 自动推进下一轮 Goal Round。Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准和真实测试证据；未达标就继续派任务/worker，不把“做完一轮”当成“完成需求”。
6. **收尾**：团队任务只有必需任务为 completed 且证据可复核，Lead 才做最终验收、提交并给用户最终答复；中高风险任务的独立验证证据必须通过，低风险小修由实现者自测 + Lead 最终复核。`update_goal complete` 只在目标验收通过后调用；同一阻塞持续达到工具要求的连续轮数（默认 3 轮）才标记 blocked 并写明具体原因。目标模式不替代 Team 任务板。

### 怎么开始

1. 在 DSH 的 Plugins 页安装本目录下的 `dsh/`，安装返回 `application: applied` 后**新开一个会话**；已有会话锁定启动时的插件/preset 版本，不会热替换成新规则。
2. 新会话选择“蜂群模式”Agent preset。本机 profile 已把 `a8-swarm` 设为 `selectedDefault`；其他安装若没有设置，请在新会话里手动选择。Standard 保留作回退。
3. 直接描述需求即可。普通问题由 Lead 派 1 个只读 worker 快速调研，Lead 审查后答复；Lead 不亲自查/答，也不建 Team 任务板或 Goal。只有多独立交付物/中高风险并行任务才建 Team 任务板；只有长期多阶段任务才显式调用 `get_goal` / `create_goal` 创建 Goal（不是 runtime 自动创建）；GoalBar 显示目标、轮数和状态（实际呈现以真实 DSH 新会话为准）。
4. 快速确认是否生效：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头；蜂群模式默认自动开启 Team，首轮工具集应包含 `team_task_*`、`subagent`（worker 默认进入 `a8-swarm-worker` 执行者预设，系统提示应以“你是 A8 蜂群模式的执行者（Worker）”开头且不含 `subagent`/`interrupt_agent`/Goal 工具）、`interrupt_agent` 以及 `create_goal` / `get_goal` / `update_goal`，不再出现 `subagent_fork`；`team_task_*` 工具始终可用，但只有走团队通道时才在任务板创建任务，轻量派单不建板；不再出现旧的 `swarm_run`。普通问答应只派 1 个 worker，不应出现 Team 任务板或 Goal；如果它自己查/改、先建 4 个研究 worker，或者连一个小修都由 Lead 亲手做，说明规则或会话版本不对。

### 团队保护与边界

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队。
- `tool-subagent-control` 开启 `interrupt`；预设不包含 `workflow-ptc` / `tool-workflow`，避免绕过 Team 任务板的第二套并发编排。
- 看门狗默认 10 分钟无活动或 30 分钟总时限触发中断；成功中断由 DSH 自身的 stopped 完成通知唤醒 Lead（真实 DSH E2E 已验证，不重复通知）；连续 3 次中断失败进入 `interrupt_failed` 时额外按根状态投递 `source.kind='a8-swarm-watchdog'` 失败提醒（根 running 用 `root.inject`；根 idle 用 `root.followup` 唤醒），通知失败只记 warn、不改任务板。`a8-swarm` 根会话的 Team 模式由 runtime 自动开启，切离 preset 时关闭并收敛异步竞态。
- 调度巡检与停滞看门狗并列常驻在同一 `a8-swarm-runtime`，共用 `tickMs`（默认 15 秒）与同一份 live 子代理观测，不另起第二套轮询；看门狗继续按心跳和总时限中断，巡检只提醒。巡检按 `ctx.agents.list()` 中 `status='running'` 且 `rootOf(child)===root` 的实际运行中 worker 计数，容量上限取 `capacityOf(root).limit`，不把 idle 驻留/被中断占用的槽位算作运行中；对所有 live 且仍在推进的 `a8-swarm` 根会话生效（根 `running`，或根在两次事件之间 idle 但仍有实际运行中 worker），不再要求 Goal 存在或处于 active/armed，也不扩展到 Standard 会话。并行目标为 `min(minActiveWorkers, capacity.limit)`（`minActiveWorkers` 默认 4）；实际运行中 worker 持续低于目标达到 `underuseMs`（默认 120000 毫秒）后，向 Lead 投递一条非人类提醒（根 `running` 用 `root.inject` 写入下一步，根 idle 用 `root.followup` 启动新回合并唤醒），内容含运行数/容量、低于目标的持续时长、任务板 in_progress/ready pending/completed 计数、“本轮欠饱和的第 N 次提醒”，以及“派完工结束本轮、不用 wait_agent 空等或轮询”的事件循环提醒。此后每 `nudgeCooldownMs`（默认 180000 毫秒，即 3 分钟）可重复提醒，措辞随次数分三档：第 1 次要求先判断当前工作是否真的不能拆分，逐项找出还能并行的独立工作流（现场诊断、数据修复、独立验证、文档等），能拆就立刻派工或补位，确不可拆要写明具体 `blocked_by`、独占写资源或真实串行依赖，不为凑人数硬拆；第 2 次指出“并行度未恢复”，禁止把上述工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作；第 3 次起为“并行度持续欠饱和”，要求下一条回复先给出并行决策再继续其他工作。恢复达标、根 idle 且无运行中 worker、被清理或切离 preset 时清零起始时间、冷却与次数，恢复后重新累计满 `underuseMs` 并从第 1 次重新计；提醒成功投递后才推进次数与冷却，投递失败（`inject`/`followup` 抛错）不消耗次数并在下一 tick 重试。它只注入提醒，不自动创建任务、不启动或停止 worker、不改变 Team 模式，也不强制扩编；确不可拆时 Lead 给出具体理由即可。轻量派单不建 Team 板，但若在运行中的蜂群根里持续欠饱和也会收到同样提醒，确不可拆写明具体理由即可。真实多会话中 DSH 如何渲染/唤醒该提醒与 Lead 的实际响应尚未验证。
- **可选工作树隔离（默认关闭）**：在启动 DSH 前设置 `A8_SWARM_WORKTREE=1` 并重启 DSH 后，启用 `a8-swarm-worktree` 宿主行与 Lead 的 `enter_worktree`/`exit_worktree`（`A8_SWARM_GIT`、`A8_SWARM_NODE` 可覆盖 Git/node 命令）；Lead 按 `enter_worktree(任务名)` → `subagent`（子代理继承当前目录）→ `exit_worktree` 让 worker 在独立工作树执行。需要支持 `worktree list --porcelain -z` 的现代 Git（本机系统 Git 2.20.1 不兼容，实测 GitHub Desktop 自带 Git 2.47.3 + `danger-full-access` 通过，`workspace-write` 可能受 Windows ACL 限制）；DSH worktree 运行时不自动合并/清理分支，默认关闭时工具不可见。
- 目标模式的复杂度判断是 Lead 的语义判断，不是 runtime 硬门禁；DSH 也没有独立评估器，因此可能误判简单或长期任务。创建条件已写进 persona，锚定“是否长期多阶段/需要多轮自动续行”，不再以 worker 数量或“用了 Team”作为依据。
- `max_goal_rounds` 据当前文档口径缺省为 256（以所用 DSH 版本为准），是自动续行上限，不是 token/时间预算；需要严格预算时应在创建 goal 时显式设置或在 DSH 层另加策略。
- Lead 的“轻量派单 / 团队通道 / 永不做主线工作”判断、独立验证按需、Goal 只给长期任务、事件循环（不调用 `wait_agent` 空等）、在途转向模式与同职责复用哪个角色目前仍是 persona 提示词纪律，调度巡检升级也只是提醒，不是工具层强制；团队累计成员上限已由 `SwarmTeamGuard` 硬强制（`maxTeamMembers` 默认 15），但硬守卫只保证总人数不越界，不能让模型在未达上限时自动选择正确角色。巡检可能出现在确属串行或轻量的小任务上，只要 Lead 写明具体不可拆理由即可，不算违规。当前 DSH 不提供模型可用的本地 worker 销毁工具，也没有给 `subagent` 传工作目录的参数；如真实会话仍出现普通问题被扩成 Deep Research、Lead 自己干活、长期用 `wait_agent` 占着主线、按问题换人导致角色上下文不积累或并发写冲突，优先检查 worker 派单 brief 与 Goal 门槛，再评估 DSH 是否新增对应控制面。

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
├── repos.md                    # 宿主机全局仓库索引（本机数据，已 .gitignore，注入不改原文；DSH 由 a8-repo-map 段规范化注入）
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
└── dsh/                        # DSH 双宿主适配层（技能根、常驻规则、全局仓库索引段、仅 DSH 蜂群模式）
    ├── index.js                # 注册 a8-mind-rules 与独立 a8-repo-map 系统提示段
    ├── cordis.patch.yml        # a8-mind 两段配置 + a8-swarm Agent preset + a8-swarm-runtime 行
    ├── repo-map-injection.test.mjs  # 仓库索引注入与规则完整性单测
    ├── swarm-runtime.js        # 自动开关 Team + 常驻看门狗与调度巡检
    └── docs/DETAIL.md          # DSH 侧配置、验证步骤与边界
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

**DeepSeek Harness 侧**：`dsh/` 是一个 DSH bundle，装一次即可让 DSH 接入 12 个技能、常驻规则段与独立的全局仓库索引段（3 个模型可见 + 9 个用户手动触发，正文按需加载；Antigravity 清单不受影响，两边共用同一份技能真源；各技能在 DSH 下的可用性与外部依赖见 [DSH 详细说明](dsh/docs/DETAIL.md)）：
- **安装**：DSH 的 **Plugins** 页 **Add plugin** 选本目录下的 `dsh/`，或用插件管理器 `install_bundle` 指向 `plugins/a8-agent-mind/dsh`；
- **生效**：安装返回 `application: applied` 后**新开会话**（已有会话锁定启动时的插件版本，不热替换）。新会话的模型可见目录应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 3 个 `a8-*`；其余 9 个手动技能（其中 `a8-herdr` 在 DSH 宿主内严禁自调）不进入日常模型清单，由用户显式输入 `/a8-commit`、`/a8-prompt` 等对应斜杠手势时按需注入正文。编目与斜杠注入仍需在真实新会话逐项核验，尚未端到端验收。`a8-mind` 同时在 DSH 注册独立的 `a8-repo-map` 全局仓库索引段；旧版插件升级后已有会话不会获得新段，需新开会话，而新会话运行期间修改 `repos.md` 会在下一次系统提示组装时读到；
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
- 查找任何模块、代码、配置或文档时，准备做磁盘目录搜索、`glob`/`grep`，或查找未知目录、路径、服务实例、运行环境、别名之前，先读**本仓入口/本仓地图（当前仓库 `AGENTS.md`）**与**全局仓库索引**的条目说明，用地图给出的候选根目录再做有界搜索并核实路径；地图截断/未命中先读完整地图源文件或详情卡。日常目标在本工作区，先读 `docs/verify.md`，再按需阅读命中的 **`docs/evergreen/` 常青文档**（仅在深挖历史背景或排障细节时顺回链查阅 `docs/records/`）；目标在其他仓库或只给仓库代号/业务名，先查**全局仓库索引**定位目标根目录，再读目标仓 `AGENTS.md` 与 `docs/verify.md`；确实未登记时明确报告并做最小确认，不盲目遍历未登记仓库。索引入口按宿主取用：DSH 首选系统提示已注入并规范化的 `a8-repo-map` 段；未注入该段的 Antigravity 宿主，按共享规则直接读 Agent Mind 插件根目录下与 `rules/` 同级的 `repos.md`（该回退尚未在 Antigravity 运行面实测）；
- 触及架构/契约/状态机/深层根因的变更在 `docs/records/YYYYMMDD-<TYPE>-<MODULE>-<SUBJECT>.md` 写入轻量工作记录后，**直接在当前上下文顺手轻量化同步** `docs/evergreen/*.md`、`docs/verify.md` 与 `AGENTS.md`（不额外启动 `docs-sync` 子代理）；每晚 20:00 定时梳理任务会通过 `scan_docs_sync.mjs` 自动跳过无变更仓，对有变动或体检异常的仓对照真实源码全面梳理补全并保留结果于工作区；常规局部改动与简单 Bug 修复严禁滥建文档。
