---
name: a8-dsh-review
description: "基于 Herdr GUI / OpenCode (DeepSeek) 与 dsh-reviewer 的跨文件深层因果链代码终审。触发：/a8-dsh-review、/dsh-review、/review、DSH 审核。"
disable-model-invocation: true
---

# DeepSeek 架构终审闭环（Herdr GUI 可视化 · `a8-dsh-review`）

本技能复用了插件共享基础库 [`scripts/herdr_runner.mjs`](../../scripts/herdr_runner.mjs)，在 **Herdr 桌面 GUI (`herdr-app`)** 中自动打开并主动激活具名可见标签页（`review-<repo>`）运行只读 **OpenCode (DeepSeek)** 终审，让用户实时看到审查推理与源码核查过程，同时与 `/a8-judge`（Google Gemini Decisions API 毫秒级 4 维概率定音）互补：

- **`/a8-judge` (`a8-judge`)**：毫秒级零输出 Token 概率校准裁决，平时不自动触发，仅在默认 `/a8-commit` Step 3 或手动 `/a8-judge` 时对后端变更做快速红线守门；
- **`/a8-dsh-review` (`dsh-reviewer`)**：跨文件调用链、全生命周期状态机与文档/实现一致性的深度终审，内置 **YAGNI ($F \times S < 10$) 熔断器与有界 Loop 收敛机制**，审查报告自动归档供 Dashboard 查阅。

---

## 一、 核心防发散铁律（打破“对抗审查死循环”）

1. **需求锚定先行（Requirements-First）**：
   - 派发 `dsh-reviewer` 时，**必须显式传入用户的原始需求、验收条件与明确不做边界（Non-Goals）**；严禁只丢一个 Diff 让审查员按个人偏好自由发挥。
   - `review.mjs` 自动预打包紧凑的 `git status`（Top 40）、`git diff --stat HEAD`（Top 40）与 `scripts/lints/` 覆盖清单，并引导审查员只读查阅仓库 `AGENTS.md` 与对应 `docs/evergreen/*.md`。
2. **只修两类真问题，默认 1~2 轮收敛（硬上限 3 轮；分歧即早停交人）**：
   - **Round 1（Herdr GUI 全新可见审查标签页）**：`review.mjs` 自动拉起/置顶 `herdr-app` GUI、创建并**主动激活** `review-<repo>` 标签页执行只读审查；
   - **主会话独立鉴别（Triage Gate，不盲听审阅器）**：仅修 **① 真实 Bug / 因果链与状态机击穿 ($F \times S \ge 10$)** 或 **② 破损/遗漏的用户需求与显式契约**；凡 $F \times S < 10$、超出需求边界的“顺便抽象/额外健壮性”以及命名/措辞风格建议，**直接拒绝改码**，更不带入下一轮；
   - **Round 2（复用同一 Herdr GUI 标签页 + 战线冻结）**：`review.mjs` 自动识别并复用同一 `review-<repo>` 标签页（也可显式传 `--terminal <tX>`），主动激活并注入**战线冻结**纪律——只核验上一轮修复项是否闭环与无新回归，严禁在未改动区域另开新挑刺战线；
   - **分歧早停 + 终态验活**：若第 2 轮仍不收敛（或主会话判定审查意见偏离需求），**直接熔断停手并列清分歧交用户拍板**，退出审查后必须按 `docs/verify.md` 跑通最小真实运行面。
3. **只读文件报告直出 + 零黑盒可视化**：
   - 统一通过纯 Node.js 脚本 [scripts/review.mjs](scripts/review.mjs) 执行（复用 `scripts/herdr_runner.mjs`）：用户在 Herdr GUI 里实时看审查过程；审查员严格只读业务源码，最终把纯净中文报告写入 `logs/dsh_review_<repo>_r<round>.report.md`，触发 `fs.watch` 1 秒级即时唤醒并零噪音归档。
4. **双通道结果交付（主会话消费 + Dashboard 列表留档）**：
   - 子代理返回纯净结构化结论给当前主会话用于决策与修补；
   - 每次调用 `review.mjs` 自动按仓库隔离归档至 `<plugin_dir>/reviews/<repo>/<YYYYMMDD-HHmmss>-<repo>-r<round>.md`（标准 YAML Frontmatter，`reviews/` 已纳入 `.gitignore` 不入库），**A8 Agent Mind Dashboard（Tauri 桌面端、`18765` 与 `18766` 同源看板）的“DSH 终审记录”视图实时展示**。

---

## 二、 主会话编排执行步骤 (Orchestration Workflow)

当用户触发 `/a8-dsh-review`（或要求做深度终审 / loop 审核）时，按以下流程执行：

1. **宿主机门禁先行（Fail-Fast）**：
   - 根据当前目标仓库语言（对照其 `AGENTS.md` / `docs/verify.md` 门禁），由主会话或 `dsh-reviewer` 先跑通编译、单测与 Lint，收集真实命令输出作为证据。
2. **唤起插件内置 `dsh-reviewer` 子代理**：
   - 使用 `invoke_subagent(TypeName="dsh-reviewer", Role="DSH Architecture Reviewer", Prompt=...)`，明确传入：
     - **用户原始需求、验收条件与明确不做边界（Non-Goals）**；
     - 目标 `WorkspaceDir`、`Repo` 名称、`Round` 轮次（首轮 `1`）、本次审查主题 `Title`；
     - 改动范围（`git diff` 摘要）与外部门禁已实测通过的证据；
     - 插件脚本物理路径：`<plugin_dir>/skills/a8-dsh-review/scripts/review.mjs`（通常位于 `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind\skills\a8-dsh-review\scripts\review.mjs`）。
3. **主会话执行需求与 YAGNI 分级决策**：
   - 收到 `dsh-reviewer` 的报告后：
     - 若 `verdict` 为 `PASSED`，或仅包含 $F \times S < 10$ / 风格偏好建议：直接向用户呈现通过结果，附带归档相对路径与 Herdr 标签页地址并结束 Loop；
     - 若存在真实 Bug ($F \times S \ge 10$) 或破损需求：主会话集中修复全部有效缺陷、复跑外部门禁通过后，使用 `send_message` 唤醒同一 `dsh-reviewer`（传入上轮返回的 `terminal`）执行第 `2` 轮战线冻结复审（硬上限不超 3 轮）。
4. **终态验活与收尾整洁**：
   - 退出审查后按 `docs/verify.md` 确认改动在真实运行表面可正常工作；`review.mjs` 默认在归档后自动清理工作区临时 `logs/dsh_prompt*` 与 `logs/dsh_review_*` 文件，严禁在目标仓库残留临时审查产物。
