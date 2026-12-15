# BUG：蜂群模式首轮未启用 Team 工具且 Lead 留在主线执行实现

- **日期**：2026-12-15
- **状态**：进行中
- **域**：插件与治理
- **取代**：无

---

## 1. 问题与目标

- 用户提供的实际会话是 `session-4a01cab7-a50b-4cc1-bee1-e8876fa1d587`，header 明确记录 `agentPreset: a8-swarm`，首轮系统提示已经包含蜂群 Lead persona。
- 首轮请求工具集只有 34 个工具，含 `subagent` / `subagent_fork` / `interrupt_agent`，但**没有 `team_task_*`**；`team/mode` 事件到首轮结束后（03:59:14Z）才出现。Team 模式首轮并未生效。
- 会话前 5 个用户回合是集成方式、事件传递、持久化 provider、目录合并等分析/讨论问题，Lead 全部直接回答；第 6 回合“合并 dsh-gateway 与 dsh-tools”才使用 Team：4 个共享任务、3 个 subagent（`ontology-merge`、`docs-sync`、`verifier`）。
- 大改造中 Lead 自己领取并完成了核心实现任务 `task-1`（合并网关与工具），只把外围的 ontology 复制、文档同步和验证交给 worker；所以用户体感仍是“主线干活”，不是以调度为主。

## 2. 核心设计与结论

- **主因一（提示词过宽）**：旧 persona 写着“当任务不可并行或只是一次信息问答时，你可以直接处理”以及“不是传话的调度器，也不是把工作全部交给队友的旁观者；你亲自理解需求、处理阻塞、集成修改”。模型在首轮 reasoning 中直接引用该规则：“Should I use team? No — pure information question; direct answer is appropriate per instructions.” 前 5 轮都是有代码调查的讨论，却被这套规则归入“可直接回答/讨论”，于是全部留在主线。
- **主因二（Lead 任务划分）**：第 6 回合模型在 reasoning 中把方案定为“Task 1 (lead)... I can do it”，随后 `team_task_update claim task-1`。这不是 DSH 能力缺失，而是模型按 persona 中的“Lead 亲自处理/不是旁观者”选择了核心实现自己干；worker 只拿到外围任务。Team 工具当时已经可用，说明能力在、工具也在，缺的是“Lead 不得默认领取实现任务”的明确约束。
- **技术原因（首轮自动开启未生效，具体创建路径待复现）**：首轮请求确实没有 `team_task_*`，Team 模式到首轮后才出现。runtime 首版只在 `agent/created` 的 `source === 'startup'` 时调用 `ensureTeam`，会漏掉 resume/clear/compact 等来源；但 DSH 的 `SessionStartSource` 是 `startup | resume | clear | compact`，seeded creates 本身是 startup，fork 也不是 source 枚举值；该会话虽为 `isSeeded: true`（日志含 `session/end-seed`），不能把首轮缺失直接归因于 source 门控。确定的是自动开启链路没有在该会话首轮生效；旧会话沿用了启动时的历史/revision，具体是哪条创建路径或当时插件版本未覆盖，尚不能从日志证实。
- **不是 DSH 本身不会**：第 6 回合在 Team 模式已开启后，模型确实创建了共享任务并启动了 3 个 subagent；缺陷是“首轮没自动把 Team 打开”和“Lead 被允许把核心实现留在主线”，不是 Team 模式不可用或模型没有并行能力。

## 3. 当时验证范围

- **runtime 修复**：`a8-swarm-runtime` 在 `agent/created` 不再按 `source` 过滤，对 `a8-swarm` 根会话走幂等收敛的 `requestTeam`；`agentPreset` 投影未就绪时回退读 `session.header.agentPreset`；切离 preset 时关闭 Team 模式，处理异步 `setEnabled` 竞态；启动路径的开启失败会向初始化重抛，后台路径失败记 error 日志；看门狗中断失败按 tick 指数退避重试 3 次，失败终态置 `failed` 并记录 error。对应单测已覆盖 startup/resume 根、切换竞态、关闭 Team、失败传播和中断重试；`swarm-runtime.test.mjs` 12 项全绿。注意这不等于已实测所有 DSH 创建路径，新会话端到端仍待复测。
- **persona 修复**：去掉“纯信息问答可直接回答”的宽泛豁免，只保留“不读仓库、不改文件、不需要多步验证的纯事实问答”；明确 Lead 主责是拆解、派单、审阅、集成、验证，**不得默认领取实现类任务**；只有 worker 全部受阻或失败后才可接管并记录原因；Team 板没有运行中 worker 时必须启动 worker，而不是在主线上自己继续实现。
- **后续复测确认（同日 14:42）**：用户继续使用旧会话 `session-4a01...`，其第一条 `system/message`（seq 8）仍是旧 persona，包含“纯信息问答：由你直接回答 / 不是传话的调度器 / 你亲自……集成修改”；后续系统消息没有新的 persona。该会话已提交多轮，DSH 按设计保留其启动时的 preset revision，不会把新 preset/persona 热替换进旧会话。检查 recent sessions 也未发现修复后新建的 `a8-swarm` 会话；因此旧会话的行为不是新提示词的结果。
- **待验证边界**：当前会话是已发生的旧会话，无法回放改变；必须新建一个 `a8-swarm` 会话，验证**首轮**系统提示和工具集就带 Team 模式（`team_task_*`），并要求 Lead 对代码调查/实现任务先建板和启动 worker。修复后的在线新会话尚未由用户复测。

## 4. 对常青文档的影响

- 更新 `docs/evergreen/agent-mind-governance.md` 的 DSH 蜂群段：补上 Lead 不得默认领取实现任务、runtime 在 `agent/created` 不按 source 过滤并处理 preset 切离/失败路径、以及首轮必须有 `team_task_*` 的验收判据。
- 更新 `docs/verify.md` D5：明确首轮请求工具集必须包含 `team_task_*`，不得只看第二轮以后；并记录一次真实会话的失败证据与本修复。
- 更新 `plugins/a8-agent-mind/dsh/docs/DETAIL.md` 的蜂群角色与运行时描述；不修改 Antigravity 清单。
