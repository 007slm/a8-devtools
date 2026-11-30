# SPEC：a8 Agent Mind 接入 DSH 的双宿主适配层与常驻红线段

- **日期**：2026-11-30
- **状态**：已落地（当时有效）
- **域**：agent-mind-governance
- **取代**：无

---

## 1. 问题与目标

- **约束与现象**：`plugins/a8-agent-mind/` 此前只面向 Antigravity——`plugin.json`、`hooks.json`、`config.json` 与 `agents/*.md` 的 frontmatter 契约只有 Antigravity 读取；在 DSH 的 desktop profile 里既看不到 11 个 `SKILL.md`，也拿不到 `mind-rules.md` 的常驻红线，只能靠各仓 `AGENTS.md` 零散承载。
- **关键事实**：DSH 的技能发现是 `<root>/<name>/SKILL.md` 一层深，与插件目录形状同构；web/desktop 层禁用了宿主 `skill-filesystem` 与 `tool-skill`（改由每个 agent preset 自带），但技能注册表是"宿主层 + 作用域层"叠加，宿主级 provider 会并入每个会话的合并编目。
- **目标**：技能零改造直通、红线以固定顺序常驻、Antigravity 侧零回归。
- **非目标**：不移植 `hooks.json` 的回合级 Stop Hook、不移植 `agents/*.md` 子代理（留给 agent preset）、不移植 `sidecars/panel` 看板。

## 2. 核心设计与结论

- **单一真源 + 薄适配层**：新增 `plugins/a8-agent-mind/dsh/` bundle（`package.json` 声明 `dsh.bundle.patch`），Antigravity 清单原样保留；技能、脚本、`decisions/`、`wiki/` 仍只有一份。
- **两条宿主行**：`a8-skill-root` 用 `@deepseek-ai/dsh-skill-filesystem`，以 `includeDefaultRoots: false` 只贡献插件自身的 `skills/`；`a8-mind` 读 `governance.md` 注册 `a8-mind-rules` 提示段（`sectionOrder: 150`、`maxSectionBytes: 6000`）。
- **路径解析拒绝硬编码**：patch 表达式先用 `createRequire(baseUrl).resolve('@a8/dsh-agent-mind')` 反查本包真实路径，再向上探测 `skills/a8-commit/SKILL.md`。首版假设 `baseUrl` 是包目录，实测它是 profile 目录，故改为两步探测并在找不到时显式抛错，而不是静默给一份空编目。
- **否决备选**：① 在 `~/.dsh/skills` 逐技能建 junction，缺点是每加一个技能要再建一次且不随仓库移动；② 自研 skill provider 直读磁盘，缺点是要复制注册表内部契约；③ 把 `mind-rules.md` 全文塞进常驻段，缺点是每轮固定成本过高且与 `TOKENS.md` 自身的预算哲学冲突。
- **重评触发条件**：若 DSH 支持 bundle 声明指向自身包目录的 `baseUrl`，可简化路径探测；若技能数继续增长，改为按域拆多个 provider。

## 3. 当时验证范围

- **已验证（实机）**：
  1. `plugin_manager install_bundle` 首次返回 `application: failed`，诊断精确给出 `a8-agent-mind: skills directory not found above file:///C:/Users/007sl/.dsh/profiles/desktop/`，据此定位 `baseUrl` 语义并改写表达式；
  2. 重新安装返回 `application: applied`，同一会话的技能编目被替换为 11 个 `a8-*` 条目；
  3. `skill` 工具加载 `a8-prompt` 返回正文与 `Base directory: E:\a8-devtools\plugins\a8-agent-mind\skills\a8-prompt`，证明 provider 的 `get()` 与资源基址可用；
  4. 本会话系统提示中出现 `governance.md` 全部七节内容，证明 `a8-mind-rules` 段已注册并参与组装；
  5. `node scripts/lints/check_workspace_hygiene.mjs`、`check_work_records.mjs` 与 `py -3 scripts/lints/check_plugin_agents.py` 全部 `[PASS]`。
- **未覆盖 / 依赖边界**：新会话冷启动编目未单独复核（当前会话锁定启动时的插件版本，属预期行为）；`/a8-commit` 用户手势、`reviews/` 归档与 `harness_metrics.jsonl` 落盘未实跑；Antigravity 侧未回归（bindflt 挂载与清单未改动）；技能编目新增的固定 token 成本未测量。

## 4. 对常青文档的影响

- 已在 `docs/evergreen/agent-mind-governance.md` §5 补"DSH 双宿主适配层"契约（两条宿主行、路径探测方式、三项非目标）。
- 已在 `docs/verify.md` D5 增补 DSH 侧核验步骤与物理判据。
- `AGENTS.md` 模块表补充 `dsh/` 适配层入口；无旧记录被取代。
