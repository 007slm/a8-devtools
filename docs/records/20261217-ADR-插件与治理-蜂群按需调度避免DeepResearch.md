# ADR：蜂群按需调度，避免把普通问题做成 Deep Research

- **日期**：2026-12-17
- **状态**：部分失效（被 20261221-ADR-插件与治理-蜂群并行巡检去Goal门禁与升级提醒.md 更新）
- **域**：插件与治理
- **取代**：无

> **[部分失效（2026-12-21）]** 以下正文为当时历史快照。其中“轻量派单不触发巡检、调度巡检仅对 active+armed 的 Goal 生效、冷却 10 分钟且只报数字”的巡检口径已被 [蜂群并行巡检去掉 Goal 门禁并升级欠饱和提醒](20261221-ADR-插件与治理-蜂群并行巡检去Goal门禁与升级提醒.md) 更新：现行调度巡检对所有 live 且仍在推进的 `a8-swarm` 根会话生效（根 `running`，或根在两次事件之间 idle 但仍有运行中 worker；2026-12-25 进一步更新，见 [蜂群 Lead 改为长生命周期、事件驱动的 Coordinator](20261225-ADR-插件与治理-蜂群长生命周期Coordinator事件循环.md)），不再依赖 Goal 是否存在或处于 active/armed；默认每 3 分钟可重复提醒并按次数升级，只提醒、不自动建任务或启动 worker。其余“Lead 永不亲自做主线工作、轻量派单最小 worker、Goal 只给长期多轮任务”等规则继续有效。当前系统真相以 [agent-mind-governance.md](../evergreen/agent-mind-governance.md) 为准。

---

## 1. 问题与目标

- 用户先反馈：蜂群模式下普通问题也被拆成多个 Agent 做多轮深度调研，默认走成 Deep Research；用户要的是“任务尽可能拆解并行、快速地做，调度不是做深”。
- 用户随后明确角色边界：**主 Agent 一定是留下来做编排的，不能让主 Agent 来干活**；它是编排、审查、方向把控、任务调度的管理层。小修改就派 1 个 worker，必要时 1–2 个 worker；普通问答/只读调研也由 1 个 worker 快速完成，Lead 不能亲自查/答/改。主线程应处于调度和等待，以便随时接收新用户需求、方向调整、新任务并追加 worker；把细碎工作留给 Lead 会把它卡住，失去调度能力。用户不认可上一版“Lead 直接回答/直接修”的快速通道。
- 真实反例：`session-ea91facd-3b81-44c1-9d6c-9b1739359826`（`E:\ai_engine`，`a8-swarm`）首轮用户只问一个设计讨论问题：“还有必要写 ConversationMessage 这张表吗？……先和我沟通好想法，先不要动手改。”
  - 当时系统提示 seq 8 包含上一轮的“虫族爆兵”“除不读仓库/不改文件/不需多步验证的纯事实问答外，任何需要读代码/查资料/设计方案/写文件/跑验证的请求必须至少启动 1 个 worker”“任何改代码/行为/配置语义/准备提交的改动至少 2 个 worker”“目标模式 ≥2 个 worker/独立工作流”等强规则。
  - Lead 的 reasoning 直接引用该规则：“This is a pure discussion / analysis question — no code modification. But it requires reading the codebase and docs... Per my lead role: '除...外，任何需要读代码...必须至少启动 1 个 worker'... So I should dispatch workers to investigate in parallel”。随后首轮创建 task-1..4、启动 4 个只读 subagent（msg-map、event-truth、flow-impact、dsh-official），调用 8 次 wait_agent，耗时约 12 分钟；期间没有写代码、没有创建 goal，但用户中途追问“不是，我就问个问题，你在研究什么？研究这么久？”。
  - 说明 Deep Research 的直接原因是上一轮强规则过度纠偏；同时，用户指出的原角色（Lead 做编排/审查/等待）不能被上一版“Lead 可以直接答/直接修”的快速通道替代。
- 目标：**Lead 永远不亲自做调研/实现/文档/验证，只编排、审查、裁决、集成、验收、提交和等待**；轻量任务只派最小数量的 worker（普通问答 1 个只读 worker；小修 1–2 个）；只有真正多独立交付物/中高风险并行任务才组队；只有长期多轮任务才进入目标模式。既不让 Lead 被小工作卡住，也不把普通问题扩成 4 个研究 worker。

## 2. 核心设计与结论

- **角色边界（最终定案）**：
  - Lead 的默认状态是调度和等待：派单后等待 worker 结果，随时准备接收新用户需求、方向调整、追加/改派 worker。Lead 不在主线读代码、查资料、做研究、改文件、跑测试或写文档。
  - 所有调研/分析/实现/文档/验证都交给 worker；Lead 只做拆解、派单、审查证据、裁决、集成、最终验收、提交和给用户答复。只有 worker 全部受阻或失败时才由 Lead 接管实现并记录原因。
  - Lead 可以审查 diff、测试结果和证据，但不得以“快速通道”为由代替 worker 做首轮调研、实现或验证。
- **轻量派单（替代上一版快速通道）**：
  - 普通问答、代码解释、方案/架构讨论、单文件查阅、只读调查：Lead 派 **1 个只读 worker**；brief 只给用户问题和最小必要范围，明确“快速给结论、做最少必要阅读、不扩成多角度/穷尽式 Deep Research”。不建 Team 任务板、不建 Goal、不配独立验证/文档/风险审查，Lead 不亲自查/答。
  - 单点低风险小修（1–2 个文件、行为和验收清晰、无需独立环境复现）：Lead 派 **1 个 worker** 实现并自测；需要独立复现或风险较高时最多加 1 个独立验证者（共 1–2 个 worker）。不建 Goal、不强制独立验证；Lead 不直接改。
  - 轻量派单仍通过 `subagent`/`subagent_fork` 派发，Lead 等待/审查结果后答复；不需要 Team 板上的大阵仗。
- **团队通道**：只有多文件/多模块、实质行为/契约/权限/安全变化或有多个独立交付物时，才建 Team 任务板并按独立工作流启动 2–4 个 worker；独立验证、文档同步、只读风险审查按需启用，不默认全配；仅中高风险/需独立复现时成对创建实现与独立验证任务（验证者非实现者，只写测试/报告/隔离环境）。
- **目标模式**：只有任务本身长期、多阶段、预计跨多个自动 Goal Round（跨模块迁移、批量修复、长周期验证）才创建 goal；普通问答、讨论、单点小修、一次并行即可完成的 Team 任务不建 goal，不能因为“有 2 个 worker”“用了 Team”或“想更严谨”就建。Goal 不是 Deep Research 或并行度开关。
- **并行调度纪律**只对已进入团队且确有独立工作流的任务生效：仍有独立交付物时持续补位、复用 inactive 专家；剩余工作自然收窄为一个实现者/真实串行时结束并行，不硬凑 4–6 个。看门狗/纯监督不计交付并行度。
- **运行时**：`SwarmScheduler` 仍只对 active+armed 的长期 goal、running 的蜂群根会话生效；轻量派单/小修不建 goal，因此不触发巡检，也不会被“并行不足”提醒推向多 worker。schedule 数值/升级逻辑不变。
- **不采用的方案**：上一版“Lead 可以直接回答/直接修”的快速通道（用户明确不认可，会把管理层卡在细碎工作）；上一版“任何读代码/查资料/设计方案至少 1 worker、任何改代码至少 2 worker、≥2 worker 就 Goal”的过度纠偏（普通问题变 Deep Research）；没有任何团队并行规则（真并行任务会退化）；工具层禁止 Lead/worker（权限过重）。
- **判断边界**：这是提示词层的按需派单，不是确定性分类器。Lead 仍可能在边界任务上误判 worker 数量或读/写分配；本次先固定“Lead 永不亲自干活、轻量任务最少 worker、Goal 只给长期任务”三条主不变量。真实会话若仍出现 Lead 自己查/改、普通问答派 4 个 worker、或小修强塞 Goal，再考虑运行时/工具层硬约束，而不是继续加重口号。

## 3. 当时验证范围

- `cordis.patch.yml` 通过 YAML 解析；preset 仍为 26 个顶层插件行，`tool-goal`/`command-goal` 仍在；persona 已包含“Lead 始终是编排/审查/管理层”“普通问答/只读调查由 1 个只读 worker 快速调研，Lead 不亲自查/答”“小修由 1 个 worker 实现，需要时共 1–2 个，Lead 不直接改”“团队通道 2–4 个”“Goal 只给长期多轮”“并行调度纪律仅团队任务”等规则；旧的“虫族爆兵”“任何需要读代码…至少 1 个 worker”“任何改代码…至少 2 个 worker”“≥2 worker 就建 goal”已移除。
- `swarm-runtime.js` 本次不改代码；现有 `swarm-runtime.test.mjs` 14 项仍通过（调度巡检仅 active+armed goal/running root，不会在无 goal 的轻量问答/小修中拦路）。
- 工作区卫生、工作记录 schema、插件 Agent 格式、文档扫描通过（以提交前最终运行为准）。
- **未实测**：重启/新会话后，普通问答是否确实只派 1 个只读 worker 并由 Lead 审查转达（Lead 不亲自查/答）；小修是否 1–2 个 worker、不建 Goal、Lead 不直接改；中高风险团队任务是否按需配独立验证；长期目标是否仍能自动续行。旧 `a8-swarm` 会话（含 `session-ea91facd...`）保留旧 persona，不会自动改行为；必须新会话验证。

## 4. 对常青文档的影响

- 更新 `docs/evergreen/agent-mind-governance.md` DSH 蜂群段：明确 Lead 永不做调研/实现/文档/验证，只编排/审查/等待；普通问答与只读调查派 1 个只读 worker，小修 1–2 个 worker，团队通道/长期 Goal 的条件保持；调度巡检仅长期 goal。
- 更新 `docs/verify.md` D5：新增 Lead 管理边界判据、轻量派单判据（普通问答 1 个只读 worker、Lead 不亲自查/答；小修 1–2 worker、Lead 不直接改；不建 Goal/Team 板）、团队/长期 Goal 判据；更新 14 项运行时单测覆盖边界和未实测声明。
- 更新 `docs/glossary.md` 的调度巡检与 Deep Research 条目、`plugins/a8-agent-mind/dsh/docs/DETAIL.md` 与 `plugins/a8-agent-mind/readme.md`；旧 `20261217` 独立验证 ADR 与 `20261216` ADR 的后续横幅回链本 ADR；不修改 Antigravity 清单与共享技能真源。
