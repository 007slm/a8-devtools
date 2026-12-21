# ADR：移除 A8 Brain 知识库的 log.md 机制

- **日期**：2026-12-21
- **状态**：已落地（当时有效）
- **域**：dashboard-and-workflows.md
- **取代**：20261122-SPEC-工作台与插件看板-A8Brain个人LLMWiki知识大脑与Antigravity联动.md（仅其中 `log.md` 相关约定；其余继续有效）

---

## 1. 问题与目标

- **约束与现象**：旧版 A8 Brain 知识库按 `SCHEMA.md`、`index.md`、`log.md`、`raw/`、`pages/` 五件套组织，技能 `/a8-brain` 的 Mode 2 要求每次整理额外向 `log.md` 追加一条带时间戳的记录作为收口步骤，看板默认模板、路径白名单、删除保护与回 Antigravity 的提示词也围绕这份日志文件展开。用户已拍板把 `log.md` 机制整个删掉，不再保留这份追加式操作日志。
- **目标**：把技能规范与仓库文档统一为“无 `log.md`”的最终口径：知识库只由四部分组成，整理完成后的收口动作只保留更新 `index.md` 与回写 `raw/` 状态两件事。
- **非目标**：不发明替代日志文件或新的操作历史文件；不改变 Mode 1（头脑风暴）、Mode 3（知识库体检）、Mode 4（概念定名）中与 `log.md` 无关的流程；不改变知识库默认目录、`wiki_dir` 配置与 8 个控制面接口；存量知识库目录中历史 `log.md` 文件的清理、源码实现与独立验证由并行任务负责，不在本记录范围内。

## 2. 核心设计与结论

- **四部分结构**：知识库固定由 `SCHEMA.md`（整理规范、分类约定与冲突处理规则）、`index.md`（按分类组织的导航索引，每条附一句话摘要，是查阅第一入口）、`raw/`（原始素材收件箱，原始正文不可变，整理后只改 Frontmatter 的 `status` 与 `ingested_at`）、`pages/`（互链知识页）四部分组成。
- **同步收口两件事**：整理完成后只做两件事——① 更新 `index.md`，按 `category` 分组插入或更新条目，确保所有 `pages/` 页面都有索引；② 回写 `raw/*.md`，把已处理素材的 Frontmatter `status` 改为 `ingested`、`ingested_at` 填当前时间，保持 `---` 之后的原始正文原封不动。Mode 2 的一句话目标同步改为“消化 `raw/` 待整理素材 → 写入/合并 `pages/` 并建双链 → 更新 `index.md` 与回写 `raw/` 状态”。
- **不再有 `log.md`**：技能规范不再要求整理、体检或回写后向 `log.md` 追加记录，也不要求任何其他替代日志文件；Rust 与 Node Sidecar 的首次自举只创建 `SCHEMA.md`、`index.md`、`raw/`、`pages/`，路径白名单只放行这四部分内的文件，核心元数据删除保护只覆盖 `SCHEMA.md` 与 `index.md` 两份文件，默认 `SCHEMA.md` 模板与一键回 Antigravity 的提示词也不再出现写 `log.md` 的要求。
- **否决备选与代价**：否决“保留 `log.md` 但改为可选”“把整理记录并入 `index.md` 或另建其他追加日志文件”等折中方案，因为用户要删掉的是整套靠额外日志文件记录每次操作的机制，留任何一类替代文件都会继续产生第二份需要同步的真相；代价是整理过程不再有独立的逐次操作时间线，只能通过 `pages/` 条目的 `updated_at`、`sources` 与 `raw/` 的 `ingested_at` 等既有字段追溯单篇来源。
- **重评触发条件**：若将来出现真实的逐次审计或回滚需求，且现有索引与来源字段无法满足，应另立需求评审新的记录方式，不在知识库旁私自恢复或新增追加日志。

## 3. 当时验证范围

- **已验证（文档口径核验，2026-12-21）**：只对本次写入范围做定点替换与残留检索；技能规范 `plugins/a8-agent-mind/skills/a8-brain/SKILL.md` 已无五件套、三件套、`log.md` 或追加记录要求，`README.md`、`README.en.md`、`docs/glossary.md` 与 `docs/evergreen/dashboard-and-workflows.md` 的现行描述均为四部分与两份核心元数据；旧记录只在元信息区标记“部分失效”并加横幅，历史正文未改写。未运行编译、单测或实机界面验证，未提交 git。
- **未覆盖 / 依赖边界**：本记录写成时，`brain_wiki.rs`、`brain_wiki.mjs` 的源码已处于并行任务的未提交改动中，只读抽查可见默认模板、路径白名单、删除保护与回 Antigravity 提示词已按四部分口径改写（`brain_wiki.rs` 中残留的 `log.md` 字样只用于反向断言其被拒绝）；文档任务未运行编译、单测或独立验证，不能据此宣布实现通过。存量知识库目录中旧 `log.md` 的清理与全仓其余位置的口径巡检由后续任务处理，实际收口结果见文末「验证收口」。

## 4. 对常青文档的影响

- 更新 [dashboard-and-workflows.md](../evergreen/dashboard-and-workflows.md) 第 5 节：首次自举列表改为 `SCHEMA.md`、`index.md`、`raw/`、`pages/` 四部分，路径白名单移除 `log.md`，删除保护由 3 个核心元数据文件改为 2 个（`SCHEMA.md`、`index.md`），并在文首“相关记录”挂回本记录。
- 更新共享真源 [a8-brain/SKILL.md](../../plugins/a8-agent-mind/skills/a8-brain/SKILL.md)、根 [README.md](../../README.md) 与 [README.en.md](../../README.en.md)、[docs/glossary.md](../glossary.md) 的 A8 Brain 词条，统一为四部分与收口两件事。
- 旧记录 [20261122-SPEC-工作台与插件看板-A8Brain个人LLMWiki知识大脑与Antigravity联动.md](20261122-SPEC-工作台与插件看板-A8Brain个人LLMWiki知识大脑与Antigravity联动.md) 仅在头部把状态改为“部分失效”并插入横幅、回链本记录，不改历史正文；除该记录外没有其他旧记录提到 `log.md`，其他旧记录一律不动。

## 5. 验证收口

- **集成收口结论（2026-12-21，独立验证 PASS）**：独立验证 `cargo test -p devtools brain_wiki` 6 项通过；Node Sidecar 在系统临时目录用真实导出隔离冒烟 13/13 通过，脚手架只生成 `SCHEMA.md`、`index.md`、`raw/`、`pages/`，对 `log.md` 的读、写、删均被拒绝，普通 `pages/` 与 `raw/` 功能及统计正常。
- **构建与产物核对**：`yarn run build` 退出码 0，且 `ui/assets/index.js` 构建前后字节级一致。
- **存量数据与插件同步**：两份 wiki 路径下的 `log.md` 已删除，`SCHEMA.md` 与默认常量一致，`index.md`、`pages/`（37 项）与 `raw/`（41 项）未动；仓内与全局已安装插件的 `brain_wiki.mjs`、`SKILL.md` 哈希一致。
- **未覆盖 / 边界**：未运行 workspace 全量测试，未做真实界面点击验证。
