# A8 Agent Mind（DeepSeek Harness 侧）

这是 `a8-agent-mind` 的 DSH 适配层，和 Antigravity 侧的 `plugin.json` / `hooks.json` / `config.json` 并存：**技能、脚本、决策规范、Wiki 只有一份真源**，两个宿主共用。

## 装了什么

一个 bundle，四条入口（两条宿主能力 + 一条 runtime + 一条 Agent preset 声明）：

| 行 id | 作用 |
|---|---|
| `a8-skill-root` | 用 `dsh-skill-filesystem` 把 `<插件根>/skills` 下的 11 个技能挂进宿主层，所有会话、所有仓库共用一份编目 |
| `a8-mind` | 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册固定顺序的系统提示段 `a8-mind-rules` |
| `a8-swarm-runtime` | Host 侧运行时：识别 `a8-swarm` 根会话后自动开启 Team 模式，并常驻监测其 subagent 的停滞/超时 |
| `preset-a8-swarm` | 注册 Agent preset“蜂群模式”（id `a8-swarm`）：Standard 工具集 + 蜂群 Lead persona + 团队保护配置 |

技能正文按需加载，模型在会话开始时只看到名字与描述；`/a8-commit`、`/a8-brain`、`/a8-trace` 这类写法会由 DSH 的技能手势直接注入正文。

## 十一个技能

| 技能 | 用途 |
|---|---|
| `a8-workflow` | 研发主线总控与 5 份场景指南路由 |
| `a8-ui-design` | 企业级秩序与极简美学的界面规范 |
| `a8-prompt` | 事前提示词深化与重写 |
| `a8-brain` | 个人 LLM Wiki 知识大脑、定名与体检 |
| `a8-statechart` | 状态机 BFS 穷举与 Mermaid 状态图 |
| `a8-judge` | 语义架构红线裁决（嵌入 commit 第 3 步） |
| `a8-dsh-review` | 有界深度终审与归档 |
| `a8-ui-verify` | 跨仓库界面自动化验收 |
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

“蜂群模式”是独立 Agent preset，不是 `swarm_run` 工具：主 Agent 在该 preset 里以软件团队 Lead 身份工作，使用 DSH 原生 `team_task_*`、`subagent`、`send_message` 协作。Lead persona 写明角色定位、团队规模、任务板工作流和团队保护要求；Lead 不默认领取实现类任务，除不触碰仓库的纯事实问答外必须先启动 worker，只有 worker 全部受阻或失败时才可接管。

团队保护配置：

- `tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 为 `1`，worker 不能再嵌套团队；
- `tool-subagent-control` 开启 `interrupt`，Lead 可以停止跑偏成员；
- 预设不包含 `workflow-ptc` 和 `tool-workflow`，避免绕过 Team 任务板的第二条并发编排路径。

`a8-swarm-runtime` 在 `agent/created` 不按 `source` 过滤（DSH `SessionStartSource` 为 startup/resume/clear/compact；seeded 是会话状态、fork 是根会话，并非 source 枚举值），对 `a8-swarm` 根会话自动启用 Team 模式；投影未就绪时回退读 `session.header.agentPreset`，目标是首轮就有 `team_task_*`，实际首轮工具装配需新会话实测。切离 preset 时关闭 Team 模式并处理异步竞态；启动开启失败上抛，后台失败记 error 日志；其他 Standard 会话的既有 Team 状态不受影响。看门狗常驻监听该根子树内 subagent 的会话事件、流式输出、状态和收件箱活动；`stallMs`（默认 10 分钟）无活动或超过 `maxWorkerMs`（默认 30 分钟）时调用 `ctx.subagents.interrupt`，中断失败按 tick 指数退避重试 3 次，失败终态记录 `interrupt_failed` 并写 error 日志；看门狗不修改任务板，异常处置仍由 Lead 完成。

profile 的 `agent-preset-registry.selectedDefault` 设置为 `a8-swarm`，新会话默认进入蜂群模式；Standard 保留作回退。运行时可调字段是 `presetId`、`stallMs`、`maxWorkerMs`、`tickMs`。

复杂任务的目标模式：预设包含 `tool-goal`，Host base 挂载 `goal` 与 `goal-round-driver`。Lead 在初步建板后，若判断任务需要 ≥2 个 worker/独立工作流或跨多个自动轮次/阶段，应在启动 worker 前调用 `create_goal`（先 `get_goal`，一个会话只保留一个当前 goal）；简单问答、小单文件修改和一轮可完成的任务不创建 goal。每个自动 Goal Round 由 Lead 用 `get_goal` 和 `team_task_list` 对照 objective、验收标准与真实证据，达标才 `complete`，同一阻塞达到工具连续轮数阈值才 `blocked`。这是 persona 的语义判断，不是 runtime 硬门禁；goal 只负责完成目标与自动续行，不替代 Team 任务板。

## 怎么验证

1. 安装后在 **新会话** 里看技能编目是否出现这 11 个名字（已存在会话锁定启动时的插件版本）。
2. 输入 `/a8-commit nopush` 之类的指令，确认注入的是技能正文，而不是普通文本。
3. 让模型复述当前生效的第一条交互铁律，确认常驻段已进入提示。
4. `node --test plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs` 全部通过；`preset-a8-swarm` 与 `a8-swarm-runtime` 行均为 active。
5. 新开一个会话（或手动选择“蜂群模式”）：系统提示应以“你是 A8 蜂群模式的团队负责人（Lead）”开头，Team 模式自动开启，`team_task_*` 可见，`subagent`/`subagent_fork` 的 `maxDepth` 为 1，`interrupt_agent` 可见。

## 边界与已知限制

- **默认不挂回合级 Stop Hook**：Antigravity 侧的 `hooks.json` 不生效，机械 Lint 由 `/a8-commit` 第 2 步与仓库门禁执行；需要回合级拦截时另做 `agent/turn-stopping` 实现。
- **子代理未移植**：`agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，DSH 侧要用 agent preset 重新声明。
- **看板未移植**：`sidecars/panel` 是 Antigravity sidecar 协议；DSH 的插件页面是 React slot，不能直接 iframe 复用。
- **蜂群边界**：看门狗是宿主里的确定性计时器，不是额外 LLM Agent；它中断的是不再产生宿主动作的 worker，不能判断最终交付是否偷懒。任务依赖和成员消息由 Team 模式承担，插件不另造 DAG；文件写入仍需由 Lead 用 `write_scopes` 协调。真实长时停滞中断与多 worker 重叠写入尚未覆盖。
- **卡片差异**：技能里提到的 `<agent-embed>` 只在 Antigravity 生效，DSH 侧按普通 Markdown 或交付物呈现。
- **路径约定**：技能根由 patch 表达式从包目录向上探测 `skills/a8-commit/SKILL.md`；目录被拆散移动时该行会显式报错而不是静默给空编目。
