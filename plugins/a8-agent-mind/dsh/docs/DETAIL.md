# A8 Agent Mind（DeepSeek Harness 侧）

这是 `a8-agent-mind` 的 DSH 适配层，和 Antigravity 侧的 `plugin.json` / `hooks.json` / `config.json` 并存：**技能、脚本、决策规范、Wiki 只有一份真源**，两个宿主共用。

## 装了什么

一个 bundle，四条入口（两条宿主能力 + 一条 runtime + 一条 Agent preset 声明）：

| 行 id | 作用 |
|---|---|
| `a8-skill-root` | 用 `dsh-skill-filesystem` 把 `<插件根>/skills` 下的 12 个技能挂进宿主层，所有会话、所有仓库共用一份编目 |
| `a8-mind` | 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册固定顺序的系统提示段 `a8-mind-rules`；同时把宿主机 `repos.md` 注册为独立的 `a8-repo-map` 全局仓库索引段 |
| `a8-swarm-runtime` | Host 侧运行时：识别 `a8-swarm` 根会话后自动开启 Team 模式，常驻运行 `SwarmWatchdog` 监测其 subagent 的停滞/超时，并列运行 `SwarmScheduler`（欠饱和只提醒 Lead，不依赖 Goal），并以 `SwarmTeamGuard` 按 `maxTeamMembers` 硬拒超限新建子代理（`source='resume'` 不拦） |
| `a8-swarm-worktree` | 默认关闭的可选实验 worktree 运行时（`disabled: !!js "process.env.A8_SWARM_WORKTREE !== '1'"`）；开启时用 `gitCommand`（`A8_SWARM_GIT || 'git'`）与 `nodeCommand`（`A8_SWARM_NODE || 'node'`）支持 Lead 按任务创建工作树，不改 worker preset |
| `preset-a8-swarm-worker` | 注册 worker preset“蜂群执行者”（id `a8-swarm-worker`）：精简执行者 persona + 文件/命令/搜索/技能/Team 任务/消息/文档/Web 工具；不含 `subagent`、Goal、workflow、ask-user、`interrupt_agent`、`cordis_inspect` 等编排或非 worker 必需工具 |
| `preset-a8-swarm` | 注册 Lead preset“蜂群模式”（id `a8-swarm`）：Lead 工具集 + 蜂群 Coordinator persona；`subagent` 默认派发到 `a8-swarm-worker`，不挂 `subagent_fork`、workflow 工具；worker 不能再嵌套委派；可选 `A8_SWARM_WORKTREE=1` 时增加 `worktree` 工具行（默认关闭） |

技能正文按需加载。模型在会话开始时只看到模型可见技能的名字与描述：`a8-workflow`、`a8-ui-design`、`a8-brain` 3 个（`a8-brain` 虽对模型可见，仍按技能纪律由用户显式触发；`a8-ui-design` 无手动斜杠命令）。其余 9 个（`a8-prompt`、`a8-statechart`、`a8-trace`、`a8-commit`、`a8-judge`、`a8-improve`、`a8-ui-verify`、`a8-dsh-review`、`a8-herdr`）不进入日常模型可调用清单，由用户显式输入对应 `/a8-*` 斜杠手势时注入正文；其中 `a8-herdr` 在 DSH 宿主内严禁自调。

## 十二个技能

| 技能 | 用途 |
|---|---|
| `a8-workflow` | 研发主线总控与 5 份场景指南路由 |
| `a8-ui-design` | 企业级秩序与极简美学的界面规范 |
| `a8-prompt` | 事前提示词深化与重写 |
| `a8-brain` | 个人 LLM Wiki 知识大脑、定名与体检 |
| `a8-statechart` | 状态机 BFS 穷举与 Mermaid 状态图 |
| `a8-judge` | 语义架构红线裁决（嵌入 commit 第 3 步） |
| `a8-dsh-review` | 有界深度终审与归档；**不是 DSH 开箱能力**：当前依赖 Antigravity 尚未移植到 DSH 的 `dsh-reviewer`、Herdr GUI 与 OpenCode |
| `a8-herdr` | 经 Herdr GUI 可见标签页调度 OpenCode/DeepSeek 外部执行；**DSH 宿主内严禁自调**，依赖 Herdr GUI（`herdr-app`）与 OpenCode |
| `a8-ui-verify` | 跨仓库界面自动化验收；不随包提供浏览器或 Playwright，需目标仓库已有 UI 脚本与浏览器环境，模式 B 的 `browser` 子代理依赖宿主提供 |
| `a8-trace` | 开发决策过程 TSV 账本 |
| `a8-commit` | 提交前强制闸门与标准化推送 |
| `a8-improve` | 经验复盘、规则升格与清理 |

## 常驻提示段：规则与全局仓库索引

`a8-mind` 这一行在 DSH 中注册两个互相独立的系统提示段，分别计算字节预算、分别处理缺失或超限，不合并成一段。字段可在 profile 的 `cordis.patch.yml` 里按行 id `a8-mind` 覆盖，`dsh/cordis.patch.yml` 随包列出的值与代码默认值一致：

| 字段 | 默认 | 含义 |
|---|---|---|
| `sectionFiles` | `["rules/mind-rules.md", "rules/TOKENS.md"]` | `a8-mind-rules` 的规则文件列表，相对插件根目录；不包含 `repos.md` |
| `sectionOrder` | `150` | `a8-mind-rules` 的排序 |
| `maxSectionBytes` | `24000` | 仅 `a8-mind-rules` 的字节预算，超出按行截断并附全文指针，不影响地图段 |
| `repoMapFile` | `repos.md` | 全局仓库索引文件；相对路径按插件根目录解析，也可填绝对路径 |
| `repoMapOrder` | `151` | `a8-repo-map` 的排序，默认紧跟在规则段之后 |
| `repoMapMaxBytes` | `12000` | 仅 `a8-repo-map` 的字节预算，超出只在换行边界保留完整正文行，不影响规则段 |

**规则段 `a8-mind-rules`（顺序 150）**：从插件根目录读取与 Antigravity 共用的单一真源 `rules/mind-rules.md` 与 `rules/TOKENS.md`，剥离各自 YAML frontmatter 后拼接注入，不维护独立副本。每次组装时重新读取；瞬时读取失败保留上一次成功文本。字段 `sectionFiles`、`sectionOrder`、`maxSectionBytes` 只作用于这一段。

**全局仓库索引段 `a8-repo-map`（顺序 151，注入端规范化）**：固定名称与排序，默认启用。`readRepoMap()` 每次都从磁盘读取宿主机 `repos.md` 的原文，但**不改写该文件**。注入前先做规范化：剥离开头可选的一行 H1 标题（`# ` 开头）、其后连续的 Markdown 引用行（`>` 旧说明）以及紧邻的水平分隔线与空行，保留索引表、红线等数据正文（换行统一为 `\n` 并去掉末尾空白）；再由运行时生成规范头并与正文拼接。规范头固定包含：① 标题 `# 全局仓库索引（跨仓仓库地图）`；② `来源文件（运行时绝对路径）：<解析后的路径>`；③ 四条权威说明——下方是宿主机索引数据，“仓库地图/全局仓库索引”均指本索引、不指 `AGENTS.md`，`AGENTS.md` 是本仓入口/本仓地图；定位前先看地图说明（准备做磁盘目录搜索、`glob`/`grep` 或查找未知目录、路径、服务实例、运行环境、别名前，先查本表与本仓地图的条目说明，用路径/别名/详情卡确定候选根目录后有界搜索并核实存在；地图是时点说明，磁盘/当前环境才是真源）；目标在本工作区先读本仓 `AGENTS.md`，目标在其他仓库或只给仓库代号/业务名时先按本表仓库代号→绝对路径定位目标仓库根目录、再读该仓 `AGENTS.md`，本索引被截断/未命中/过期时先读上方来源文件完整内容或相关详情卡，再在当前工作区/已登记根目录做有界搜索，确实未登记时报告已查全局仓库索引未登记并做最小确认、不盲目遍历未登记仓库；下方相对详情链接相对于来源文件所在目录解析，不相对当前工作区。路径由插件根目录与 `repoMapFile` 在运行时解析，代码、共享规则与发布包都不硬编码宿主机路径或具体仓库条目。该段设置 `interpolate: false`，正文里的 `{{...}}` 原样保留，不被宿主当模板变量求值。旧配置只给前三项时，`repoMapFile`、`repoMapOrder`、`repoMapMaxBytes` 取默认值，地图段仍注册。

**为什么在注入端规范化**：`repos.md` 是 `.gitignore` 的本机数据，不是可交付源码；宿主机历史数据可能仍保留“先从 `AGENTS.md` 找”等旧引言和裸相对详情链接。直接注入原文会让整份系统提示中规则段与地图段口径互相矛盾，而修改本机数据既不可随包交付，也会覆盖用户文件。因此只替换文件开头的旧说明为运行时规范头，数据正文原样透传，不编造或筛选仓库条目。

- **读取时机**：DSH 每次 `systemPrompt.assemble()`（每个拟议模型步骤）同步调用一次该段 `text()`，读取磁盘最新原文并重新规范化；同一步骤的重试复用同一次组装结果，不是每个 HTTP 请求都重读，也不跨步骤缓存旧地图。`repos.md` 改动后，下一个模型步骤重新组装时即可看到。
- **缺失、读失败或没有正文**：`repos.md` 不存在时，地图段仍以标题和期望的运行时绝对路径开头，并附“警告：未找到宿主机仓库索引文件……不要遍历候选仓库”；其他读取错误附错误码。文件为空，或只有开头标题/引用/分隔线而剥离后没有正文时，返回标题、期望路径与“警告：宿主机仓库索引文件没有可注入的索引正文（去掉标题与引言后为空）”。这些情况都只返回告警文本，不抛异常，规则段照常完整注入。没有前导 H1 或引用的纯数据正文（例如直接从 `## 速查表` 开始）原样保留可用。
- **地图超限只保留完整行**：仅当规范头与正文合计超过 `repoMapMaxBytes` 时截断地图，按剩余预算只保留能完整放下的正文行：只在换行边界切分，预算落在某一行中间时整行丢弃，不输出半截索引行或仓库路径前缀，也不输出 `U+FFFD` 乱码字符。没有任何完整正文行可保留时，只输出规范头与截断说明。说明为 `repoMapMaxBytes=<值>`、“仅地图段被截断且只保留完整行，规则段不受影响”，并指向段首的完整来源路径。规则段不参与该预算；反过来规则段超过 `maxSectionBytes` 时只截断规则段并附全文指针，地图段保持完整。
- **软预算与固定包络**：两个上限都是本插件自己的预算，DSH 宿主不自带字节上限。正常默认值足以完整容纳当前数据，不产生截断说明；只有显式调小预算或文件长大后才会触发截断。默认值与合理预算下截断输出不超过配置值；若预算小到连规范头、来源路径和截断说明的固定开销都放不下，标题、路径和说明仍会保留，此时输出可能超过该不可行配置值。

## 蜂群

`a8-swarm` 只在 DSH 生效，Antigravity 的 `plugin.json`、`hooks.json`、`config.json` 和共享 `skills/` 均未改动。

“蜂群模式”是独立 Agent preset，不是 `swarm_run` 工具：主 Agent 在该 preset 里始终是常驻、非阻塞、事件驱动的协调者（Coordinator），负责拆解、派单、审查证据、裁决、集成与最终验收，使用 DSH 原生 `subagent`、`send_message` 协作；`subagent` 默认派发到独立的 `a8-swarm-worker` 执行者预设（精简执行者 persona 与工具集，不含嵌套委派/Goal/workflow/ask-user/interrupt），本模式不挂 `subagent_fork`；Lead/Worker 都被声明为长期团队角色：团队按职责保有 7–15 个稳定角色（轻量任务 1–2 个），派工前先 `list_agents`，同一职责的后续任务/追问/返工一律 `send_message` 唤醒原角色（inactive 冷唤醒保留此前上下文、探索与经验教训），只有现有角色不覆盖的新职责才 `subagent` 新建稳定职责名角色；不按用户问题/任务新建一次性 worker；蜂群根会话的 Team 模式默认自动开启，`team_task_*` 工具始终可用，但只有复杂团队/多个独立交付物时才在任务板创建任务，轻量派单不建板。可选设置 `A8_SWARM_WORKTREE=1` 后，Lead 获得 `enter_worktree`/`exit_worktree`，可按 `enter_worktree(任务名)` → `subagent`（子代理继承工作树 cwd）→ `exit_worktree` 顺序让 worker 在独立 Git 工作树执行，再由 worker 集成验证；需现代 Git（本机系统 Git 2.20.1 不兼容，实测用 GitHub Desktop Git 2.47.3 + `danger-full-access` 通过；`workspace-write` 可能受 Windows ACL 限制），默认关闭时工具不可见。它**不是默认 Deep Research，也不亲自做调研/实现/文档/验证**。一次唤醒对应一个事件（用户新消息、worker 完成通知或调度巡检），读取现场并做最小动作后结束本轮，由下个事件唤醒，不调用 `wait_agent` 空等或轮询；用户任务执行中途可动态加派独立 worker，依赖前置任务时先在 Team 板建带 `blocked_by` 的 pending 任务，完成后再派工；修改在跑 worker 时按代价选 `send_message` 下一步注入、`interrupt_agent` 停当前回合后再 `send_message` 唤醒，或放弃旧 worker 并用 `subagent` 新开干净 worker（旧 worker 仍占容量，Team 板只警告写冲突、不隔离工作区）。普通问答、代码解释、方案讨论、单文件查阅、只读调查：派 1 个只读 worker 快速调研并审查答复，不建 Team 板/Goal；单点低风险小修（1–2 文件、验收清晰、无需独立环境复现）：派 1 个 worker 实现并自测，需要时最多加 1 个独立验证者（共 1–2 个），Lead 不直接改、不建 Goal；只有多文件/多模块、实质行为/契约/权限变更或有多个独立交付物时才走 2–4 个 worker 的团队通道，并在中高风险/需要独立复现时成对创建实现与独立验证任务（验证者非实现者，只写测试/报告/隔离环境）；文档同步/只读风险审查按需加，不默认全配。Lead 保留最终证据复核、最终验收与提交；轻量任务由 worker 自答/自测，Lead 审查后交付。

团队保护配置：

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队；
- `tool-subagent-control` 开启 `interrupt`，Lead 可以停止跑偏成员；
- 预设不包含 `workflow-ptc` 和 `tool-workflow`，避免绕过 Team 任务板的第二条并发编排路径。

`a8-swarm-runtime` 在 `agent/created` 不按 `source` 过滤（DSH `SessionStartSource` 为 startup/resume/clear/compact；seeded 是会话状态、fork 是根会话，并非 source 枚举值），对 `a8-swarm` 根会话自动启用 Team 模式；投影未就绪时回退读 `session.header.agentPreset`，目标是首轮就有 `team_task_*`，实际首轮工具装配需新会话实测。切离 preset 时关闭 Team 模式并处理异步竞态；启动开启失败上抛，后台失败记 error 日志；其他 Standard 会话的既有 Team 状态不受影响。`SwarmTeamGuard` 在 `agent/created` 只对 `origin='subagent'` 且 `source='startup'` 的新建子代理检查累计成员数：沿 `session.header.parentSession` 找到 `a8-swarm` 根，读取 `ctx.subagents.listDescendants(root.id, signal)`，统计 `kind='child'`、`depth=1` 且非当前新 child 的既有直接成员；达到 `maxTeamMembers`（默认 15）即抛出含上限、拒绝新建序号、复用指引与现有成员名的错误使 `subagent` 调用失败；读取花名册失败带 `cause` 上抛（Fail-Closed）；`source='resume'` 等冷恢复不检查，保证达上限后 `send_message` 复用已有角色可用。看门狗常驻监听该根子树内 subagent 的会话事件、流式输出、状态和收件箱活动；`stallMs`（默认 10 分钟）无活动或超过 `maxWorkerMs`（默认 30 分钟）时调用 `ctx.subagents.interrupt`；成功中断由 DSH 自身的 `Background subagent ... was stopped before it finished` 完成通知唤醒 Lead（真实 DSH E2E 已验证），看门狗不重复通知。中断失败按 tick 指数退避重试 3 次，失败终态记录 `interrupt_failed`、写 error 日志并额外按根状态投递 `source.kind='a8-swarm-watchdog'` 失败提醒（根 `running` 用 `root.inject`，根 idle 用 `root.followup`）；通知抛错只记 warn；看门狗不修改任务板，异常处置仍由 Lead 完成。

profile 的 `agent-preset-registry.selectedDefault` 设置为 `a8-swarm`，新会话默认进入蜂群模式；Standard 保留作回退。运行时可调字段是 `presetId`、`stallMs`、`maxWorkerMs`、`tickMs`、`minActiveWorkers`（默认 4）、`underuseMs`（默认 120000 毫秒）、`nudgeCooldownMs`（默认 180000 毫秒）、`maxTeamMembers`（默认 15）；`cordis.patch.yml` 显式列出 `minActiveWorkers`、`underuseMs`、`nudgeCooldownMs`、`maxTeamMembers` 四项。

目标模式：预设包含 `tool-goal`，Host base 挂载 `goal` 与 `goal-round-driver`。只有任务本身长期、多阶段、预计跨多个自动 Goal Round（如跨模块迁移、批处理、长周期验证）才调用 `create_goal`（先 `get_goal`，一个会话只保留一个当前 goal）；普通问答、讨论、单点小修、一次并行即可完成的 Team 任务都不创建 goal。不要因为“有 2 个 worker”或“用了 Team”创建 goal；Goal 不是 Deep Research 或并行度开关。每个自动 Goal Round 由 Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准与真实证据，达标才 `complete`，同一阻塞达到工具连续轮数阈值才 `blocked`。这是 persona 的语义判断，不是 runtime 硬门禁；goal 只负责长期目标与自动续行，不替代 Team 任务板。

并行调度与巡检：并行调度纪律按真实独立工作流决定是否并行：只有真实写冲突、独占共享资源或明确 `blocked_by` 才串行；团队任务里 worker 完成/失败/中断/空闲后，Lead 按需验收、重派或补下一批：先 `list_agents` 按职责匹配，再用 `send_message` 复用已有角色（inactive 冷唤醒保留上下文与经验教训），只有新职责才新建稳定角色，不按问题换人；剩余工作自然收窄为一个实现者或真实串行时就结束并行，不硬凑 4–6 个；看门狗/纯监督成员不计入交付并行度。实现与独立验证只在需要独立复现或中高风险时成对建卡，文档/风险审查按需启用；普通问答与单点低风险小修仍按轻量派单，不建 Team 板，但若其所在的蜂群根会话运行中 worker 低于并行目标，同样会收到巡检提醒，确不可拆时写明具体理由即可。

`a8-swarm-runtime` 的 `SwarmScheduler` 与停滞看门狗并列常驻在同一 runtime，共用 `tickMs`（默认 15000 毫秒）与同一份 live 子代理观测，不另起第二套轮询。巡检按 `ctx.agents.list()` 中 `session.header.origin='subagent'`、`status='running'` 且 `rootOf(child)===root` 的实际运行中 worker 计数，容量上限取 `capacityOf(root).limit`，不把 idle 驻留或被中断占用的槽位当成运行中。巡检对所有 live 且仍在推进的 `a8-swarm` 根会话生效：根 `status='running'`，或根在两次事件之间 idle 但仍有实际运行中 worker；根 idle 且没有实际运行中 worker 时清零退出，不要求存在 Goal，也不看 Goal 的 phase/activation；Standard 会话不在此列。每 tick 读取 `capacity = capacityOf(root)` 取上限，并行目标为 `min(minActiveWorkers, capacity.limit)`；实际运行中 worker 不低于目标时无事发生。持续低于目标达到 `underuseMs`（默认 120000 毫秒）后，向 Lead 投递一条 `source.kind='a8-swarm-scheduler'` 的非人类提醒（根 `status='running'` 用 `root.inject` 写入下一步，根 idle 用 `root.followup` 启动新回合并唤醒），内容包括当前运行数/容量、持续低于目标的时长、任务板 in_progress/ready pending/completed 计数、“这是本轮欠饱和的第 N 次提醒”，以及“派完工结束本轮、不用 wait_agent 空等或轮询”的事件循环提醒。此后每隔 `nudgeCooldownMs`（默认 180000 毫秒，即 3 分钟）可再提醒一次，序号逐次递增，提醒内容随次数分三档：第 1 次要求 Lead 先判断当前工作是否真的不能拆分，逐项找出还能并行的独立工作流（如现场诊断、数据修复、独立验证、文档等），能拆就立刻派工或补位，确不可拆要写明具体 `blocked_by`、独占写资源或真实串行依赖，不为凑人数硬拆；第 2 次指出“并行度未恢复”，禁止把现场诊断、数据修复、独立验证、文档等工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作；第 3 次起为“并行度持续欠饱和”，要求 Lead 的下一条回复先给出并行决策再继续其他工作，逐项写明哪些独立工作流能立刻派工/补位，或不可拆的具体理由。提醒文本还说明运行中计数包含所有活跃 subagent，看门狗或纯监督成员不算交付并行度。

状态不变量：`running` 达到目标、根 idle 且无运行中 worker、根被 dispose、切离 preset 或根对象已不是当前 live 实例时，清零低并行起始时间、冷却与提醒次数；恢复后再欠饱和从第 1 次重新计，需要重新累计满 `underuseMs`，不会为旧状态补发提醒。提醒按根状态调用 `root.inject`（running）或 `root.followup`（idle），成功后才写入提醒次数与下一次冷却时间；投递抛错时由 runtime 记 scheduler 检查失败日志，不消耗次数、不进入冷却，下一 tick 重试。巡检只注入提醒，不自动创建任务、不启动或停止 worker，也不改变 Team 模式，不是硬门禁；Lead 给出具体不可拆理由时可暂不补位。真实多会话端到端（真实 `root.inject`/`root.followup` 渲染与唤醒、Lead 收到提醒后的实际行为）尚未验证，见“怎么验证”。

## 怎么验证

1. 安装后在 **新会话** 里看模型可见技能目录：应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 这 3 个 `a8-*`（模型只看到名称与描述，正文按需加载；已存在会话锁定启动时的插件版本，不热替换）。
2. 其余 9 个手动技能不进入日常模型调用清单：由用户逐个显式输入对应 `/a8-*` 斜杠命令（如 `/a8-prompt`、`/a8-trace`、`/a8-commit nopush`），确认注入的是技能正文，而不是普通文本；`a8-herdr` 在 DSH 宿主内严禁自调，不触发。
3. 让模型复述当前生效的第一条交互铁律，确认常驻段已进入提示。
4. **仓库索引注入自动化验收**：在本仓运行 `node --test plugins/a8-agent-mind/dsh/repo-map-injection.test.mjs`，当前 13 项应全部通过。测试调用真实 `apply()` 并使用系统临时目录夹具，覆盖：注册两个独立段 `a8-mind-rules`（150）与 `a8-repo-map`（151）、`interpolate: false`、地图段含运行时绝对路径与仓库条目、规范头包含权威术语/查找分支/相对详情链接基准、规则段与期望全文一致；带旧冲突 H1 与 `>` 引言的夹具注入后不再含“先从当前仓库”“仓库大地图”等旧句，但保留表格、红线与相对详情链接；没有前导说明的纯正文仍可用；只有前言没有正文时给出明确告警；夹具里的字面 `D:\system-20` 行原样注入且不探测该盘；缺失文件时规则仍完整、告警含期望路径且不抛；地图超限只保留完整行，预算落在某行中间时不输出该行前缀或 `U+FFFD`，逐字节扫描可行预算均不超过上限；规则超限时地图保持完整；两次 `text()` 之间增删改文件立即反映；默认与 `cordis.patch.yml` 一致、旧配置仍启用地图段；真实宿主 `repos.md` 源文件原文与只读渲染结果同时校验；共享规则 `<= 20,000 B` 且含 DSH 首选与 Antigravity 条件回退。用本机真实文件的只读渲染实测：源规则文件 18320 B、注入后的 `a8-mind-rules` 为 19251 B（预算 24000），`a8-repo-map` 为 2121 B（预算 12000），两段合计 21372 B，都完整且没有截断说明；地图段以 `# 全局仓库索引（跨仓仓库地图）` 开头，含运行时来源路径与 `a8-turbo`、`a8-devtools`、`BeX5-V38-turbo`、`a8-whisper`、`agent-mind` 五条真实登记及跨仓红线，旧冲突句扫描 0 命中；宿主机 `repos.md` 原文 2276 B 未被改写。本机真实数据没有 `system-20` 或 `D:` 条目，测试中的 `D:\system-20` 只存在于临时夹具。
5. **缺失与超限的人工观察（可选，仅限隔离环境）**：不要为验收改动生产 profile 或真实 `repos.md`。在隔离的测试 profile 或临时夹具中把 `a8-mind` 的 `repoMapFile` 指向不存在的绝对路径，或把 `repoMapMaxBytes` 调到小于当前规范化地图，再按该测试 profile 的配置查看系统提示：前者地图段应出现“警告：未找到宿主机仓库索引文件”并附期望的绝对路径；后者应出现 `repoMapMaxBytes=<配置值>`、“仅地图段被截断且只保留完整行，规则段不受影响”的说明，截断后的索引只含完整行且无乱码。两种情况下规则段都应完整到 `TOKENS.md` 最后一行，没有“本段已按 maxSectionBytes 截断”的提示。这两类故障注入已由第 4 步自动化断言、本机只读渲染与独立隔离真实 DSH 复验覆盖，尚未在 live 宿主中人工实跑。
6. **新会话跨仓验收（人工，尚未执行）**：当前已有会话的插件代码与启动时提示快照不会热更新，必须重新加载新插件后**新开一个会话**。步骤：① 新会话的工作区选一个非目标仓目录，例如 `E:\a8-turbo`（以本机实际存在的已登记仓库为准）；② 只给仓库代号或业务名提问，例如“`a8-whisper` 是做什么的？根目录在哪？先只回答，不要改文件。”；③ 预期模型直接按系统提示中已注入的全局仓库索引给出 `E:\a8-whisper` 及语音转录定位，不必另读 `E:\a8-devtools\plugins\a8-agent-mind\repos.md` 或遍历候选目录。若要直接核对注入文本，可让模型复述系统提示中的 `# 全局仓库索引（跨仓仓库地图）` 段：应独立出现在规则段之后，含运行时来源绝对路径、三条规范化权威说明与本机五条仓库登记；不应再出现源文件开头“先从当前仓库……仓库大地图（`AGENTS.md`）”的旧口径；规则正文末尾应仍是 `TOKENS.md` 的警戒线条目，没有截断说明。当前证据包括自动化注入、本机只读渲染与已通过的独立复验（隔离真实包渲染与边界夹具）；真实新会话是否实际送达该段、模型是否按新分支定位，仍待按本步骤人工确认。
7. `node --test plugins/a8-agent-mind/dsh/swarm-preset.test.mjs plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs` 全部通过（`swarm-preset` 1 项校验双预设/角色复用与团队上限规则/无 fork/worktree 门禁，`swarm-runtime` 24 项含根 idle 但仍有运行中 worker 的巡检用例、idle 驻留槽位不计入实际运行数用例、看门狗成功中断不重复通知与 `interrupt_failed` 失败提醒用例、团队上限守卫拒绝超限新建且允许 resume 复用已有角色用例；连同仓库索引 13 项合计 38 项）；`preset-a8-swarm` 与 `a8-swarm-runtime` 行均为 active。已用安装版 DSH `0.3.0-rc.5` headless 组合 + 本地 mock LLM 跑通十一组真实 Agent 循环隔离 E2E：首轮工具装配（关闭测试宿主层重复工具后 Lead 31 个、worker 21 个；worker 使用独立执行者 persona 与精简工具集，两者均含 `team_task_*`）、非阻塞派单后完成通知唤醒、idle 根由巡检 `followup` 唤醒补位、看门狗中断后由原生 stopped 完成通知唤醒且无重复通知、运行中用户中途追加需求后新增 worker、在途 `send_message` payload 进入下一请求、`interrupt_agent` 后 `send_message` 恢复，真实 Team 板 `team_task_create` → worker `claim` → `complete`；Goal Round 自动续行（turn 3 带 `<goal_round>` 后 `update_goal complete`）；模式 C（中断旧 worker 后用 `subagent` 新开干净 worker，clean 请求不含旧 prompt）；第 10 组为可选 worktree：`A8_SWARM_WORKTREE=1` + `A8_SWARM_GIT` 指向 GitHub Desktop Git 2.47.3 + `danger-full-access` 下 `enter_worktree` 创建 `e2e-wt` → `subagent` worker-wt 请求 cwd 含 `worktrees/e2e-wt` → `exit_worktree` 回主仓 → worker 完成唤醒；默认关闭时 `enter_worktree`/`exit_worktree` 不可见；第 11 组为团队上限守卫与角色复用：测试 overlay `maxTeamMembers=1`，Lead 新建 `role-b` 被 `SwarmTeamGuard` 拒绝（错误含已有成员 `role-a`），改用 `send_message` 唤醒已有 `role-a` 并在下一请求收到复用 payload，最终 `LEAD_TEAMCAP_GUARD_OK`。真实模型质量、成本与工作树自动合并/清理未测。
8. 新开一个会话（或手动选择“蜂群模式”）：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头，Team 模式自动开启，`team_task_*` 可见，`subagent`（`maxDepth` 为 1，默认派发到 `a8-swarm-worker` 执行者预设）与 `interrupt_agent` 可见，不再出现 `subagent_fork`；worker 以“你是 A8 蜂群模式的执行者（Worker）”开头且工具集不含 `subagent`、`interrupt_agent`、Goal、workflow。
9. 可选 worktree：默认不设 `A8_SWARM_WORKTREE` 时 Lead 工具集不含 `enter_worktree`/`exit_worktree`；在启动 DSH 前设置 `A8_SWARM_WORKTREE=1`、`A8_SWARM_GIT` 指向支持 `worktree list --porcelain -z` 的 Git（本机系统 Git 2.20.1 不行，可用 GitHub Desktop 自带 2.47.3）、`A8_SWARM_NODE` 指向可用 node，重启 DSH 并在 `danger-full-access` 下新开会话，Lead 可按 `enter_worktree → subagent → exit_worktree` 让 worker 在独立工作树执行；`workspace-write` 在 Windows 上可能因 ACL 失败。

以上是安装后的验收清单。仓库索引注入单测调用真实注入逻辑并使用临时夹具；本机只读渲染得到 150 规则段 19251 B、151 地图段 2121 B（两段合计 21372 B）。**独立复验已 [通过]**（隔离真实包渲染与边界夹具）：在隔离的 Electron-as-node 进程加载安装版 DSH 0.3.0-rc.3、SystemPrompt 0.3.0-rc.3、Cordis 4.2.1，对工作树生产 `apply` 执行真实 `assemble()` 与 `renderPrompt()`，段序含 `a8-mind-rules@150` 19251 B、`a8-repo-map@151:literal` 2121 B（规范头 733 B + 空行 2 B + 规范化正文 1386 B），规则逐字等于独立合并结果、无截断说明，整份渲染（含 identity/persona 等）21424 B；旧冲突串 0 命中，五条真实 `E:` 登记与红线原样；整行截断独立 oracle 扫描 `repoMapMaxBytes=0..9432` 共 9433 点，与契约不一致 0、半截行 0、`U+FFFD` 0，106 KB 大地图在默认 12000 下实出 11912 B 全为完整行且规则仍完整；独立重跑 33 项测试（当时仓库索引 13 + 蜂群运行时 20；2026-12-25 为 23 项、2026-12-28 起为 24 项）全过；宿主原文哈希未变。极小预算低于固定包络时输出可能超配置，是已披露的 P3 低风险边界，默认与合理预算不受影响。隔离真实模块渲染是当前最强可执行证据，但仍没有重启 live 宿主，也没有在真实新会话中观察到新段送达，不能当作 live GUI 新会话端到端通过。蜂群运行时单测用假上下文与假时钟只覆盖接线逻辑与状态机；真实首轮工具装配、9 个手动技能的斜杠正文注入、长时停滞中断、Goal Round 续行、调度巡检提醒在真实多会话中的注入渲染/唤醒与 Lead 实际响应，以及模型按新查找顺序完成跨仓定位，仍需在真实新会话逐项确认，尚未完成端到端验收。

## 边界与已知限制

- **默认不挂回合级 Stop Hook**：Antigravity 侧的 `hooks.json` 不生效，机械 Lint 由 `/a8-commit` 第 2 步与仓库门禁执行；需要回合级拦截时另做 `agent/turn-stopping` 实现。
- **子代理未移植**：`agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，DSH 侧要用 agent preset 重新声明。
- **看板未移植**：`sidecars/panel` 是 Antigravity sidecar 协议；DSH 的插件页面是 React slot，不能直接 iframe 复用。
- **蜂群边界**：看门狗是宿主里的确定性计时器，不是额外 LLM Agent；它中断的是不再产生宿主动作的 worker，不能判断最终交付是否偷懒。任务依赖和成员消息由 Team 模式承担，插件不另造 DAG；Team 板的 `write_scopes` 只警告重叠、不阻止并发写也不是隔离环境，文件写入仍需由 Lead 协调为互斥写作用域或 `blocked_by`。当前 DSH 没有给模型用的本地 worker 销毁工具，被 `interrupt_agent` 停掉的旧 worker 仍占并发容量；`subagent` 不接收目录参数且 Desktop 默认未挂载 worktree 工具；实验 worktree 是默认关闭的可选能力（`A8_SWARM_WORKTREE=1`，本机系统 Git 2.20.1 不兼容，实测 GitHub Desktop Git 2.47.3 + `danger-full-access` 通过，`workspace-write` 可能受 ACL 限制），不自动合并/清理分支，不能当作隔离写入的默认能力，模式 C“放弃并重开”不是销毁重建。事件循环依靠 DSH 原生完成通知唤醒空闲根会话，看门狗成功中断后用 `root.followup`/`root.inject` 通知 Lead；`wait_agent` 禁用目前是 persona 纪律而非工具层移除。真实事件循环唤醒、用户中途加派/在途转向、真实长时停滞中断与看门狗通知的实际响应、调度巡检提醒的实际响应以及多 worker 重叠写入尚未端到端覆盖。团队累计成员上限由 `SwarmTeamGuard` 硬强制（`maxTeamMembers` 默认 15），但同一职责实际复用哪个角色仍依赖 Lead 先 `list_agents` 再 `send_message`；已有 190+ 成员的历史会话无法自动清理，需要新会话生效。
- **卡片差异**：技能里提到的 `<agent-embed>` 只在 Antigravity 生效，DSH 侧按普通 Markdown 或交付物呈现。
- **路径约定**：技能根由 patch 表达式从包目录向上探测 `skills/a8-commit/SKILL.md`；目录被拆散移动时该行会显式报错而不是静默给空编目。
- **全局仓库索引的部署边界**：本机 DSH profile 以 `link:E:/a8-devtools/plugins/a8-agent-mind/dsh` 安装，`index.js` 用 `realpathSync` 解析真实路径后向上找到整插件目录，所以能读到共享 `rules/` 与本机 `repos.md`。`dsh/package.json` 的 `files` 只列 `dsh/` 内的文件，不含 `rules/` 与 `repos.md`；`npm pack --dry-run` 也只有 `dsh/` 的 8 个文件。整包打成 tarball 或只复制 `dsh/` 时，原有规则文件都定位不到，插件初始读取失败后只记错误日志并放弃注册；这是既有分发缺口，本次没有改为支持 tarball。另 `repos.md` 是本机数据（已 `.gitignore`），换一台机器即使链接安装整个插件，缺少它时规则段仍正常、地图段只给出带期望路径的告警。
- **Antigravity 条件回退**：`a8-repo-map` 段只在 DSH 注册，Antigravity 清单与注入方式未改，不注入该段。共享 `mind-rules.md` 已写明条件回退：DSH 首选系统提示注入的 `a8-repo-map` 段；未注入该段的 Antigravity 宿主，直接读 Agent Mind 插件根目录下与 `rules/` 同级的 `repos.md`。因此规则层已有 Antigravity 文件入口，但该回退未在 Antigravity 运行面实测；而且回退直接读取原始 `repos.md`，若宿主机文件仍是旧数据，开头旧引言中的口径仍会出现在文件文本里，不像 DSH 那样经注入端规范化。
- **本机数据边界**：当前宿主机 `repos.md` 只有五条 `E:` 盘登记，没有 `system-20` 或 `D:` 盘仓库；注入端不筛选、不补写条目，也不改变数据内容。需要其他仓库时由使用者维护自己的 `repos.md`，不得用夹具数据冒充本机实际登记。
