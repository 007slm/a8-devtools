# A8 Agent Mind（DeepSeek Harness 侧）

这是 `a8-agent-mind` 的 DSH 适配层，和 Antigravity 侧的 `plugin.json` / `hooks.json` / `config.json` 并存：**技能、脚本、决策规范、Wiki 只有一份真源**，两个宿主共用。

## 装了什么

一个 bundle，四条入口（两条宿主能力 + 一条 runtime + 一条 Agent preset 声明）：

| 行 id | 作用 |
|---|---|
| `a8-skill-root` | 用 `dsh-skill-filesystem` 把 `<插件根>/skills` 下的 12 个技能挂进宿主层，所有会话、所有仓库共用一份编目 |
| `a8-mind` | 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册固定顺序的系统提示段 `a8-mind-rules` |
| `a8-swarm-runtime` | Host 侧运行时：识别 `a8-swarm` 根会话后自动开启 Team 模式，常驻运行 `SwarmWatchdog` 监测其 subagent 的停滞/超时，并由 `SwarmScheduler` 在目标模式持续欠饱和时只提醒 Lead |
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

“蜂群模式”是独立 Agent preset，不是 `swarm_run` 工具：主 Agent 在该 preset 里以软件团队 Lead 身份工作，使用 DSH 原生 `team_task_*`、`subagent`、`send_message` 协作。Lead persona 写明角色定位、团队规模、任务板工作流和团队保护要求；Lead 不默认领取实现类任务，除不触碰仓库的纯事实问答外必须先启动 worker，只有 worker 全部受阻或失败时才可接管。任何改代码、行为、配置语义或准备提交的改动至少 2 个 worker：实现者 + 独立验证者（不能同一人）；实现任务与独立验证任务成对创建（验证可先准备测试计划/隔离环境，再用 `blocked_by` 等实现产物），涉及契约/权限再加文档同步/只读风险审查。验证者只写测试、报告或隔离环境，不写实现源码；Lead 复核独立验证证据、最终验收并提交，不得独自包办首轮单测、复跑和文档核对。

团队保护配置：

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队；
- `tool-subagent-control` 开启 `interrupt`，Lead 可以停止跑偏成员；
- 预设不包含 `workflow-ptc` 和 `tool-workflow`，避免绕过 Team 任务板的第二条并发编排路径。

`a8-swarm-runtime` 在 `agent/created` 不按 `source` 过滤（DSH `SessionStartSource` 为 startup/resume/clear/compact；seeded 是会话状态、fork 是根会话，并非 source 枚举值），对 `a8-swarm` 根会话自动启用 Team 模式；投影未就绪时回退读 `session.header.agentPreset`，目标是首轮就有 `team_task_*`，实际首轮工具装配需新会话实测。切离 preset 时关闭 Team 模式并处理异步竞态；启动开启失败上抛，后台失败记 error 日志；其他 Standard 会话的既有 Team 状态不受影响。看门狗常驻监听该根子树内 subagent 的会话事件、流式输出、状态和收件箱活动；`stallMs`（默认 10 分钟）无活动或超过 `maxWorkerMs`（默认 30 分钟）时调用 `ctx.subagents.interrupt`，中断失败按 tick 指数退避重试 3 次，失败终态记录 `interrupt_failed` 并写 error 日志；看门狗不修改任务板，异常处置仍由 Lead 完成。

profile 的 `agent-preset-registry.selectedDefault` 设置为 `a8-swarm`，新会话默认进入蜂群模式；Standard 保留作回退。运行时可调字段是 `presetId`、`stallMs`、`maxWorkerMs`、`tickMs`、`minActiveWorkers`、`underuseMs`、`nudgeCooldownMs`。

复杂任务的目标模式：预设包含 `tool-goal`，Host base 挂载 `goal` 与 `goal-round-driver`。Lead 在初步建板后，若判断任务需要 ≥2 个 worker/独立工作流或跨多个自动轮次/阶段，应在启动 worker 前调用 `create_goal`（先 `get_goal`，一个会话只保留一个当前 goal）；简单问答、小单文件修改和一轮可完成的任务不创建 goal。每个自动 Goal Round 由 Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准与真实证据，达标才 `complete`，同一阻塞达到工具连续轮数阈值才 `blocked`。这是 persona 的语义判断，不是 runtime 硬门禁；goal 只负责完成目标与自动续行，不替代 Team 任务板。

持续并行与调度巡检：Lead persona 要求 worker 完成/失败/空闲后立即补位、复用 inactive 专家、只把真实写冲突或依赖串行、确认 P1 立即建修复和独立验证任务；不以覆盖率或 active worker 数代替用户目标。任何改代码、行为、配置语义或准备提交的改动至少 2 个 worker：实现者 + 独立验证者；实现任务与独立验证任务成对创建，验证者只写测试/报告/隔离环境；Lead 复核独立验证证据、最终验收并提交，不独自包办首轮单测、复跑和文档核对；看门狗/纯监督成员不计入 4–6 个交付并行度。`a8-swarm-runtime` 的 `SwarmScheduler` 对 `active` 且 `armed` 的 goal、`running` 的蜂群根会话，每 `tickMs` 观察一次 `subagents.capacityOf(root).running`；若低于 `minActiveWorkers`（默认 4，且不超过 `limit`）持续 `underuseMs`（默认 120000 毫秒），在 Lead 下一步注入一条 `source.kind='a8-swarm-scheduler'` 的非人类提醒，内容包括当前运行数/容量、任务板计数和本轮欠饱和提醒序号；同一根在 `nudgeCooldownMs`（默认 600000 毫秒）内只提醒一次。连续多次提醒会升级措辞：不得只用“剩下的是串行工作”跳过，必须给出具体任务 ID、`blocked_by`/独占写资源或剩余独立工作证据；欠饱和恢复（running 达标）或目标不再 active/armed 时清零序号。巡检不自动创建任务、不启动/停止 worker，也不改变 Team 模式；如果 Lead 给出真实串行证据，可暂不补位。该提醒用于暴露欠饱和和打破“串行”偷懒，不是并行度的硬保证。

## 怎么验证

1. 安装后在 **新会话** 里看模型可见技能目录：应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 这 3 个 `a8-*`（模型只看到名称与描述，正文按需加载；已存在会话锁定启动时的插件版本，不热替换）。
2. 其余 9 个手动技能不进入日常模型调用清单：由用户逐个显式输入对应 `/a8-*` 斜杠命令（如 `/a8-prompt`、`/a8-trace`、`/a8-commit nopush`），确认注入的是技能正文，而不是普通文本；`a8-herdr` 在 DSH 宿主内严禁自调，不触发。
3. 让模型复述当前生效的第一条交互铁律，确认常驻段已进入提示。
4. `node --test plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs` 全部通过；`preset-a8-swarm` 与 `a8-swarm-runtime` 行均为 active。
5. 新开一个会话（或手动选择“蜂群模式”）：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头，Team 模式自动开启，`team_task_*` 可见，`subagent`/`subagent_fork` 的 `maxDepth` 为 1，`interrupt_agent` 可见。

以上是安装后的验收清单。运行时单测只覆盖接线逻辑；真实首轮工具装配、9 个手动技能的斜杠正文注入、长时停滞中断、Goal Round 续行与调度巡检的实际响应仍需在真实新会话逐项确认，尚未完成端到端验收。

## 边界与已知限制

- **默认不挂回合级 Stop Hook**：Antigravity 侧的 `hooks.json` 不生效，机械 Lint 由 `/a8-commit` 第 2 步与仓库门禁执行；需要回合级拦截时另做 `agent/turn-stopping` 实现。
- **子代理未移植**：`agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，DSH 侧要用 agent preset 重新声明。
- **看板未移植**：`sidecars/panel` 是 Antigravity sidecar 协议；DSH 的插件页面是 React slot，不能直接 iframe 复用。
- **蜂群边界**：看门狗是宿主里的确定性计时器，不是额外 LLM Agent；它中断的是不再产生宿主动作的 worker，不能判断最终交付是否偷懒。任务依赖和成员消息由 Team 模式承担，插件不另造 DAG；文件写入仍需由 Lead 用 `write_scopes` 协调。真实长时停滞中断与多 worker 重叠写入尚未覆盖。
- **卡片差异**：技能里提到的 `<agent-embed>` 只在 Antigravity 生效，DSH 侧按普通 Markdown 或交付物呈现。
- **路径约定**：技能根由 patch 表达式从包目录向上探测 `skills/a8-commit/SKILL.md`；目录被拆散移动时该行会显式报错而不是静默给空编目。
