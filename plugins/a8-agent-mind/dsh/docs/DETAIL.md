# A8 Agent Mind（DeepSeek Harness 侧）

这是 `a8-agent-mind` 的 DSH 适配层，和 Antigravity 侧的 `plugin.json` / `hooks.json` / `config.json` 并存：**技能、脚本、决策规范、Wiki 只有一份真源**，两个宿主共用。

## 装了什么

一个 bundle，四条入口（两条宿主能力 + 一条 runtime + 一条 Agent preset 声明）：

| 行 id | 作用 |
|---|---|
| `a8-skill-root` | 用 `dsh-skill-filesystem` 把 `<插件根>/skills` 下的 12 个技能挂进宿主层，所有会话、所有仓库共用一份编目 |
| `a8-mind` | 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册固定顺序的系统提示段 `a8-mind-rules` |
| `a8-swarm-runtime` | Host 侧运行时：识别 `a8-swarm` 根会话后自动开启 Team 模式，常驻运行 `SwarmWatchdog` 监测其 subagent 的停滞/超时，并并列运行 `SwarmScheduler`：对运行中的 `a8-swarm` 根会话持续欠饱和只提醒 Lead，不依赖 Goal |
| `preset-a8-swarm` | 注册 Agent preset“蜂群模式”（id `a8-swarm`）：Standard 工具集 + 蜂群 Lead persona + 团队保护配置 |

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

## 常驻红线段

`a8-mind` 直接从插件根目录读取与 Antigravity 共用的单一真源 `rules/mind-rules.md` 与 `rules/TOKENS.md`（剥离各自 YAML frontmatter 后拼接注入），不再维护独立副本。字段可在 profile 的 `cordis.patch.yml` 里按行 id 覆盖：

| 字段 | 默认 | 含义 |
|---|---|---|
| `sectionFiles` | `["rules/mind-rules.md", "rules/TOKENS.md"]` | 相对插件根目录的规则文件列表 |
| `sectionOrder` | `150` | 系统提示段排序 |
| `maxSectionBytes` | `24000` | 段的字节上限，超出按行截断并附全文指针 |

## 蜂群

`a8-swarm` 只在 DSH 生效，Antigravity 的 `plugin.json`、`hooks.json`、`config.json` 和共享 `skills/` 均未改动。

“蜂群模式”是独立 Agent preset，不是 `swarm_run` 工具：主 Agent 在该 preset 里始终是编排、审查和管理层，使用 DSH 原生 `subagent`、`send_message`（复杂团队再加 `team_task_*`）协作，但**不是默认 Deep Research，也不亲自做调研/实现/文档/验证**。Lead 默认状态是调度与等待，以保持随时接收新用户需求、方向调整、追加或改派 worker 的能力。普通问答、代码解释、方案讨论、单文件查阅、只读调查：派 1 个只读 worker 快速调研并审查答复，不建 Team 板/Goal；单点低风险小修（1–2 文件、验收清晰、无需独立环境复现）：派 1 个 worker 实现并自测，需要时最多加 1 个独立验证者（共 1–2 个），Lead 不直接改、不建 Goal；只有多文件/多模块、实质行为/契约/权限变更或有多个独立交付物时才走 2–4 个 worker 的团队通道，并在中高风险/需要独立复现时成对创建实现与独立验证任务（验证者非实现者，只写测试/报告/隔离环境）；文档同步/只读风险审查按需加，不默认全配。Lead 保留最终证据复核、最终验收与提交；轻量任务由 worker 自答/自测，Lead 审查后交付。

团队保护配置：

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队；
- `tool-subagent-control` 开启 `interrupt`，Lead 可以停止跑偏成员；
- 预设不包含 `workflow-ptc` 和 `tool-workflow`，避免绕过 Team 任务板的第二条并发编排路径。

`a8-swarm-runtime` 在 `agent/created` 不按 `source` 过滤（DSH `SessionStartSource` 为 startup/resume/clear/compact；seeded 是会话状态、fork 是根会话，并非 source 枚举值），对 `a8-swarm` 根会话自动启用 Team 模式；投影未就绪时回退读 `session.header.agentPreset`，目标是首轮就有 `team_task_*`，实际首轮工具装配需新会话实测。切离 preset 时关闭 Team 模式并处理异步竞态；启动开启失败上抛，后台失败记 error 日志；其他 Standard 会话的既有 Team 状态不受影响。看门狗常驻监听该根子树内 subagent 的会话事件、流式输出、状态和收件箱活动；`stallMs`（默认 10 分钟）无活动或超过 `maxWorkerMs`（默认 30 分钟）时调用 `ctx.subagents.interrupt`，中断失败按 tick 指数退避重试 3 次，失败终态记录 `interrupt_failed` 并写 error 日志；看门狗不修改任务板，异常处置仍由 Lead 完成。

profile 的 `agent-preset-registry.selectedDefault` 设置为 `a8-swarm`，新会话默认进入蜂群模式；Standard 保留作回退。运行时可调字段是 `presetId`、`stallMs`、`maxWorkerMs`、`tickMs`、`minActiveWorkers`（默认 4）、`underuseMs`（默认 120000 毫秒）、`nudgeCooldownMs`（默认 180000 毫秒）；`cordis.patch.yml` 显式列出 `minActiveWorkers`、`underuseMs`、`nudgeCooldownMs` 三项阈值。

目标模式：预设包含 `tool-goal`，Host base 挂载 `goal` 与 `goal-round-driver`。只有任务本身长期、多阶段、预计跨多个自动 Goal Round（如跨模块迁移、批处理、长周期验证）才调用 `create_goal`（先 `get_goal`，一个会话只保留一个当前 goal）；普通问答、讨论、单点小修、一次并行即可完成的 Team 任务都不创建 goal。不要因为“有 2 个 worker”或“用了 Team”创建 goal；Goal 不是 Deep Research 或并行度开关。每个自动 Goal Round 由 Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准与真实证据，达标才 `complete`，同一阻塞达到工具连续轮数阈值才 `blocked`。这是 persona 的语义判断，不是 runtime 硬门禁；goal 只负责长期目标与自动续行，不替代 Team 任务板。

并行调度与巡检：并行调度纪律按真实独立工作流决定是否并行：只有真实写冲突、独占共享资源或明确 `blocked_by` 才串行；团队任务里 worker 完成/失败/中断/空闲后，Lead 按需验收、重派或补下一批、复用已有 inactive 专家；剩余工作自然收窄为一个实现者或真实串行时就结束并行，不硬凑 4–6 个；看门狗/纯监督成员不计入交付并行度。实现与独立验证只在需要独立复现或中高风险时成对建卡，文档/风险审查按需启用；普通问答与单点低风险小修仍按轻量派单，不建 Team 板，但若其所在的蜂群根会话运行中 worker 低于并行目标，同样会收到巡检提醒，确不可拆时写明具体理由即可。

`a8-swarm-runtime` 的 `SwarmScheduler` 与停滞看门狗并列常驻在同一 runtime，共用 `tickMs`（默认 15000 毫秒）与同一份 `subagents.capacityOf(root).running` 计数，不另起第二套轮询。巡检对所有 live 且 `status='running'` 的 `a8-swarm` 根会话生效，不要求存在 Goal，也不看 Goal 的 phase/activation；Standard 会话不在此列。每 tick 读取 `capacity = capacityOf(root)`，并行目标为 `min(minActiveWorkers, capacity.limit)`；`running` 不低于目标时无事发生。持续低于目标达到 `underuseMs`（默认 120000 毫秒）后，向 Lead 注入一条 `source.kind='a8-swarm-scheduler'` 的非人类提醒，内容包括当前运行数/容量、持续低于目标的时长、任务板 in_progress/ready pending/completed 计数，以及“这是本轮欠饱和的第 N 次提醒”。此后每隔 `nudgeCooldownMs`（默认 180000 毫秒，即 3 分钟）可再提醒一次，序号逐次递增，提醒内容随次数分三档：第 1 次要求 Lead 先判断当前工作是否真的不能拆分，逐项找出还能并行的独立工作流（如现场诊断、数据修复、独立验证、文档等），能拆就立刻派工或补位，确不可拆要写明具体 `blocked_by`、独占写资源或真实串行依赖，不为凑人数硬拆；第 2 次指出“并行度未恢复”，禁止把现场诊断、数据修复、独立验证、文档等工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作；第 3 次起为“并行度持续欠饱和”，要求 Lead 的下一条回复先给出并行决策再继续其他工作，逐项写明哪些独立工作流能立刻派工/补位，或不可拆的具体理由。提醒文本还说明运行中计数包含所有活跃 subagent，看门狗或纯监督成员不算交付并行度。

状态不变量：`running` 达到目标、根不再 `running`、根被 dispose、切离 preset 或根对象已不是当前 live 实例时，清零低并行起始时间、冷却与提醒次数；恢复后再欠饱和从第 1 次重新计，需要重新累计满 `underuseMs`，不会为旧状态补发提醒。提醒先调用 `root.inject`，成功后才写入提醒次数与下一次冷却时间；`inject` 抛错时由 runtime 记 scheduler 检查失败日志，不消耗次数、不进入冷却，下一 tick 重试。巡检只注入提醒，不自动创建任务、不启动或停止 worker，也不改变 Team 模式，不是硬门禁；Lead 给出具体不可拆理由时可暂不补位。真实多会话端到端（真实 `root.inject` 渲染与唤醒、Lead 收到提醒后的实际行为）尚未验证，见“怎么验证”。

## 怎么验证

1. 安装后在 **新会话** 里看模型可见技能目录：应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 这 3 个 `a8-*`（模型只看到名称与描述，正文按需加载；已存在会话锁定启动时的插件版本，不热替换）。
2. 其余 9 个手动技能不进入日常模型调用清单：由用户逐个显式输入对应 `/a8-*` 斜杠命令（如 `/a8-prompt`、`/a8-trace`、`/a8-commit nopush`），确认注入的是技能正文，而不是普通文本；`a8-herdr` 在 DSH 宿主内严禁自调，不触发。
3. 让模型复述当前生效的第一条交互铁律，确认常驻段已进入提示。
4. `node --test plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs` 全部通过；`preset-a8-swarm` 与 `a8-swarm-runtime` 行均为 active。
5. 新开一个会话（或手动选择“蜂群模式”）：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头，Team 模式自动开启，`team_task_*` 可见，`subagent`/`subagent_fork` 的 `maxDepth` 为 1，`interrupt_agent` 可见。

以上是安装后的验收清单。运行时单测用假上下文与假时钟只覆盖接线逻辑与状态机；真实首轮工具装配、9 个手动技能的斜杠正文注入、长时停滞中断、Goal Round 续行，以及调度巡检提醒在真实多会话中的注入渲染、唤醒与 Lead 实际响应，仍需在真实新会话逐项确认，尚未完成端到端验收。

## 边界与已知限制

- **默认不挂回合级 Stop Hook**：Antigravity 侧的 `hooks.json` 不生效，机械 Lint 由 `/a8-commit` 第 2 步与仓库门禁执行；需要回合级拦截时另做 `agent/turn-stopping` 实现。
- **子代理未移植**：`agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，DSH 侧要用 agent preset 重新声明。
- **看板未移植**：`sidecars/panel` 是 Antigravity sidecar 协议；DSH 的插件页面是 React slot，不能直接 iframe 复用。
- **蜂群边界**：看门狗是宿主里的确定性计时器，不是额外 LLM Agent；它中断的是不再产生宿主动作的 worker，不能判断最终交付是否偷懒。任务依赖和成员消息由 Team 模式承担，插件不另造 DAG；文件写入仍需由 Lead 用 `write_scopes` 协调。真实长时停滞中断、真实多会话中调度巡检提醒的注入渲染/唤醒与 Lead 实际响应，以及多 worker 重叠写入尚未覆盖。
- **卡片差异**：技能里提到的 `<agent-embed>` 只在 Antigravity 生效，DSH 侧按普通 Markdown 或交付物呈现。
- **路径约定**：技能根由 patch 表达式从包目录向上探测 `skills/a8-commit/SKILL.md`；目录被拆散移动时该行会显式报错而不是静默给空编目。
