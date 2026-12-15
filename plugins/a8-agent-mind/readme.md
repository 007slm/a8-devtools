# A8 Agent Mind (`a8-agent-mind`)

> **面向自主智能体的工程良知与持续演进心智中枢**（12 大核心技能：2 个自动内功 + 10 个手动大招）。融合**精简研发主线工作流 (`a8-workflow`)**、**事前提示词深化重写 (`/a8-prompt`)**、**个人 LLM Wiki 知识大脑 (`/a8-brain`)**、**高危状态机穷举检验与状态图 (`/a8-statechart`)**、**Herdr GUI 编排与 OpenCode/DeepSeek 外部执行 (`/a8-herdr`)**、**开发决策过程 TSV 账本 (`/a8-trace`)**、**Google Gemini Decisions API 架构红线裁决 (`/a8-judge`)**、**DeepSeek Harness 有界深度终审 (`/a8-dsh-review`)**、**标准化 Git 提交强制门禁 (`/a8-commit`)**、**经验沉淀与规则库清理 (`/a8-improve`)**、**独立 UI 验证 (`/a8-ui-verify`)**、**UI 设计规范 (`a8-ui-design`)** 及 **全局文档与双层仓库地图治理规范 (`mind-rules.md`)**。

---

## 解决的核心痛点

1. **提交前强制红线闸门 (`/a8-commit` + `a8-judge`)**：彻底卸载每轮对话结束的 `Stop` Hook，日常编码零打扰；默认 `/a8-commit` 提交代码前**强制**跑完「敏感文件拦截 → 确定性 Lint → `judge_router.py` 路由 + Google Gemini Decisions API 初筛 → 告警/高危面 `arch-judge` 全仓语义终审 → 文档收口」（支持用户显式传 `fast` 仅跳过语义红线审查、`nopush` 仅本地提交，亦可开发途中手动 `/a8-judge`）；
2. **快慢双轨文档、共享术语表与地图治理 (The Blueprint)**：全局 `mind-rules.md` 确立 **共享术语表 (`docs/glossary.md`) + 验证地图 (`docs/verify.md`) + 常青文档 (`docs/evergreen/*.md`) + 按日期工作记录 (`docs/records/YYYYMMDD-*.md`) + 暂缓区 (`docs/deferred/`)** 分域结构；不在术语表中的非通用概念须补入术语表或用普通话直接解释，严禁未定义黑话；日间开发与 `/a8-commit` 提交前由当前对话顺手轻更新常青与地图（不额外起子代理），每晚 20:00 定时任务配合 `scripts/scan_docs_sync.mjs` 与 `docs-sync` 对有变动仓库做全量深度梳理（仅写盘不提交）；
3. **主动经验精炼与规则库体检 (`/a8-improve`)**：彻底取消回合级静默/弹窗打扰，只需输入 `/a8-improve`，由 Agent 自主决定按需抽查本机近期历史会话做跨会话交叉验证（确认是否值得沉淀）、提取五维纠偏信号、优先升格为静态检查并同步清理无效/冲突/重复规则，经交互式卡片编号确认后落盘；
4. **独立界面验证与 DSH 极速终审 (`a8-ui-verify` / `a8-dsh-review`)**：标准化目标仓库 `scripts/tests/ui-verify/` 与 `logs/ui-verify/`，提供 `/a8-ui-verify` 一键界面验证；DSH 终审默认 `medium` 推理深度并预打包 diff 摘要；
5. **上下文防火墙 (Context Firewall)**：研发期测试静音，杜绝海量测试报错冲垮主会话；全量单测与静态审查隔离在 Subagent 沙箱中用完即焚，彻底根除拆东墙补西墙的降智死循环。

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
├── reviews/                    # DSH 终审结构化归档（按项目目录隔离 reviews/<repo>/<ts>-<repo>-r<round>.md，已 .gitignore）
├── wiki/                       # 个人 LLM Wiki 知识库（供 /a8-brain 按需索引与沉淀）
├── templates/                  # 工作记录模板与定时自动化配置模板（含 nightly-evergreen-docs-sync）
├── sidecars/
│   └── panel/                  # 插件 Dashboard Web Sidecar（优先托管同源编译产物 modules/devtools/ui）
├── agents/
│   ├── arch-judge.md           # 专职语义红线审查 Subagent
│   ├── docs-sync.md            # 夜间慢轨 / 手工触发常青真源全量梳理 Subagent
│   └── dsh-reviewer.md         # 专职 DSH 深度架构终审 Subagent（外置引擎调度与收敛控制）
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
│   ├── a8-dsh-review/          # 【能力4：极速有界收敛 DSH 终审循环与归档】(/a8-dsh-review)
│   ├── a8-trace/               # 【能力5：开发决策过程 TSV 账本（备选/回退/证据/风险）】(/a8-trace)
│   └── a8-commit/              # 【能力6：提交前强制审查与标准化 Git 推送（无 AI 署名）】(/a8-commit)
├── rules/
│   ├── mind-rules.md           # 【全局核心】通用架构红线（含显式状态机）、标准工程目录、AI 自主终审与地图治理总则
│   └── TOKENS.md               # 上下文节流 5 条核心原则
└── dsh/                        # DSH 双宿主适配层（技能根、常驻规则、仅 DSH 蜂群模式）
    ├── cordis.patch.yml        # a8-swarm Agent preset + a8-swarm-runtime 看门狗行
    └── swarm-runtime.js        # 自动开启 Team 模式 + 常驻看门狗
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

**DeepSeek Harness 侧**：`dsh/` 是一个 DSH bundle，装一次即可让 DSH 用上这 11 个技能与常驻红线段（Antigravity 清单不受影响，两边共用同一份技能真源）：
- **安装**：DSH 的 **Plugins** 页 **Add plugin** 选本目录下的 `dsh/`，或用插件管理器 `install_bundle` 指向 `plugins/a8-agent-mind/dsh`；
- **生效**：安装返回 `application: applied` 后**新开会话**（已有会话锁定启动时的插件版本），技能目录会出现 11 个 `a8-*`，`/a8-commit`、`/a8-brain` 等写法直接注入技能正文；
- **DSH 蜂群模式**：选择“蜂群模式”Agent preset（插件会把它设为新会话默认）后，主 Agent 按软件团队 Lead 工作：不默认领取实现任务，先用 DSH 原生 Team 任务板建任务和 `blocked_by` 依赖，再用 `subagent` 启动 worker，用 `send_message` / 任务板交接；`a8-swarm-runtime` 在 `agent/created` 不按 source 过滤地为该 preset 根会话开启 Team 模式，切离 preset 时关闭，并用常驻看门狗中断停滞或超时 worker（中断失败有界重试并记录失败）。不再提供 `swarm_run` 工具，Standard 会话不受影响。
- **边界**：默认不挂回合级 Stop Hook（机械 Lint 归 `/a8-commit` 第 2 步），`agents/*.md` 子代理与 Sidecar 看板尚未移植；细节见 [`dsh/docs/DETAIL.md`](dsh/docs/DETAIL.md)。

### 2. 在任意仓库中触发

#### 场景 A：架构红线手动体检 (`/a8-judge`) & 跨文件 DSH 深度终审 (`/a8-dsh-review`)
- **架构红线终审（平时不自动触发，提交兜底 + 按需手调）**：日常编码、修 Bug、重构及交卷前**严禁 AI 自动拉起 `a8-judge` / `arch-judge`**；仅在发起默认 `/a8-commit`（非 `fast`）的 Step 3 自动兜底，或大重构中途由你主动输入 `/a8-judge` 提前体检。
- **跨文件深层因果链终审（按需触发）**：若需对跨文件状态机与全生命周期闭环做深度多轮复核，输入：
```text
/a8-dsh-review
```
插件内置 `dsh-reviewer` 子代理与 `review.mjs`（底层复用 `scripts/herdr_runner.mjs`）将在 Herdr GUI 桌面窗口中打开并主动激活目标仓库的 `review-<repo>` 可见标签页实时展示审查过程，`Round >= 2` 自动复用同一标签页并冻结战线（YAGNI $F \times S < 10$ 熔断，2~3 轮收敛）；结论除直接返回主会话推进修复外，还会自动归档至 `reviews/`，可在 A8 DevTools / A8 Agent Mind Dashboard「**DSH 终审记录**」页查看历史列表与完整报告。

#### 场景 B：提交前强制审查 (`/a8-commit`) 与主动复盘 (`/a8-improve`)
- **提交前强制质量闸门 (`/a8-commit`)**：日常开发零回合钩子打扰；默认发起 `/a8-commit` 时强制走完敏感/无关文件拦截、仓内门禁、`judge_router` + Decisions API + 按需 `arch-judge` 语义审查、重大变更文档收口、原子拆分与无署名提交推送（仅用户显式传 `fast`/`--fast` 可跳过第 3 步语义审查，严禁 AI 擅自启用；带 `nopush`/`onlycommit` 仅本地 commit，两者可组合）。
- **主动全面复盘与规则清理 (`/a8-improve`)**：只需输入 `/a8-improve`，无需记参数、无需启动子代理；Agent 发现疑似规则/流程/偏好/原则候选项时会自动抽查本机近期历史会话做交叉验证，一体化完成新防线提炼及历史规则库中的**无效、过时与重复逻辑清理**，通过交互卡片编号确认后落盘。

#### 场景 C：独立触发自动化界面验收 (`/a8-ui-verify`)
需要真机浏览器端到端检查界面状态与接口异常时，输入 `/a8-ui-verify`：优先调度目标仓库 `scripts/tests/ui-verify/` 自动化测试（兼容既有测试套件索引），截图与报告产物统一落盘 `logs/ui-verify/`（自动被 `.gitignore` 忽略）。

#### 场景 D：日常开发自动同步文档与两级查找（自动生效）
插件已全局生效 `mind-rules.md`，Agent 在各仓库中将自动遵循：
- 查找任何模块、代码、配置或文档时，先从当前仓库的**仓库大地图 (`AGENTS.md`)** 并按需阅读命中的 **`docs/evergreen/` 常青文档**（仅在深挖历史背景或排障细节时顺回链查阅 `docs/records/`）；跨仓库问题优先查全局**仓库地图 (`a8-agent-mind/repos.md`)**；
- 触及架构/契约/状态机/深层根因的变更在 `docs/records/YYYYMMDD-<TYPE>-<MODULE>-<SUBJECT>.md` 写入轻量工作记录后，**直接在当前上下文顺手轻量化同步** `docs/evergreen/*.md`、`docs/verify.md` 与 `AGENTS.md`（不额外启动 `docs-sync` 子代理）；每晚 20:00 定时梳理任务会通过 `scan_docs_sync.mjs` 自动跳过无变更仓，对有变动或体检异常的仓对照真实源码全面梳理补全并保留结果于工作区；常规局部改动与简单 Bug 修复严禁滥建文档。
