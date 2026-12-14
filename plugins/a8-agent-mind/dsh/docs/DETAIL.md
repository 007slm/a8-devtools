# A8 Agent Mind（DeepSeek Harness 侧）

这是 `a8-agent-mind` 的 DSH 适配层，和 Antigravity 侧的 `plugin.json` / `hooks.json` / `config.json` 并存：**技能、脚本、决策规范、Wiki 只有一份真源**，两个宿主共用。

## 装了什么

一个 bundle，两条宿主行：

| 行 id | 作用 |
|---|---|
| `a8-skill-root` | 用 `dsh-skill-filesystem` 把 `<插件根>/skills` 下的 11 个技能挂进宿主层，所有会话、所有仓库共用一份编目 |
| `a8-mind` | 直接读取插件根目录的 `rules/mind-rules.md` 与 `rules/TOKENS.md`，注册固定顺序的系统提示段 `a8-mind-rules` |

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

## 怎么验证

1. 安装后在 **新会话** 里看技能编目是否出现这 11 个名字（已存在会话锁定启动时的插件版本）。
2. 输入 `/a8-commit nopush` 之类的指令，确认注入的是技能正文，而不是普通文本。
3. 让模型复述当前生效的第一条交互铁律，确认常驻段已进入提示。

## 边界与已知限制

- **默认不挂回合级 Stop Hook**：Antigravity 侧的 `hooks.json` 不生效，机械 Lint 由 `/a8-commit` 第 2 步与仓库门禁执行；需要回合级拦截时另做 `agent/turn-stopping` 实现。
- **子代理未移植**：`agents/arch-judge.md`、`dsh-reviewer.md`、`docs-sync.md` 仍是 Antigravity 的 frontmatter 契约，DSH 侧要用 agent preset 重新声明。
- **看板未移植**：`sidecars/panel` 是 Antigravity sidecar 协议；DSH 的插件页面是 React slot，不能直接 iframe 复用。
- **卡片差异**：技能里提到的 `<agent-embed>` 只在 Antigravity 生效，DSH 侧按普通 Markdown 或交付物呈现。
- **路径约定**：技能根由 patch 表达式从包目录向上探测 `skills/a8-commit/SKILL.md`；目录被拆散移动时该行会显式报错而不是静默给空编目。
