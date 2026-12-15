# ADR：蜂群改为独立 Agent 预设并退役 swarm_run

- **日期**：2026-12-15
- **状态**：已落地（当时有效）
- **域**：插件与治理
- **取代**：20261215-SPEC-插件与治理-DSH蜂群调度共享任务板与看门狗.md

---

## 1. 问题与目标

- **约束与现象**：上一版把 `swarm_run` 工具和 `A8 Swarm` 提示段直接注入所有标准会话。标准模式的默认人格是“完成任务”，蜂群提示却要求“作为协调者调度”，两套身份在同一个上下文中互相拉扯；同时 DSH 已经自带 Team 任务板、`blocked_by` 依赖、`subagent` 和 `send_message`，再造一套 `swarm_run` 调度器属于重复建设。
- **目标**：改为独立的 Agent preset“蜂群模式”，把角色定位、工作职责和团队保护写进这个 Agent 的 persona；所有产出型工作都以团队方式组织，简单和复杂只改变启动的 worker 数量；主 Agent 仍是执行负责人，不靠切换身份来完成交付。
- **非目标**：不实现自定义 DAG 调度器，不替代 DSH 原生 Team 任务板，不改变 Antigravity 的运行清单和共享技能真源。

## 2. 核心设计与结论

- **独立预设**：新增 DSH-only 的 `a8-swarm` preset（显示名“蜂群模式”），复制 Standard 的工具清单并替换 persona：角色定位为软件团队负责人，职责是拆解、建共享任务、派单、处理阻塞、集成验证和最终交付，团队规模按任务复杂度从直接回答到多个 worker。删除 `workflow-ptc` / `tool-workflow` 这一替代性并发入口，使 Team 任务板成为并行协作主路径；`tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 设为 `1`，禁止 worker 再嵌套团队；`tool-subagent-control` 开启 `interrupt`，让 Lead 可以停止跑偏成员。
- **Team 模式自动开启**：不把 DSH 的 Team 模式全局默认打开。新增 `a8-swarm-runtime` Host 行，通过 `agentPresets.presetForSession` 识别 `a8-swarm` 根会话，在 `agent/created` 不按 `source` 过滤地用幂等收敛函数开启 Team 模式，`agent-preset/selected` 切回其他 preset 时关闭 Team 模式并收敛异步竞态；projection 未就绪时回退读 `session.header.agentPreset`。启动路径开启失败向初始化抛出，后台路径失败记 error 日志；其他 preset 的既有 Team 状态不受影响。
- **看门狗改为常驻服务**：保留确定性看门狗，但不再绑定在 `swarm_run` 工具调用里。`a8-swarm-runtime` 只为 `a8-swarm` 根会话捕获 subagent，监听会话事件、流式输出、状态和收件箱活动刷新心跳；`stallMs`（默认 10 分钟）内无活动或超过 `maxWorkerMs`（默认 30 分钟）调用 `ctx.subagents.interrupt`。中断失败按 tick 指数退避重试 3 次，失败终态记录 `interrupt_failed` 并写 error 日志；成功后才锁定中断原因。看门狗不改任务板，异常处置仍由 Lead 通过白板、`list_agents`、`send_message` 和 `interrupt_agent` 完成。
- **删除旧接口**：删除 `swarm_run` 工具、全局 `A8 Swarm` 提示段、旧 `swarm.js`/测试与 `@a8/dsh-agent-mind/swarm` 导出；新增 `@a8/dsh-agent-mind/swarm-runtime` 导出。Antigravity 的 `plugin.json`、`hooks.json`、`config.json`、`skills/` 均未改动。
- **默认入口**：将 profile 的 `agent-preset-registry.selectedDefault` 指向 `a8-swarm`，让新会话默认进入“蜂群模式”；Standard 保留作为回退入口。
- **否决备选与代价**：继续保留全局工具/提示会继续和 Standard 身份冲突；只做 preset 不自动开启 Team 模式会导致 `team_task_*` 工具被隐藏；保留 `swarm_run` 会形成与 Team 模式重复的第二套调度；全局默认开启 Team 模式会改变所有 preset。DSH 的 preset 没有真正继承机制，本方案复制 Standard 的工具清单，升级 DSH 后需要同步核对；这是当前方案的明确维护成本。
- **重评条件**：DSH 后提供 preset 继承或复用机制、Standard 工具清单发生结构性变化，或需要跨机协作/自动依赖调度时，重新评估该 preset 的构成。

## 3. 当时验证范围

- **已验证**：
  - `node --check plugins/a8-agent-mind/dsh/swarm-runtime.js` 通过；`node --test plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs` 12 项全绿，覆盖配置校验、仅对 `a8-swarm` 根会话启用 Team 模式、空白会话切换 preset 的开启/关闭与异步竞态、启动开启失败传播、header 回退、看门狗捕获并中断停滞 subagent、心跳窗口、总时限与中断失败重试/终态。
  - `cordis.patch.yml` 通过 YAML 解析，`preset-a8-swarm` 含 26 个插件行；`tool-subagent` 与 `tool-subagent-fork` 的 `maxDepth` 均为 1，`tool-subagent-control.config.interrupt` 为 true，且不再包含 workflow 行。
  - 热重载后 `plugin_manager` 显示 `include:preset-a8-swarm` 与 `include:a8-swarm-runtime` 均为 active；`Tool.listTools` 已不再出现 `swarm_run`，当前 Standard 会话不再注入 `A8 Swarm` 提示段；profile 的 `agent-preset-registry.selectedDefault` 已指向 `a8-swarm`。
  - 首次新会话实测暴露 `skill-filesystem` 的 `customSkillDirs[0]` 嵌套数组错误：`!!js` 表达式返回了 `[dir]`，与 YAML 列表叠加后报 `expected string but got ...`。已改为返回 `dir` 字符串，独立求值确认返回类型为 `string` 且指向 DSH 安装内的 `dsh-doc` 技能目录，并重新加载 bundle；后续会话已成功以 `a8-swarm` 启动，配置校验通过。首轮 Team 工具与 persona 的端到端验证另见 BUG 复盘。
  - 仓库机械门禁、文档扫描与工作记录格式检查通过；旧 `swarm.js`/旧测试与 `a8-swarm` 导出已删除。
- **未覆盖 / 依赖边界**：当前会话已经在 old Standard 会话中运行且有历史轮次，不能通过 `agentPresets.select` 切换；新 preset 的 persona、Team 工具可见性和看门狗接管需要在**新会话**中确认。真实 10 分钟无心跳中断仅由单测覆盖，未在真实 subagent 链路触发；profile 默认 preset 是否已在当前运行进程重载，需要新会话验证。

## 4. 对常青文档的影响

- 更新 `docs/evergreen/agent-mind-governance.md` 的 DSH 蜂群段：改为说明 `a8-swarm` preset、`a8-swarm-runtime`、自动 Team 模式与看门狗，并挂新 ADR 回链。
- 更新 `docs/verify.md` D5：D5 改为验证 preset 行、runtime 行、新会话 Team 工具和 watchdog 单测；移除 `swarm_run` 工具验收。
- 更新 `AGENTS.md`、`plugins/a8-agent-mind/readme.md`、`plugins/a8-agent-mind/dsh/docs/DETAIL.md` 与 `docs/glossary.md` 的蜂群描述；旧 SPEC 标记为被本 ADR 取代。
