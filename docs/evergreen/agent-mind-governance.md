# A8 Agent Mind 插件与双层文档治理架构

> 全局心智治理插件（`/a8-prompt`、`a8-workflow`、`/a8-brain`、`/a8-herdr`、`/a8-commit`、轻量确定性 `Stop` Lint Hook、Decisions API + `arch-judge`、每晚 20:00 `scan_docs_sync.mjs` / `docs-sync`、`docs/verify.md` 与仓库门禁）的架构真相；导览见 [AI-研发工作流可视化指南.html](AI-研发工作流可视化指南.html)，术语见 [项目术语表](../glossary.md)，溯源见 [Decisions API 裁判设计](../records/20261110-SPEC-插件与治理-基于GoogleDecisionsAPI的语义红线裁判与规则沉淀设计.md)、[双层文档闭环 ADR](../records/20261120-ADR-插件与治理-双层文档体系与隔离Curator闭环架构.md)、[吸收 pstack 工作流与验证地图 ADR](../records/20261122-ADR-插件与治理-吸收pstack工作流体系与独立验证地图契约设计.md)、[卸载 Stop Hook 并收归 `/a8-commit` 门禁 ADR](../records/20261122-ADR-插件与治理-卸载StopHook并将红线审查与文档核验收归a8-commit提交门禁.md)、[提示词与 Lint 双线解耦及轻量确定性 Stop Hook ADR](../records/20261125-ADR-插件与治理-提示词与Lint双线解耦及轻量确定性StopHook设计.md)、[`/a8-herdr` 外部执行器 GUI 编排调度 ADR](../records/20261211-ADR-插件与治理-a8-herdr外部执行器GUI编排调度技能设计.md) 及 [`plugins/a8-agent-mind/design.md`](../../plugins/a8-agent-mind/design.md)。

---

## 1. 核心红线与有意权衡（裁判防误报必读）

- **治理三线分离总原则（Rule / Lint / Decision 严格分层）**：
  1. **Rule（`mind-rules.md` / `.agents/rules/`）写提示词**：只写给模型看的规范要求与行为标准，**严禁**把具体 Lint 脚本路径或检查实现细节写进常驻提示词（避免模型干活前翻阅 Lint 源码“背考点”）；
  2. **Lint（`<repo>/scripts/lints/`）在会话 `Stop` 后做机械检查**：由插件极轻本地确定性 `Stop` Hook（`hooks.json` → `hooks/stop_lint.py`，0 Token、不调 LLM、纯问答/无改动秒放行、`continuationActive` 防死循环）在每轮修改停步后自动执行，违规直接回传报错与改法，`/a8-commit` Step 2 兜底复核；
  3. **Decision（`*.decision.json` + `arch-judge`）在 `commit` 之前做判定**：平时严禁 AI 自动调用 `a8-judge` / `arch-judge`，仅在默认 `/a8-commit`（非 `fast`）Step 3 或用户显式 `/a8-judge` 时做跨文件架构语义裁决；`fast` 仅跳过 Step 3 语义审查，敏文件拦截与仓内门禁仍强检且严禁 AI 擅自启用。
- **仅审后端架构面 + 紧凑红线摘要注入**：`judge_router.py`（`_is_relevant_source_file` / `_fold_deleted_file_block` / `load_documented_decisions_context`）跳过前端 UI（`.tsx`/`.jsx`/`.vue`/`.css`/`web/src/*.ts`）、`.html` 可视化页与纯 `.md` 文档，整文件删除折叠为 1 行墓碑；送审 Decisions API 时仅注入命中常青文档的「红线/权衡/边界/非目标」摘要（`max_chars=2400`、`per_doc_chars=700`、候选 `limit=5` 最多取 3 篇，排除 `verify.md`/`glossary.md`），通读全文与调用链交由第 3 段 `arch-judge`。
- **非 Git 目录与驱动器根显式警示**：无 `.git` 或驱动器根（如 `C:\`）由 DevTools / Sidecar UI 的 `has_git` 显式警示并跳过 Diff 审核与 `/a8-commit`，不做启发式扫盘。
- **Agent 与 Rule frontmatter 强制契约**：`plugins/*/agents/*.md` 必须显式声明 `subagent: true`、`mainAgent: false` 与单行 `tools: [...]`（防止被静默降级为只读 9 工具集）；`plugins/*/rules/*.md` 与 `.agents/rules/*.md` 中非 `AGENTS.md`/`GEMINI.md` 的规则文件必须显式声明合法 YAML frontmatter `trigger:`（如 `trigger: always_on`），否则 Antigravity 会静默跳过注入（见 [全局 Mind 规则失效复盘](../records/20261124-BUG-插件与治理-全局Mind规则丢失always_on失效与工作记录门禁补强.md)）。
- **3 大高耗 Token 动作禁自动触发**：浏览器 UI 自动化（`/a8-ui-verify`）、多方案交叉对比/独立对抗子代理、重型端到端反复跑测与多轮 A/B 压测循环，仅用户显式点名时启用；日常以轻量编译与局部单测为主（静态 Lint 由 `Stop` Hook 自动兜底）。
- **可逆先干、实证优先与连败 2 次熔断**：路线对齐且可逆时直接完成并附 `[实测]` / `[推断]` / `[待确认]` 汇报；排障归因与边界行为先立假设跑最小实验拿一手实测（`prove empirically`），同一前提连续 2 次修同一门禁失败必须停笔写前提并做实验证伪，严禁第 3 次盲补（`mind-rules.md` 第四节）。

---

## 2. 5 级防线阶梯与对称双域存储

防线沉淀遵循 **架构消除 > 编译器类型约束 > 带改法提示的静态 Lint（`scripts/lints/*.mjs|*.py`） > 语义 Decision（`*.decision.json`）/ 行为单测 > 自然语言 Rule（`mind-rules.md` / `.agents/rules/redline.md`）**；插件包 `plugin.json` 当前版本为 `1.6.0`：

| 层级（三线职责） | 全局通用存放位置 | 单仓专属存放位置 | 触发时机与执行方式 |
| :--- | :--- | :--- | :--- |
| **Rule（提示词规范）** | `plugins/a8-agent-mind/rules/mind-rules.md`（`< 20 KB`）、`TOKENS.md`（`< 1 KB`） | `<repo>/.agents/rules/redline.md` | 随会话注入模型上下文（仅写规范要求，禁泄 Lint 脚本路径，均 `<= 20,000 B`） |
| **Lint（机械检查）** | `plugins/a8-agent-mind/hooks/stop_lint.py` + `scripts/run_repo_lints.py` | `<repo>/scripts/lints/*.mjs\|*.py` | **会话 `Stop` 后**自动静默执行（0 Token，违规回灌改法）+ `/a8-commit` Step 2 兜底 |
| **Decision（语义判定）** | `plugins/a8-agent-mind/decisions/*.decision.json`（4 个正交维度） | `<repo>/scripts/lints/*.decision.json` | **`commit` 之前**（`/a8-commit` Step 3）经 `decisions_client.py` + 按需 `arch-judge` 判定 |

---

## 3. 4 个核心裁决维度与 `judge_router.py` 文档路由

- **4 个正交核心维度**：`lifecycle_and_evolution`（全生命周期不变量与零擅自向后兼容）、`topology_and_boundaries`（单向分层与隔离）、`concurrency_and_performance`（热路径性能与资源守恒）、`implementation_hygiene`（单一路径、直白命名禁生僻状态词、平实文档与术语表自律、错误第一现场保留）。
- **变更指针与无损分片**：
  - `judge_router.py` 解析根目录 `AGENTS.md` 中的 **4 / 5 / 6+ 列**常青索引表，生成 `activated_categories`、`relevant_docs` 与摘要上下文；
  - `decisions_client.py` 按 `diff --git` 与 `@@` hunk 无损分片（`CHUNK_DIFF_CHARS = 44000`、`BATCH_QUESTION_CHARS = 24000`、`BATCH_MAX_QUESTIONS = 16`、`MAX_CONCURRENT_API_CALLS = 4`），4 个核心维度合入单次请求避免重复发送 Diff 与上下文；脚本参数路由统一见 `plugins/a8-agent-mind/readme.md`。
- **子代理契约**：`arch-judge`、`dsh-reviewer`、`docs-sync` 的 frontmatter 均由 `scripts/lints/check_plugin_agents.py` 强制守卫。

---

## 4. 提交前强制闸门与快慢双轨文档治理（`/a8-commit` + 夜间 20:00 梳理）

- **四类文档与暂缓区（职责纯洁、禁混写）**：
  - `docs/glossary.md` & `docs/verify.md`（`VERIFY`）—— **`docs/` 根目录唯二合法单文件**：`glossary.md` 定义全仓专有概念普通话含义（未入表概念二选一入表或正文直白解释）；`verify.md` 只写验证路由、真实表面执行卡、本地盲区与基准防伪（禁长篇架构说教）；
  - `docs/evergreen/<domain>.md`（常青文档，高频按需主读）：只收跨文件边界、状态机/不变量、共享契约、生死阈值与 Fail-Closed/有意权衡，硬红线前置，减法原地覆盖，禁源码复述/流水账/未落地设想；与 `docs/records/`、`docs/deferred/`、`glossary.md`、`verify.md` 同属渐进加载文档，不设 20 KB 体积限制（`<= 20,000 B` 防 24 KB 截断红线仅作用于常驻 Rule，详见 [ADR](../records/20261214-ADR-插件与治理-文档20KB限制仅限常驻Rule.md)）；
  - `docs/records/YYYYMMDD-<TYPE>-<MODULE>-<SUBJECT>.md`（工作记录）：仅触及架构权衡/契约变更/深层根因时按 [`templates/work-record.md`](../../plugins/a8-agent-mind/templates/work-record.md) 写入（`<TYPE>` 仅 `SPEC`/`ADR`/`BUG`，首行 `# <TYPE>：<主题>`，前 15 行 4 项元数据头 + 5 枚举状态 + 4 段固定骨架；`ADR` 必写制约+否决备选+重评条件，`## 3` 区分已测与未覆盖边界）；
  - `docs/deferred/*.md`（暂缓区）：隔离存放未落地或暂停设想。
- **渐进式回链与双向标废**：常青文档在头部或对应条文旁挂带触发条件的 `../records/YYYYMMDD-....md` 相对链接；旧记录被推翻或部分取代时禁删改历史正文，仅更新 `- **状态**：`（`已废弃（被 ... 取代）` / `部分失效（被 ... 更新）`）并在 `取代` 与 `---` 间插入 `> **[已失效 / 已被取代（YYYY-MM-DD）]**` 或 `> **[部分失效（YYYY-MM-DD）]**` 横幅；**状态为 `进行中` 的工作记录严禁自动化改写或加横幅**。

```text
【日间多轮开发】极轻本地确定性 Stop Hook（hooks/stop_lint.py，0 Token、不调 LLM）
编码 / 排障 / 验绿 / 顺手轻更 docs/ -> 回合结束自动跑 scripts/lints/（纯问答/无改动/全绿静默放行；违规回传报错与改法，continuationActive 防死循环）

【落库关口】/a8-commit [fast] [nopush|onlycommit]
  ├─► Step 1 盘点与硬拦截：git status -uall 拦敏感文件 (*.key/.env/secret/logs) 与无关在途改动
  ├─► Step 2 确定性门禁：目标仓编译、基础单测与 scripts/lints/
  ├─► Step 3 三段红线审查（仅显式 fast 跳过）：judge_router.py -> decisions_client.py -> 按需 arch-judge（VIOLATED 阻断）
  ├─► Step 4 文档收口：更新 docs/evergreen/ 不等于免写 docs/records/；命中架构/契约/状态机/深层根因或 >=5 生产文件时必须当前上下文补写记录并轻更常青（禁起 docs-sync）
  └─► Step 5~6 原子拆分 + 中文两档模板（无 AI 署名）+ commit/push + scan_docs_sync --mark-done

【夜间慢轨】nightly-evergreen-docs-sync (CRON_TZ=Asia/Shanghai 0 20 * * *)
  ├─► templates/nightly-evergreen-docs-sync.sidecar.json 授权文档写权 + 只读 git + 门禁命令
  ├─► node scan_docs_sync.mjs 动态扫 repos.md（跳过 test-bed 与无新增提交/未提交变更/体检全绿仓，水位落 plugin_data/nightly_docs_sync_state.json）
  └─► 仅对 needs_review=true 仓按 docs-sync 规范核验源码（含 .qnt 模型漂移）-> 更新常青/地图/术语表/AGENTS、修断链、标废旧记录（禁改源码与进行中记录、禁 git commit）-> 门禁全绿后 --mark-done
```

---

## 5. 12 大技能、DSH 终审、Herdr GUI 调度、经验复盘与本仓机械门禁

- **12 大核心技能（2 自动内功 + 10 手动大招；硬开关分层）**：自动内功 `a8-workflow`（`SKILL.md` + 5 份精简场景指南 `analyze`/`bug-fix`/`perf`/`feature`/`long-task` + `references/pstack-source-map.md`，改编自 `pstack v0.15.48` MIT；写码/排障默认先读，仅 1～2 行文字配置微调或纯问答免开）、`a8-ui-design`（`disable-slash-command: true`，纯自动审美内功）；手动大招中 `/a8-brain` 保留模型可见（支持自然语言入库与头脑风暴 + `/a8-brain`），其余 9 项（`/a8-prompt`、`/a8-statechart`、`/a8-herdr`、`/a8-judge`、`/a8-dsh-review`、`/a8-ui-verify`、`/a8-trace`、`/a8-commit`、`/a8-improve`）统一开启 `disable-model-invocation: true`（物理隐藏于日常 `<skills>`，仅用户手敲斜杠触发）。其中 `/a8-herdr`（主会话 Neon 零子代理编排把关 + `herdr-app` GUI 标签页内 OpenCode/DeepSeek 重执行与核心代码亲审，详见 [ADR](../records/20261211-ADR-插件与治理-a8-herdr外部执行器GUI编排调度技能设计.md)）、`/a8-ui-verify`（脚本落 `scripts/tests/ui-verify/`、产物落 `logs/ui-verify/`）、`/a8-trace`（7 列 TSV 账本落 `logs/trace-*.tsv` + 防公式注入）。
- **共享 Herdr GUI 执行基础库与 DSH 深度终审（`scripts/herdr_runner.mjs` → `/a8-herdr` + `/a8-dsh-review`）**：插件将 `herdr-app` GUI 窗口自动拉起/置顶、Tab 主动激活与 `status` 核验（`tab.unsettle`/`space.select`/`tab.select`/`pane.focus` 最多重试 3 次）、`opencode` 派发（`first_message_not_sent` 快速失败防信任弹窗死等）、`.done`/报告文件 `fs.watch` 即时唤醒（`wait` 默认超时 `herdr.mjs` `300s` / `review.mjs` `360s`）及 `${PLUGIN_DATA}/herdr_runs.jsonl` 轨迹记录统一封装在 `plugins/a8-agent-mind/scripts/herdr_runner.mjs`；`/a8-herdr`（`scripts/herdr.mjs`）与 `/a8-dsh-review`（`dsh-reviewer` + `scripts/review.mjs`，退役旧 `review.ps1`）共用同一基础库。终审在 Herdr GUI 具名可见标签页（`review-<repo>`）中只读展开，需求锚定先行，仅真实 Bug ($F \times S \ge 10$) 或破损需求可阻断，`Round >= 2` 自动复用并激活同一标签页注入战线冻结（硬上限 3 轮、分歧早停交人），报告直接落盘并带标准 YAML Frontmatter 归档至 `reviews/<repoSlug>/`（已 `.gitignore`）。
- **DSH 双宿主适配层（`plugins/a8-agent-mind/dsh/` bundle）**：Antigravity 清单（`plugin.json`/`hooks.json`/`config.json`/`agents/*.md`）原样保留，DSH 侧只加薄 bundle——`a8-skill-root` 以 `includeDefaultRoots: false` 把插件自身 `skills/` 注册为宿主级技能 provider（正文按需加载，`/a8-commit` 等写法由技能手势注入正文；`a8-herdr` 禁止在 DSH 宿主内套娃自调），`a8-mind` 从包真实路径向上定位插件根目录，直接读取与 Antigravity 共用的单一真源 `rules/mind-rules.md` 与 `rules/TOKENS.md` 注册固定顺序的 `a8-mind-rules` 提示段（`maxSectionBytes: 24000`，已退役独立的 `dsh/governance.md` 副本，详见 [ADR](../records/20261214-ADR-插件与治理-DSH统一直读rules真源退役governance副本.md)）。技能根由 patch 表达式从 profile 的 `node_modules` 反查本包真实路径后向上探测，找不到即显式报错而非静默空编目。**边界**：不挂回合级 Stop Hook（机械 Lint 归 `/a8-commit` 第 2 步）、`agents/*.md` 待迁移为 agent preset、看板与 `<agent-embed>` 卡片未移植。
- **DSH 蜂群（`a8-swarm` Agent preset + `a8-swarm-runtime`）**：只在 DSH 侧增加，不改 Antigravity 清单与共享技能真源。`a8-swarm` 是独立 Agent preset（显示名“蜂群模式”），复制 Standard 的工具清单并替换 persona。**Lead 始终是编排、审查和管理层，不亲自调研/实现/文档/验证**；默认状态是调度和等待，以保持随时接收新用户需求、方向调整、追加或改派 worker。**调度目标不是 Deep Research**：Lead 先判断轻量派单还是团队通道；普通问答、代码解释、方案讨论、只读调查由 1 个只读 worker 快速调研并审查答复，不建 Team 板/Goal；单点低风险小修（1–2 文件、验收清晰、无需独立复现）由 1 个 worker 实现自测、Lead 审查（需要时最多加 1 个独立验证者，共 1–2 个），不建 Goal、不强制独立验证、Lead 不直接改；只有多文件/多模块、实质行为/契约/权限变化或多个独立交付物才走 2–4 worker 团队通道，中高风险/需独立复现时才成对创建实现与独立验证任务；文档同步/风险审查按需，不默认全配。Lead 保留最终证据复核、最终验收与提交；普通问答/低风险小修不强制独立验证；看门狗/纯监督成员不计交付并行度。**目标模式**只给长期、多阶段、预计跨多个自动 Goal Round 的任务；普通问答、讨论、单点小修、一次并行即可完成的 Team 任务不建 goal（不要因为有 2 个 worker 或用了 Team 就建）。DSH base 已挂载 `goal`/`goal-round-driver`；目标激活后 Lead 每轮用 `get_goal`+`team_task_list` 对照 objective/验收标准/真实证据，达标才 `complete`，同一阻塞按连续轮数阈值才 `blocked`；这是语义判断不是硬门禁，goal 不替代 Team 任务板。**Team 保护与并行**：`tool-subagent`/`tool-subagent-fork` 的 `maxDepth` 均为 1；`tool-subagent-control` 开启 `interrupt`；预设不包含 `workflow-ptc`/`tool-workflow`。团队通道中 Lead 不领取实现/研究任务，按真实独立交付物持续补位、复用 inactive 专家；只有真实写冲突/独占写资源/明确 blocked_by 才串行；剩余工作自然收窄为一个实现者时结束并行，不硬凑 4–6 个；实现与独立验证、文档、风险审查只在需要的团队任务中按需拆分。`a8-swarm-runtime` 在 `agent/created` 不按 `source` 过滤（覆盖 DSH `SessionStartSource` 的 startup/resume/clear/compact；seeded 是会话状态、fork 是根会话，不是 source 枚举值），对 `a8-swarm` 根会话启用 Team；投影未就绪回退读 `session.header.agentPreset`；切离关闭 Team 并处理异步竞态；启动失败重抛、后台失败记 error。调度巡检 `SwarmScheduler` 与看门狗并列常驻在同一 runtime，共用 `tickMs`（默认 15 秒）与同一份容量计数；对所有 live 且 running 的 `a8-swarm` 根生效，不依赖 Goal 是否存在或处于 active/armed，不扩展到 Standard。并行目标为 `min(minActiveWorkers, capacity.limit)`（默认 4）；running 低于目标持续 `underuseMs`（默认 120 秒）后经 `root.inject` 注入 `source.kind='a8-swarm-scheduler'` 的非人类提醒，带运行数/容量、持续时长、任务板计数与次数；同一轮欠饱和此后每 `nudgeCooldownMs`（默认 180 秒）可重复一次，并按次数分三档：第 1 次要求先判断当前工作是否真的不能拆分、能拆就立刻派工补位，确不可拆写明具体 `blocked_by`/独占写资源/真实串行依赖；第 2 次指出并行度未恢复，禁止把诊断/验证/文档全压给单个 worker 或由 Lead 接管实现；第 3 次起为持续欠饱和，要求下一条回复先给出并行决策再继续。恢复达标或根不再 running/被清理/切离 preset 即清零，恢复后重新累计满 `underuseMs` 并从第 1 次重新计；先注入后记状态，注入失败不消耗次数、不进入冷却。巡检只提醒，不自动创建任务、不启停 worker、不改 Team 模式，也不是硬门禁；轻量派单若在运行中的蜂群根里持续欠饱和也会收到提醒，确不可拆写明具体理由即可。真实多会话端到端（`root.inject` 渲染/唤醒与 Lead 实际响应）尚未验证。看门狗监听根子树 subagent 活动，`stallMs`（默认 10 分钟）无活动或超过 `maxWorkerMs`（默认 30 分钟）时调用 `ctx.subagents.interrupt`；中断失败按 tick 指数退避最多 3 次，失败终态 `interrupt_failed` 写 error；看门狗不改任务板。profile 的 `selectedDefault` 指向 `a8-swarm`，Standard 保留。**边界**：不实现自定义 DAG/文件锁/语义验收，复用 Team 模式；preset 复制 Standard 有升级漂移成本；调度纪律与巡检是提示词/提醒，不是工具层强制。详细契约见 [ADR](../records/20261215-ADR-插件与治理-蜂群改为独立Agent预设并退役swarm_run.md)、[目标模式 ADR](../records/20261215-ADR-插件与治理-蜂群复杂任务自动进入DSH目标模式.md)、[持续补位与调度巡检 ADR](../records/20261216-ADR-插件与治理-蜂群持续补位与调度巡检.md)、[独立验证与调度升级 ADR](../records/20261217-ADR-插件与治理-蜂群独立复验与调度升级.md)、[按需调度平衡 ADR](../records/20261217-ADR-插件与治理-蜂群按需调度避免DeepResearch.md)、[并行巡检去 Goal 门禁与升级提醒 ADR](../records/20261221-ADR-插件与治理-蜂群并行巡检去Goal门禁与升级提醒.md) 与 [首轮未开 Team 的根因复盘](../records/20261215-BUG-插件与治理-蜂群模式首轮未启用Team工具且Lead留在主线.md)。
- **经验精炼（`/a8-improve`）**：主会话零子代理执行五维纠偏提取（含 6 个月保质期；**仅当本会话已总结出候选项时**抽查最近 3～5 个历史会话佐证，无候选直报零新增）、5 级防线阶梯与规则-强制器配对体检，并按需加载 `references/card-and-eval.md` 生成 `improve_card.html` 提案、6 节确认清单与破坏抓虫正反实证门；规则文件纯文本落盘，严禁写入 HTML 注释、日期变更日志或原话摘录（`SKILL.md` 与 `design.md` 通过脚本路径路由解耦以保持精炼）。
- **Harness 可观测、上下文漂移传感与上下文预算**：`decisions_client.py` 原子写入 `harness_metrics.jsonl`（分池保留 200 条 Hook + 1000 条检查器记录，驱动「可观测」14 日趋势与长期零违规清理提醒）；插件经 `mcp_config.json` 预加载零依赖 MCP 服务器 `a8-agent-mind-drift`（`mcp/drift_sensor.mjs`），仅暴露 `report_inconsistency(category: "conflict" | "stale")`（刻意不设 `duplicate` 防轮次浪费），将日常撞见的文档/规则冲突与过时失配静默追加至 `${PLUGIN_DATA}/context_drift.jsonl`，供看板「心智治理 → 上下文漂移」与夜间 `docs-sync` 消费（详见 [上下文漂移被动传感器 SPEC](../records/20261203-SPEC-工作台与插件看板-上下文漂移被动传感器MCP工具与治理看板.md)）；`TOKENS.md`（`< 1 KB`）固化 5 条上下文节流规则。
- **本仓 `scripts/lints/` 机械门禁矩阵（4 项核心门禁）**：
  - `check_swallowed_exceptions.mjs`：拦截空 `catch`、仅打日志吞异常与无意义原样 `throw e`；
  - `check_workspace_hygiene.mjs`：守卫常驻上下文的 Rule 文件（根目录 `AGENTS.md` / `GEMINI.md`、`.agents/rules/*.md` 与 `plugins/*/rules/*.md`）物理体积 `<= 20,000 B`（防 `24,000 B` 截断；渐进加载的 `docs/`、`SKILL.md`、`agents/*.md` 与 `design.md` 不受限），校验 `plugins/*/rules/*.md` 与 `.agents/rules/*.md` 的激活契约（`RULE_ACTIVATION_CONTRACT`，非 `AGENTS.md`/`GEMINI.md` 必含合法 `trigger:` frontmatter），并禁建 `> 12` 行未委托 Node 的 `.ps1`；
  - `check_plugin_agents.py`：守卫 `plugins/*/agents/*.md` 显式 `subagent: true`、`mainAgent: false` 与单行 `tools: [...]`；
  - `check_work_records.mjs`（`WORK_RECORD_SCHEMA`）：依据 `templates/work-record.md` 校验 `docs/` 仅含 `evergreen`/`records`/`deferred` 目录与唯二共享根文档 `glossary.md`/`verify.md`（禁游离文档与 `INDEX.md`，不限体积）、记录命名、标题、元数据头、失效横幅与 4 段骨架顺序。

---

## 6. 非目标与重新评估条件

- **非目标（当前有意不做）**：不安装 `pstack` 原插件或暴露 58+ 碎片技能，不引入硬编码模型名、云 PR 堆叠或公网 Webhook；不在 `docs/evergreen/*.md` 中混写实机验证命令（统一入 `docs/verify.md`，不拆 `docs/verify/`），也不用一行式过时清单表替代 `docs/records/`；不在 `Stop` Hook 中调用任何 LLM / Decisions API 语义裁判，且严禁 AI 擅自启用 `/a8-commit fast`；不把常规局部 Bug 批量写成独立 `*.decision.json`。
- **重新评估条件**：
  1. 当单个常青域或 `docs/verify.md` 明显跨多个独立子系统、按需单次读取噪音过高时，再按子系统横向拆分（保留 `docs/verify.md` 作总路由索引）；
  2. 若未来需要支持非 Git 仓库自动文档守护，再评估轻量人工触发巡检命令。
