---
name: a8-herdr
description: "Neon 架构编排 + Herdr GUI / OpenCode (DeepSeek) 外部执行省额度调度。触发：/a8-herdr、用 DeepSeek 执行、派 Herdr 执行、省额度模式；日常简单改码及 DSH 内严禁自调。"
disable-model-invocation: true
---

# Herdr GUI 编排执行模式 (`a8-herdr`)

本技能把高消耗的“全仓扫代码 + 批量编写实现 + 编译单测试错”卸载到本机 **Herdr 桌面 GUI (`herdr-app`)** 中运行的交互式 **OpenCode (DeepSeek)** 标签页，同时牢牢保留主会话（Neon）的**架构设计把关权与核心代码亲审权**——**省额度，绝不做甩手掌柜**。

> **触发边界**：仅用户显式调用 `/a8-herdr`（或明确要求用 Herdr/DeepSeek 执行）时启用；1～2 行简单修改直接本地完成；DSH 宿主内严禁套娃自调本技能。  
> **零子代理铁律**：主会话直接调度本技能脚本，**严禁**再 `invoke_subagent` 额外包一层 Neon 子代理浪费额度。

---

## 一、 核心分工红线（省 Token ≠ 盲目放手）

| 角色 | 必须亲自做 | 严禁做 |
| :--- | :--- | :--- |
| **Neon（架构大脑 · 主会话）** | ① 读决定架构的骨架/契约文件，写清**设计边界、不变量、交付面契约与验收命令**；② 收工后**亲审变更清单、核心实现代码与端到端链路**（专防局部单测绿但系统架构/交付闭环断裂的漏洞）；③ 决定放行或发出精准纠偏单 | 严禁自己通读全仓批量写几百行实现代码；严禁仅凭执行器一句“已完成/单测通过”或只看 `diff --stat` 就盲目交卷 |
| **Herdr GUI + OpenCode（执行手 · DeepSeek）** | 在 `herdr-app` 可见 GUI 标签页内执行全仓检索、批量实现、修编译报错、跑单测与自检；全过程对用户实时可见、随时可人工插嘴接管 | 严禁擅自推翻任务书中的架构契约或越界修改 Non-Goals 区域 |

---

## 二、 四步闭环执行协议

脚本物理路径：`<plugin_dir>/skills/a8-herdr/scripts/herdr.mjs`（通常位于 `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind\skills\a8-herdr\scripts\herdr.mjs`）。  
所有 GUI 标签页创建、聚焦、关闭一律经 `herdr-app` 完成（绝不走隐藏命令行终端），等待与续聊由该标签页对应的 `terminal` 通道同步。

### Step 1：架构定锚与任务书落盘（Neon 亲自把关，无需用户写长提示词）
用户只需给一句任务（如 `/a8-herdr 按 docs/xxx.md 实现 P0` 或 `/a8-herdr 修复 XX 问题`），以下工作全部由 Neon 自主补齐，**严禁要求用户手写规则或约束**：
1. **轻量读骨架 + 自动分流**：只读目标仓 `AGENTS.md`、相关 `docs/evergreen/`、`docs/verify.md` 与核心契约骨架（不铺开读全仓）：
   - 若任务有明确规格或路线唯一 → 直接生成任务书进入 Step 2；
   - 若需求较开放或存在明显架构分叉 → 先输出 10 行以内设计契约（数据结构、改动面、Non-Goals），等用户拍板后再派发。
2. **自动生成任务书**（用 `write_file` 写入目标仓 `logs/herdr-<tabName>.task.md`，避免 shell 引号转义且不污染提交），Neon 必须自动填全 5 项：
   - **任务目标与交付定义**：最终产出的物理路径、接口/文件形态与端到端闭环标准；
   - **核心架构契约与不变量**：不能打破的数据流、状态边界、真源归属与调用链；
   - **明确不做边界（Non-Goals）与质量底线**：禁止顺手重构无关模块、禁止降级测试断言或静默吞异常；
   - **关键参考锚点**：精确 `file:line` 入口，减少 DeepSeek 盲搜；
   - **必跑验收命令**：自动从目标仓 `AGENTS.md` / `docs/verify.md` 提取编译、单测或最小实机检查命令。

### Step 2：自动拉起/置顶 Herdr GUI 开启可见标签页并派发任务
```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;
node "<plugin_dir>/skills/a8-herdr/scripts/herdr.mjs" start `
  --cwd "<repo_dir>" `
  --name "<short_tab_name>" `
  --task-file "logs/herdr-<short_tab_name>.task.md"
```
- **自动拉起与置顶 GUI**：若 `herdr-app` 桌面窗口尚未打开，`start` 自动拉起并等待就绪；默认自动切到新开标签页并置顶 `herdr-app` 窗口（让用户第一时间在顶部标签栏看到会话；如需后台静默再传 `--no-focus`）。
- **注意 Herdr 侧边栏显示特性**：`opencode` 交互式 TUI 不会主动向 Herdr 上报 Agent 状态，因此它显示在对应项目 Space 的**顶部标签栏**（而非左下角 Agents 列表），`start` 返回的 `spaceName` / `tabName` 即为定位标签。
- 可选参数：`--space <项目空间名>`（默认取仓库目录名）、`--model <provider/model>`（或读环境变量 `A8_HERDR_MODEL`）、`--agent <agent名>`。
- 记录返回的 `terminal`（如 `t5`）、`tabId` 与 `doneFile`（`logs/herdr-<short_tab_name>.r1.done`）；立刻执行后台等待（单次调用，**严禁 `sleep` 轮询**；`opencode` 写出 `doneFile` 后 1 秒内即时唤醒，不再傻等 180 秒超时）：
```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;
node "<plugin_dir>/skills/a8-herdr/scripts/herdr.mjs" wait `
  --terminal "<tX>" `
  --cwd "<repo_dir>" `
  --done-file "<doneFile>"
```
- 若返回 `reason: "first_message_not_sent"`，说明 `opencode` 启动未就绪或遇到信任确认弹窗，提示用户在 Herdr GUI 窗口确认后再 `send`。
- 若 `wait` 返回 `timeout`（默认 300s 阶段回报），检查 `screenTail`：若已产出最终汇报（仅漏写 `.done`）则直接进入 Step 3；若仍在正常执行则新起一次 `wait`。

### Step 3：架构与核心代码亲审（关键防漏门禁，严禁跳过）
收到 `wait` 返回的紧凑摘要（`git.changedFiles`、`git.diffStat`、`screenTail`）后，Neon 必须执行 **3 项实质审查**：
1. **范围与完整性核对**：对照 `git status --short` 与任务书目标，检查是否遗漏交付文件（如注册表、入口路由、产出目录）或越界改了 Non-Goals 文件；
2. **核心实现代码亲读**：对涉及**跨模块契约、状态流转、数据结构、外部落盘/链接/边界处理**的关键改动文件，使用 `read_file` 或定向 `git diff <file>` 亲读源码，核对是否真正兑现 Step 1 架构不变量、是否存在“测试 Mock 绿但真实消费链路断裂”的结构性漏洞；
3. **实测门禁核验**：按目标仓 `docs/verify.md` 确认编译与关键单测真实通过（必要时主会话亲自复跑最轻量的关键验证命令拿 `[实测]` 证据）。

### Step 4：有界纠偏（≤ 2 轮）与收尾清理
- **存在真实架构偏差、闭环漏洞或 $F \times S \ge 10$ 缺陷**：
  - 将精准纠偏清单（精确 `file:line` + 期望契约 + 复测命令）写入 `logs/herdr-<tabName>.r<round>.md`，向同一 Herdr GUI Tab 续发指令（自动注入**战线冻结**纪律，复用 DeepSeek 已有上下文）：
  ```powershell
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8;
  node "<plugin_dir>/skills/a8-herdr/scripts/herdr.mjs" send `
    --terminal "<tX>" `
    --cwd "<repo_dir>" `
    --name "<tabName>" `
    --task-file "logs/herdr-<tabName>.r2.md" `
    --round 2
  ```
  - 随后再按返回的 `doneFile` 执行 `wait` 并复审；**纠偏硬上限 2 轮**，仍不收敛直接停步列清分歧交用户拍板（或请用户在 Herdr GUI 里直接接管该 Tab）。
- **审查通过收尾**：
  - 清理临时任务书与完成回执 `logs/herdr-<tabName>*.md` / `logs/herdr-<tabName>*.done`；
  - 默认保留 Herdr GUI 标签页方便用户回看，用户要求清理或批量收尾时执行 `herdr.mjs close --tab <tabId>`；
  - 简洁向用户汇报：改动点、Neon 亲审确认的架构关键点、实测门禁结果及对应 Herdr Tab 名称。
