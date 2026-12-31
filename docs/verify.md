# a8-devtools 真实验证地图

> 本验证地图规定 `a8-devtools` 各模块改动后必须跑通的真实运行表面、端到端物理判据与 Mock 与本地环境盲区（共享术语见 [项目术语表](glossary.md)）。
> **总则**：严禁仅凭 `cargo check`、Vite 开发模式或 Mock 测试绿灯宣布完成；必须落到真实 Rust 端口、IIFE 构建产物、WinFsp/BindFlt 文件系统操作及仓库不变量门禁，并核验第一现场输出。

---

## 1. 改动模块 → 必跑验证面路由表

| 改动模块 / 路径 | 必跑验证面 | 仅靠哪些测试绿灯不算数（禁止假绿） |
| :--- | :--- | :--- |
| **`modules/cowfs/`** (`libcowfs`、`cowfs.exe`) | **D1 + D2** | 仅跑 `tests/unit_test.rs` 临时目录单测，未验证 WinFsp 真实挂载 Copy-Up 与 `bindflt` `--direct` 目录物理属性 |
| **`modules/cowlink_overlay/`** (`cowlink_overlay.dll`) | **D1 + D2 + D6** | 仅跑 `cargo check`，未检查 HKLM 前导 7 空格注册表项、内嵌角标释放与 `release.mjs` 对 Explorer / `cowfs.exe` 文件锁的热改名避让 |
| **`modules/devtools/` Rust 宿主** (`main.rs`、`sidecar.rs`、`agent_mind.rs`、`drift_log.rs`、`net_speed.rs`、`taskbar_window.rs`、`hotkey.rs`、`shot.rs`、`diag.rs`、`settings.rs`) | **D1 + D3 + D4** | 仅跑 `cargo test`，未启动实机校验单实例唤醒、零黑窗、`:18765` Origin `403` 拦截、UIA 网速条、`Ctrl+Alt+A` 多屏截图与注册表开机自启 |
| **`modules/devtools/web/` 与 `modules/devtools/ui/`** | **D1 + D3** | 仅在 `vite` 开发服预览通过，未执行 `yarn run build` 核验 `ui/index.html` 与独立轻包 `ui/shot.{html,js,css}` 经典 IIFE 输出及三端零白屏 |
| **`plugins/a8-agent-mind/`** (`sidecars/panel/{main,drift_log}.mjs`、`mcp/drift_sensor.mjs`、`agents/`、`skills/`、`scripts/`、`decisions/`、`dsh/`) | **D1 + D5** | 改完 Agent/技能/MCP/Sidecar 后未跑 `check_plugin_agents.py`、`scan_docs_sync.mjs`、`judge_router.py`、`test_statechart_engine.mjs`、`test_herdr.mjs`、`test_review.mjs`、`drift_sensor.mjs` 与 `:18766` Token/Origin 实测；改 `dsh/` 适配层却未重装 bundle、未在新会话核验技能编目与 `a8-mind-rules` 常驻段及 `a8-repo-map` 全局仓库索引段；只跑假宿主注入单测而未用隔离真实 DSH `assemble`/`renderPrompt` 或新会话核验规范化头、完整规则与整行截断 |
| **`scripts/lints/` 与 `scripts/release.mjs`** | **D1 + D6** | 仅改单一检查脚本未跑全套 4 项门禁，或未通过 `release.mjs` 核验 `dist/` 产物完整性与 `SHA256SUMS.txt` |

---

## 2. 6 大真实验证面执行卡（D1 ~ D6）

### D1：Rust 工作区编译、单测与全仓 4 项机械门禁
- **前置条件**：Rust 工具链（`Cargo.toml` Workspace 3 成员）、Node.js、Python 3（`py -3`）；PowerShell 命令前置 `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;`。
- **启动与探活**：无需拉起 GUI 或常驻进程；先以 `git status` 确认待检范围。
- **执行命令**：
  ```powershell
  cargo check --workspace
  cargo test --workspace
  node scripts/lints/check_swallowed_exceptions.mjs
  node scripts/lints/check_workspace_hygiene.mjs
  node scripts/lints/check_work_records.mjs
  py -3 scripts/lints/check_plugin_agents.py
  ```
- **真通过物理判据**：`cargo check` 与 `cargo test --workspace` 退出码 `0`（覆盖 `cowfs` `unit_test.rs` 7 项、`whiteout`/`config`、`devtools` `main.rs`/`sidecar.rs`/`agent_mind.rs` 全部 Rust 单测，注意默认运行会跳过未装 WinFsp 或需按 D2 单独实测的挂载行为）；4 项仓库门禁全部输出 `[PASS]`，且常驻 Rule（根目录 `AGENTS.md` / `GEMINI.md`、`.agents/rules/*.md` 与 `plugins/*/rules/*.md`）物理体积均 `<= 20,000 B`，同时 `plugins/*/rules/*.md` 与 `.agents/rules/*.md` 通过 `RULE_ACTIVATION_CONTRACT` 激活契约校验。
- **第一现场日志路径**：终端输出、`target/debug/`、`scripts/lints/`。

### D2：WinFsp 写时复制、`bindflt` 直通与 Explorer 角标实机
- **前置条件**：Windows 已安装 WinFsp 2025（未装时用管理员运行 `scripts\install_driver.bat` 安装 `scripts\winfsp-2.1.25156.msi` 并启动 `winfsp` 服务）；测试 `cowfs service-setup` 需管理员权限。COW 工作区还要求 WinFsp 开关 `HKLM\SOFTWARE\WOW6432Node\WinFsp\MountUseMountmgrFromFSD = 1`（管理员执行一次 `cowfs service-setup` 写入），否则卷不登记 Mount Manager，挂载点内 `canonicalize` / `realpath` 全部失败。
- **启动与探活**：执行 `target\release\cowfs.exe doctor`（或 `cargo run -p cowfs -- doctor`），确认 WinFsp 与 BindFlt 内核驱动就绪。
- **执行命令**：
  ```powershell
  cargo test -p cowfs --test winfsp_test -- --nocapture
  cargo run -p cowfs -- link <源目录> <COW工作区>
  cargo run -p cowfs -- status <COW工作区>
  cargo run -p cowfs -- unlink <COW工作区>
  cargo run -p cowfs -- link --direct <源目录> <直通工作区>
  ```
- **真通过物理判据**：
  1. `test_winfsp_mount_probe` 通过：虚拟挂载点改写文件触发 Copy-Up 后，源目录 `lower` 原文件字节完全不变，差异层 `upper` 写入新内容；
  2. COW 工作区创建后，源目录 `<source>\.cowdiff\<folder_slug>_<8hex>\meta.json`（最高事实源）与 `%LOCALAPPDATA%\cowlink\workspaces\<pathHash>\meta.json` 同步落盘，且挂载点内 `ls`/IDE 不可见 `.cowdiff`、`.cowlink` 与 `.cow_deleted.*` Whiteout 删除标记；
  3. `--direct` 直通目录在 Win32 `FindFirstFileW` / 属性核验中呈现纯正目录属性（`0x00000010`、`dwReserved0 == 0`），不存在伪造 `desktop.ini`；
  4. 注册表 `HKLM\Software\Microsoft\Windows\CurrentVersion\Explorer\ShellIconOverlayIdentifiers\       A8CowFsOverlay`（7 个前导空格，CLSID `{55F87E2C-255B-4C2E-893A-A7E004B50341}`）存在且 `%LOCALAPPDATA%\cowlink\overlay-badge.ico` 或 DLL 同目录图标就位；
  5. `cowfs doctor` 第 4 项显示「Mount Manager 注册 (canonicalize): √ 已启用」；`winfsp_test` 断言挂载点内 `std::fs::canonicalize` 返回内部 WinFsp 挂载目录路径（不再出现 `ERROR_UNRECOGNIZED_VOLUME`），且工作区文件真实读写得手（Copy-Up 生效、源文件字节不变）。
- **第一现场日志路径**：`%LOCALAPPDATA%\cowlink\workspaces\*\meta.json`、`<源目录>\.cowdiff\*\meta.json`、`scripts\logs\driver_install.log`。

### D3：三端同源 IIFE 构建、防白屏与 Origin `403` 安全边界实机
- **前置条件**：`modules/devtools/web/` 已安装依赖（`yarn install`）；分别准备桌面端/进程内看板与插件 Sidecar。
- **启动与探活**：
  - 构建并静态查验产物：`cd modules/devtools/web; yarn run build; cd ../../..`（必跑 `tsc -b && vite build && vite build --config vite.config.shot.ts`；本机 `oxlint` 原生绑定正常时可选加跑 `yarn run lint`）；
  - 入口 1（桌面端）：`.\start.bat`（或 `cargo run -p devtools`）；
  - 入口 2（进程内 Web `:18765`，`sidecar.rs`）：桌面端点击「浏览器独立打开」后，探活 `http://127.0.0.1:18765/api/agent-mind/overview`；
  - 入口 3（插件 Sidecar `:18766`，`plugins/a8-agent-mind/sidecars/panel/main.mjs`）：`node plugins/a8-agent-mind/sidecars/panel/main.mjs`，确认输出 `Dashboard ready on http://127.0.0.1:18766`。
- **执行命令**（构建校验 + 本地接口边界实测）：
  ```powershell
  Get-Content modules/devtools/ui/index.html
  curl.exe -i -s http://127.0.0.1:18765/
  curl.exe -i -s -H "Origin: plugin://a8-agent-mind" http://127.0.0.1:18765/api/agent-mind/overview
  curl.exe -i -s -H "Origin: https://evil.example.com" http://127.0.0.1:18765/api/agent-mind/overview
  curl.exe -i -s -X POST -H "Content-Type: text/plain" -d "{}" http://127.0.0.1:18765/api/agent-mind/git/diff
  ```
- **真通过物理判据**：
  1. `modules/devtools/ui/index.html` 与 `ui/preload.js`、`ui/assets/index.js` 及独立截图轻包 `ui/shot.html`、`ui/shot.js`、`ui/shot.css` 真实存在，HTML 中**绝对不含 `type="module"` 与 `crossorigin`**，分别使用 `./preload.js` + `<script defer src="./assets/index.js"></script>` 与 `<script defer src="./shot.js"></script>`（Vite `base: './'` + `format: 'iife'`）；
  2. 三端（桌面主窗、`:18765`、`:18766`）打开页面全部正常渲染，浏览器控制台 `0` 报错无白屏；`AgentMindView` 与 `CodeReviewTab` 对无 `.git` 仓库显式显示 `无 Git` 提示；`常青文档` 页签含 `术语表`、`验证地图` 与 `evergreen` 文档（含 `.html` 可视化指南 `iframe` 沙箱预览、深浅色同步与全屏切换）；
  3. 静态 `GET`/`HEAD` 资源与 `OPTIONS` 放行并返回 `Cache-Control: no-store` 与 `Access-Control-Allow-Origin: *`；`/api/` 对无 `Origin`、`Origin: null`、`plugin://`、`tauri://`、`127.0.0.1`/`localhost` 返回 `200`，对外部 Origin（如 `https://evil.example.com`）严格返回 **`403 Forbidden`**；非 JSON `POST` 返回 **`415`**；设置 `ANTIGRAVITY_SIDECAR_UI_TOKEN` 时访问 `/_sidecar/*` 缺少或错传 `X-Sidecar-Token` 返回 **`401`**；提案路径含 `..`/`\`/`:`/`~` 一律拦截报错。
- **第一现场日志路径**：`modules/devtools/ui/index.html`、浏览器 DevTools 控制台与 Network 面板、`plugins/a8-agent-mind/sidecars/panel/main.mjs` 标准输出。

### D4：桌面工作台 Win32 原生特性与零黑窗行为
- **前置条件**：已编译 `target/release/a8-devtools.exe`，处于 Windows 交互桌面会话。
- **启动与探活**：运行 `.\start.bat` 启动主程序，确认系统托盘出现双行位图图标且任务栏出现透明网速条。
- **实机验证步骤与命令**：
  1. **单实例互斥与跨特权唤醒**：点击主窗 `X` 隐入托盘后，再次双击或执行 `target\release\a8-devtools.exe`，观察现有主窗口瞬间被置前唤醒且进程列表中仅存 **1 个** `a8-devtools.exe`；
  2. **零黑窗与任务栏停靠**：分别在桌面端触发 Doctor 检查、Git Diff 代码审核、打开目录与推进提案，肉眼确认全程 **0 次命令行黑窗闪现**（均经 `CREATE_NO_WINDOW = 0x08000000`）；验证 Win11 任务栏网速条紧贴通知区左侧 `-6px`、拖拽超过 `2px` 锁定及右键复位、全屏播放视频/PPT 后 1 秒内自动隐身；
  3. **开机自启唯一事实源同步**：在设置页切换开机自启开关后核对磁盘文件与注册表：
     ```powershell
     Get-Content "$env:LOCALAPPDATA\cowlink\devtools_settings.json"
     Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "a8-devtools" -ErrorAction SilentlyContinue
     ```
  4. **全局截图快捷键与多屏冻结覆盖层**：按 `Ctrl+Alt+A`（或热键被占用时通过托盘提示确认并用托盘菜单「截图  Ctrl+Alt+A」）拉起 `shot-*` 冻结覆盖层，完成框选/标注后验证 `Enter`/双击写入系统剪贴板、保存 `a8-shot-*.png` 文件（取消弹窗时覆盖层正常恢复）及 `Esc` 关闭全部 `shot-*` 窗口无残留；再验证恢复路径：覆盖层卡住时**再按一次 `Ctrl+Alt+A` 会关闭旧会话并重新采集**（不得因旧会话存活而静默无响应）。
- **真通过物理判据**：单实例锁生效；托盘 32×32 位图每 5000ms 更新，隐入托盘后停止向 WebView 发 `net-speed-update`；`devtools_settings.json` 的 `autostart` 与注册表键 `a8-devtools` 严格一致；托盘右键退出后 `:18765` 端口随主进程自动回收。
- **第一现场日志路径**：`%LOCALAPPDATA%\cowlink\devtools.log`（`diag.rs` 诊断时间轴：`app`/`main`/`taskbar`/`alert`/`shot`/`hotkey`/`foreground`）、`%LOCALAPPDATA%\cowlink\devtools_settings.json`、`%USERPROFILE%\.gemini\antigravity\daemon\hub_*.json`。

### D5：A8 Agent Mind 插件轻量确定性 Stop Hook、前置审查闸门、夜间扫描与裁判路由闭环
- **前置条件**：Python 3（`py -3`）与 Node.js（`node`），仓库位于 Git 管理下；核验 DSH 侧时还需已安装 `@a8/dsh-agent-mind` bundle 的 desktop profile。
- **启动与探活**：确认插件根目录存在 `hooks.json` 与 `hooks/stop_lint.py`（仅执行本地确定性静态 Lint，绝不调 LLM），提交前语义红线审查闸门由 `skills/a8-commit/SKILL.md` 驱动；DSH 侧确认 profile 的 `cordis.patch.yml` 未禁用 `a8-skill-root` 与 `a8-mind` 两条行，`a8-mind` 保留六项配置且默认启用 `a8-repo-map`；宿主机 `plugins/a8-agent-mind/repos.md` 是 ignored 数据，原文不改，规范化只在 `dsh/index.js` 的注入端发生。
- **执行命令**：
  ```powershell
  py -3 scripts/lints/check_plugin_agents.py
  py -3 -m unittest plugins/a8-agent-mind/hooks/test_stop_lint.py
  node --test scripts/tests/test_statechart_engine.mjs
  node plugins/a8-agent-mind/skills/a8-herdr/scripts/test_herdr.mjs
  node plugins/a8-agent-mind/skills/a8-dsh-review/scripts/test_review.mjs
  node plugins/a8-agent-mind/scripts/scan_docs_sync.mjs
  py -3 plugins/a8-agent-mind/scripts/run_repo_lints.py .
  py -3 plugins/a8-agent-mind/skills/a8-judge/scripts/judge_router.py .
  node --check plugins/a8-agent-mind/dsh/index.js
  node --check plugins/a8-agent-mind/dsh/swarm-runtime.js
  node --test plugins/a8-agent-mind/dsh/swarm-runtime.test.mjs
  node --test plugins/a8-agent-mind/dsh/repo-map-injection.test.mjs
  node --test plugins/a8-agent-mind/skills/a8-workflow/scripts/test_repo_search.mjs
```
- **真通过物理判据**：
  1. `check_plugin_agents.py` 校验 `plugins/*/agents/*.md`（`arch-judge.md`、`docs-sync.md`、`dsh-reviewer.md`）全部显式声明 `subagent: true`、`mainAgent: false` 与单行 `tools: [...]`，防止运行时被静默降级为只读 9 工具集；
  2. `test_stop_lint.py` 全绿，且通过真实 `stdin` JSON 调用 `py -3 hooks/stop_lint.py` 验证：纯问答/只读回合、`continuationActive: true` 与全绿工作区均返回 `{}` 放行；存在 Lint 违规时返回 `{"decision": "continue", "reason": "..."}` 精确报错并写入 `stop_hook` 遥测；`test_statechart_engine.mjs`、`test_herdr.mjs` 与 `test_review.mjs` 全绿，验证状态机 BFS 穷举、共享 `herdr_runner.mjs` Tab 定位/参数解析及 `review.mjs` 裁决解析；
  3. `scan_docs_sync.mjs` 输出合法 JSON，精准跳过 `role: test-bed` 靶场及无新增提交/工作区变动的仓库（`needs_review: false`），并正确报告 `broken_links`、`unmarked_superseded_records`、`in_flight_records` 与常驻 Rule 的 `< 20KB` 体积警告；`--mark-done <repo>` 后复扫幂等返回 `needs_review: false`；
  4. `run_repo_lints.py` 输出 `"ok": true` 并写入 `%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\harness_metrics.jsonl`；`judge_router.py .` 输出合法路由 JSON 且 `relevant_docs` 仅含 `.md` 文档（自动跳过 `.html` 可视化指南）；
  5. 默认 `/a8-commit` 确认三段式审查（`judge_router.py` → 激活维度必跑 `decisions_client.py` → 告警或高危面必跑 `arch-judge`）强制执行；显式 `/a8-commit fast` 仅跳过第 3 步语义红线审查，Step 1 敏文件拦截与 Step 2 确定性门禁仍强检且汇总表如实注明；
   6. **DSH 侧（`dsh/` 适配层）**：`plugin_manager` 安装返回 `application: applied`（其余状态不算数）；新会话的模型可见技能目录应只出现 `a8-workflow`、`a8-ui-design`、`a8-brain` 3 个 `a8-*`（模型只看到名称与描述，正文按需加载）；其余 9 个手动技能（`a8-prompt`、`a8-statechart`、`a8-trace`、`a8-commit`、`a8-judge`、`a8-improve`、`a8-ui-verify`、`a8-dsh-review`、`a8-herdr`）不进入日常模型可调用清单，按技能设计由用户在真实新会话显式输入对应斜杠手势时注入正文（其中 `a8-herdr` 在 DSH 宿主内严禁自调；9 项逐一手敲、正文注入与模型可见目录仍属待实测验收项，不能据此宣称已端到端验收）；`skill` 加载任一模型可见 `a8-*` 应返回正文与 `Base directory`；系统提示可见 `rules/mind-rules.md` 的「人机协作与交互铁律」与 `rules/TOKENS.md` 段。若安装报 `skills directory not found` 或 `rules/mind-rules.md not found`，说明路径探测失效，须修探测逻辑而不得改回硬编码绝对路径。
   7. **DSH 全局仓库索引段（`a8-repo-map`）**：`node --test plugins/a8-agent-mind/dsh/repo-map-injection.test.mjs` 全绿（当前 13 项，覆盖独立两段与顺序、`interpolate:false`、旧 H1/引用剥离与无前导正文仍可用、剥后空正文告警、字面 `D:\system-20` 仅作临时夹具数据、缺失与读错误、超限逐字节扫描只保留完整行且无 `U+FFFD`、两次 `text()` 间增删改实时反映、真实宿主 `repos.md` 原文不变且真实 `apply()` 渲染干净、规则 DSH 首选与 Antigravity 条件回退、地图规范头“定位前先看地图说明/候选根目录后有界搜索/截断未命中回退完整源文件/不盲目遍历未登记仓库”）；`swarm-runtime.test.mjs` 全绿。**隔离真实 DSH 装配/渲染入口**（不改 profile、不重启 live 宿主）：用安装目录的 Electron 以 `ELECTRON_RUN_AS_NODE=1` 运行独立脚本（最终复验脚本 `logs/verify-repomap/reverify-real-dsh.mjs`，仅日志目录产物、不入库），从安装的 `app.asar` 导入 `@deepseek-ai/cordis` 与 `@deepseek-ai/dsh-system-prompt`，注册真实 `plugins/a8-agent-mind/dsh/index.js` 后调用真实 `systemPrompt.assemble()` 与 `renderPrompt()`；本机可用 `$env:ELECTRON_RUN_AS_NODE = '1'; & "$env:DSH_NODE_EXECUTABLE" logs/verify-repomap/reverify-real-dsh.mjs`。**物理判据**：装配顺序出现 `a8-mind-rules@150` 与 `a8-repo-map@151:literal`；地图段含规范化标题 `# 全局仓库索引（跨仓仓库地图）`、运行时来源绝对路径、权威术语/定位先读地图与有界搜索/查找分支/截断未命中回退完整源文件/相对详情链接基准，以及源文件当前的真实登记（本机现为五条 `E:`）与红线，不再含旧冲突句“先从当前仓库根目录的……仓库大地图（`AGENTS.md`）”；规则段完整到 `TOKENS.md` 末尾且无截断提示。地图超限时只保留完整行，无半截索引行或乱码，规则段独立完整；缺失、非 ENOENT 读取错误、空文件或剥后无正文只告警不抛；真实 `repos.md` 原文与哈希不变。**独立复验已 [通过]**（隔离真实包渲染与边界夹具）：真实 `assemble()`+`renderPrompt()` 得 `a8-mind-rules@150` 20351 B、`a8-repo-map@151:literal` 2121 B（规范头 733 B + 空行 2 B + 规范化正文 1386 B），整份渲染（含 identity/persona 等）22524 B；旧冲突串 0 命中，五条真实 `E:` 登记与红线原样，含 `{{not_registered}}` 等花括号的夹具字面保留不抛；整行截断独立 oracle 扫描 `repoMapMaxBytes=0..9432` 共 9433 点，不一致 0、半截行 0、`U+FFFD` 0，首行超长只输出规范头与说明，默认 12000 对 106 KB 地图实出 11912 B 全整行且规则完整；独立重跑 33 项测试（13+20）全过；宿主原文哈希未变；单反斜杠 `D:\system-20` 只作临时夹具并经真实装配逐字原样输出，不代表本机登记。极小预算低于固定包络仍可能超配置，是已披露的 P3 低风险边界，不阻断。**live GUI 新会话仍未执行**，隔离真实模块渲染不得当作其通过证据；Antigravity 运行面、本机真实数据无 `system-20`/`D:` 与 tarball/仅复制 `dsh/` 缺口仍属未覆盖边界。
   8. **DSH 蜂群模式（`a8-swarm` preset）**：安装后 `list_plugins` 的 `preset-a8-swarm` 与 `a8-swarm-runtime` 行均为 active，`Tool.listTools` 不再出现 `swarm_run`，Standard 会话不再注入 `A8 Swarm` 段。用默认 preset 或手动选择“蜂群模式”新开会话后，系统提示出现以“你是 A8 蜂群模式的团队负责人（Lead）”开头的 persona；首轮工具集包含 `team_task_*`、`subagent`（`maxDepth` 为 1，默认派发到 `a8-swarm-worker` 执行者预设）、`interrupt_agent` 与 `create_goal`/`get_goal`/`update_goal`，不再出现 `subagent_fork`；worker 的 persona 为“执行者（Worker）”，工具集不含 `subagent`、`interrupt_agent`、Goal、workflow、ask-user。这只是工具可用性，不代表每次都要用。**Lead 角色边界**：Lead 是常驻、非阻塞、事件驱动的 Coordinator，不亲自读代码/查资料/做研究/改文件/跑测试；所有调研/分析/实现/文档/验证都派给 worker，Lead 只负责拆解、派单、审查证据、裁决、集成与最终验收。Lead 一次唤醒处理一个事件（用户新消息、worker 完成通知或调度巡检），读取现场并做最小动作后结束本轮，不调用 `wait_agent` 空等或轮询；下一条用户消息或 worker 完成通知会唤醒空闲的 Lead。团队按职责长期保有 7–15 个稳定角色（轻量任务 1–2 个），派工前先 `list_agents`，同职责后续任务一律 `send_message` 复用原角色（inactive 冷唤醒保留上下文与经验），只有新职责才 `subagent` 新建稳定角色；运行时 `SwarmTeamGuard` 以 `maxTeamMembers`（默认 15）硬拒超限新建（仅 `source='startup'` 检查，`resume` 不拦截）。用户中途可动态加派独立 worker（写作用域不重叠）时先复用对应职责角色；依赖前置任务时先建带 `blocked_by` 的 pending 任务、完成后再唤醒对应职责角色；在途转向按代价选 `send_message`（下一步注入）、`interrupt_agent` 后 `send_message` 唤醒，仅当原角色上下文彻底污染且不可纠正时，才 `interrupt_agent` 后放弃旧 worker 并用 `subagent` 新开干净 worker；当前 DSH 没有模型可用的本地 worker 销毁工具，旧 worker 仍占容量，Team 板只警告写冲突而不隔离工作区。**轻量派单判据**：普通问答、代码解释、方案/架构讨论、单文件查阅或只读调查，由 Lead 派 1 个只读 worker 快速调研并给出结论，Lead 审查后答复；不建 Team 任务板、不建 Goal、不配独立验证/文档/风险审查；不默认拆成 4 个 Deep Research worker；如果 Lead 自己查/自己答，视为违规。单点低风险小修（1–2 文件、验收清晰、无需独立复现）由 Lead 派 1 个 worker 实现并自测，需要时最多加 1 个独立验证者（共 1–2 个）；不建 Goal、不强制独立验证，Lead 不直接改。**团队通道判据**：只有多文件/多模块、实质行为/契约/权限/安全变化或有多个独立交付物时才建 Team 任务板并按独立工作流启动 2–4 个 worker；独立验证、文档同步、只读风险审查按需启用，只有中高风险/需独立复现时才成对创建实现与独立验证任务（验证者非实现者，只写测试/报告/隔离环境）；Lead 保留最终证据复核、最终验收与提交；轻量任务由 worker 自答/自测，Lead 审查后交付。**目标模式判据**：只有任务本身长期、多阶段、预计跨多个自动 Goal Round（如跨模块迁移、批量修复、长周期验证）才在启动 worker 前 `create_goal`（先 `get_goal`，一个会话一个当前 goal）；普通问答、讨论、单点小修、一次并行即可完成的 Team 任务都不创建 goal，不能因为“有 2 个 worker”“用了 Team”或“想更严谨”就创建。等待 worker 完成后，自动 Goal Round 应让 Lead 用 `get_goal` 与 `team_task_list` 对照 objective、验收标准与真实证据，只有达标才 `update_goal complete`；Goal 不替代任务板；该判断是 persona 语义规则，不是 runtime 硬门禁，必须在真实新会话观察。**调度巡检判据**：`SwarmScheduler` 与看门狗并列常驻、共用 `tickMs`（默认 15 秒）与同一份 live 子代理观测；按 `ctx.agents.list()` 中 `status='running'` 且 `rootOf(child)===root` 的实际运行中 worker 计数、容量上限取 `capacity.limit`，不把 idle 驻留/被中断占用的槽位当成运行中；对所有 live 且仍在推进的 `a8-swarm` 根会话生效（根状态 running，或根在两次事件之间 idle 但仍有实际运行中 worker），不要求存在 Goal，也不看 Goal 的 phase/activation，不扩展到 Standard 会话。并行目标为 `min(minActiveWorkers, capacity.limit)`（默认 `minActiveWorkers=4`、`underuseMs=120000ms`、`nudgeCooldownMs=180000ms`，`cordis.patch.yml` 显式列出三项）；实际运行中 worker 数低于目标持续 `underuseMs` 后向 Lead 投递一条 `source.kind='a8-swarm-scheduler'` 的非人类提醒（根 running 用 `root.inject` 写入下一步，根 idle 用 `root.followup` 启动新回合并唤醒），带运行数/容量、持续时长、任务板 in_progress/ready pending/completed 计数、次数以及“派完工结束本轮、不用 wait_agent 空等或轮询”的事件循环提醒；此后每 `nudgeCooldownMs` 可重复一次，措辞按次数分三档（第 1 次先判断能否再拆，能拆就派工补位，确不可拆写明具体 `blocked_by`/独占写资源/真实串行依赖；第 2 次指出并行度未恢复，禁止把诊断/验证/文档全压给一个 worker 或由 Lead 接管实现；第 3 次起为持续欠饱和，要求下一条回复先给出并行决策再继续）。恢复达标、根 idle 且无运行中 worker、被清理或切离 preset 时清零并重新累计满 `underuseMs` 后从第 1 次计；`root.inject` 或 `root.followup` 抛错时不消耗次数、不进入冷却，下一 tick 重试。它只投递提醒，不自动创建任务、启停 worker 或改变 Team 模式；看门狗/纯监督成员不计交付并行度；轻量派单若在运行中的蜂群根里持续欠饱和也会收到提醒，确不可拆时写明具体理由即可。已用安装版 DSH `0.3.0-rc.5` 的 headless 组合 + 本地 mock LLM 跑通真实 Agent 循环**十一组隔离 E2E**：① 关闭测试宿主层重复工具后，首轮 Lead 31 个工具（含 `team_task_*`/`subagent`/`interrupt_agent`/Goal，无 `subagent_fork`）且 persona 为 Coordinator，worker 21 个工具（无 `subagent`/`interrupt_agent`/Goal/workflow/ask-user，含 `team_task_*`/`send_message`/文件/命令工具）且 persona 为“执行者（Worker）”；② Lead 派 1 个 worker 后结束回合、worker 完成后由完成通知唤醒（turn 1 → turn 2）；③ idle 根仅 1 个 worker 运行时由调度巡检 `followup` 唤醒并补第二个 worker；④ 看门狗中断停滞 worker 后由 DSH 原生 stopped 完成通知唤醒且无重复通知；⑤ 运行中收到用户中途追加消息后由 Lead 新开第二个 worker；⑥ 对运行中 worker 的 `send_message` 在下一步被消费（payload 实测进入下一请求）；⑦ `interrupt_agent` 后 `send_message` 恢复成功；⑧ 真实 `team_task_create` → worker `claim` → `complete` 全链路；⑨ Goal Round 自动续行（结束本轮后 goal-round-driver 自动发起带 `<goal_round>` 的 turn 3 并 update_goal complete）、模式 C（中断旧 worker 后用 `subagent` 新开干净 worker，worker-clean 请求不含旧 prompt 且使用独立执行者 persona）；⑩ 可选 worktree：默认关闭时 Lead 工具不含 `enter_worktree`/`exit_worktree`；设置 `A8_SWARM_WORKTREE=1`、`A8_SWARM_GIT` 指向 GitHub Desktop 自带 Git 2.47.3、`A8_SWARM_NODE` 指向可用 node 并在 `danger-full-access` 下，`enter_worktree('e2e-wt')` 创建分支/工作树，worker 请求的当前目录实测为 `worktrees/e2e-wt`，随后 `exit_worktree` 回主仓、worker 完成唤醒 Lead；⑪ 团队上限与角色复用：测试 overlay `maxTeamMembers=1` 下 Lead 新建 `role-b` 被 `SwarmTeamGuard` 拒绝（工具结果 error，含已有成员 `role-a` 与复用指引），改用 `send_message` 唤醒已有 `role-a`，其下一请求收到复用 payload 并回复 `WORKER_A_REUSED`，最终 `LEAD_TEAMCAP_GUARD_OK`。详见 [20261225 ADR](records/20261225-ADR-插件与治理-蜂群长生命周期Coordinator事件循环.md)、[20261228 ADR](records/20261228-ADR-插件与治理-蜂群长期团队角色复用与成员上限.md)。真实 Desktop GUI 新会话、真实模型响应质量/成本与工作树自动合并/清理仍需实测。新会话还要验证：普通问题是否只派 1 个 worker 并由 Lead 审查转达（Lead 不亲自查/答）；小修是否由 worker 做、不建 Goal；团队通道是否按真实独立交付物配队而非默认全配；中高风险团队任务是否成对独立验证；Lead 是否保持事件驱动（派完工结束本轮、不用 `wait_agent` 空等或轮询、按规则动态加派与在途转向）。`swarm-preset.test.mjs` 1 项全绿（校验 Lead/Worker 双预设、角色复用/团队上限规则、无 `subagent_fork`、worktree 环境门禁）、`swarm-runtime.test.mjs` 24 项全绿（2026-12-28：`node --check` 与 `node --test` 退出码均为 0，24 pass / 0 fail），连同仓库索引 13 项合计 **38/38**，覆盖配置默认值与自定义阈值校验（含 `maxTeamMembers` 默认 15 与非法值）、团队上限守卫（达到 `maxTeamMembers` 拒绝新建并列出成员、低于上限放行、已有角色 `resume` 不拦）、仅对 `a8-swarm` 根会话启用 Team、空白会话切换开启/关闭与异步竞态、启动失败传播、header 回退、看门狗捕获 subagent 并在停滞/超时时调用中断、成功中断时不重复发通知（由 DSH 原生 stopped 完成通知唤醒 Lead）、中断失败重试与 `interrupt_failed` 终态及失败提醒；调度巡检用例用假上下文与假时钟覆盖无 Goal 的持续欠饱和提醒（0/1/3 个 running）、目标缩放为 `min(minActiveWorkers, capacity.limit)`、Goal 任意状态既不阻断也不重置且巡检不读取 Goal、第 1/2/3/4 次提醒的分档文案、默认 120000ms 触发与 180000ms 重复节奏、自定义阈值生效、达标或根 idle 且无运行中 worker 后清零且恢复从第 1 次重新计、根在两次事件之间 idle 但仍有运行中 worker 时继续巡检、idle 驻留/被中断槽位不计入实际运行数（占用 4 槽但仅 1 个运行仍提醒）、不补发陈旧提醒、`forget` 清理、`inject`/`followup` 抛错记日志且不消耗次数并在下一 tick 重试；隔离 headless+mock LLM E2E 已覆盖真实 DSH 首轮工具装配（Lead 31 个、worker 21 个工具；worker 使用独立 `a8-swarm-worker` persona 与精简工具集，两者均含 `team_task_*`）、非阻塞完成唤醒、idle 根 `followup` 巡检唤醒与原生 stopped 通知、用户中途追加新需求后新增 worker、在途 `send_message` 下一步消费、`interrupt_agent` 后 `send_message` 恢复、真实 Team 板 `create` → `claim` → `complete`、Goal Round 自动续行与模式 C 干净重开；不覆盖 live Desktop GUI 多会话、真实模型是否遵守事件循环/派单/Goal 规则、真实模型质量/成本/耗时、真实看门狗失败终态路径、工作树自动合并/清理（实验 worktree 仅在 opt-in + 现代 Git + danger-full-access 下验证，本机系统 Git 2.20.1 不兼容），也没有单独的 seeded/fork 用例（runtime 不按 source 过滤，覆盖的是 agent/created 全部来源）。**旧会话保留启动时的 preset revision，不能拿旧会话复测新提示词；必须新开 `a8-swarm` 会话。** 真实模型与 live GUI 端到端验收前不得宣称 persona、轻量派单、目标模式、独立验证按需与常驻看门狗已完成全量验收；真实 10 分钟无心跳中断、Goal Round 自动续行和 worker 间任务交接仍由 DSH 自身承担，当前只验证了运行时接线。首轮缺 `team_task_*` 或 Lead 又在主线做实现的回归证据见 [BUG 复盘](records/20261215-BUG-插件与治理-蜂群模式首轮未启用Team工具且Lead留在主线.md)；普通问答被过度拆成多 Agent Deep Research、Lead 亲自干活的反例见 [按需调度平衡 ADR](records/20261217-ADR-插件与治理-蜂群按需调度避免DeepResearch.md)。
   9. **仓库说明语义检索脚本（`skills/a8-workflow/scripts/repo_search.mjs`）**：`node --test plugins/a8-agent-mind/skills/a8-workflow/scripts/test_repo_search.mjs` 全绿（7 项，含 manifest 模型权威、死亡 PID 与超龄锁回收、释放只删自己持有的锁、回收哨兵存在时受超时约束且清除后可回收）；真实运行脚本时只在插件根 `.zvec-grep/` 建索引（`-g repos.md -g repos/**`，源文件 7 个），首次调用自动装 zg 并建索引；二次调用指纹未变不输出 `更新仓库说明索引` 直接查询；修改 `repos/` 下任一详情卡后调用输出 `sources changed` 并命中新增内容；`.zvec-grep/` 不进入 `git status`；`mind-rules.md <= 20,000 B`（当前 19420 B）且 `repos.md` 字样只出现 1 次。
- **第一现场日志路径**：`%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\harness_metrics.jsonl`、`%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\nightly_docs_sync_state.json`、`%USERPROFILE%\.gemini\antigravity\plugin_data\a8-agent-mind\herdr_runs.jsonl`、`plugins/a8-agent-mind/reviews/`、`logs/grok-proposals/`、`%USERPROFILE%\.dsh\profiles\<profile>\.plugin-manager\logs\`（DSH 安装与激活诊断）。

### D6：便携发布打包流水线实机验收（`scripts/release.mjs`）
- **前置条件**：D1 全部通过；退出运行中的 `a8-devtools.exe`（或传 `--restart`）；若 `explorer.exe` 锁定 `cowlink_overlay.dll` 或挂载进程锁定 `cowfs.exe`，脚本会自动热改名为 `<文件名>.old.<ts>` 避让并清理已释放的旧 `.old.*` 残留。
- **启动与探活**：先执行 `node scripts/release.mjs --dry-run` 核对计划步骤。
- **执行命令**：
  ```powershell
  .\release.bat --restart
  Get-Content dist\a8-devtools-v0.1.0-win-x64\SHA256SUMS.txt
  Get-FileHash dist\a8-devtools-v0.1.0-win-x64\a8-devtools.exe,dist\a8-devtools-v0.1.0-win-x64\cowfs.exe,dist\a8-devtools-v0.1.0-win-x64\cowlink_overlay.dll -Algorithm SHA256
  ```
- **真通过物理判据**：流水线依次通过 4 项静态门禁、前端生产构建、`cargo test --workspace` 与 `cargo build --release --workspace`；`dist/a8-devtools-v0.1.0-win-x64/` 及同名 `.zip` 完整包含 `a8-devtools.exe`、`cowfs.exe`、`cowlink_overlay.dll`、`SHA256SUMS.txt` 与 `scripts/` 驱动安装包；`Get-FileHash` 与 `SHA256SUMS.txt` 逐字节一致，且新版 `a8-devtools.exe` 正常拉起。
- **第一现场日志路径**：`dist/a8-devtools-v0.1.0-win-x64/SHA256SUMS.txt`、`target/release/`。

---

## 3. Mock 与本地环境盲区

| 本地环境 / Mock | 真实生产目标 | 本地环境测不到的盲区（上线/交付前必核） |
| :--- | :--- | :--- |
| **临时目录单测** (`unit_test.rs`) | **WinFsp / BindFlt 驱动 + Explorer 进程** | 并发句柄竞态、长路径 `\\?\` 与杀毒软件过滤驱动冲突、非管理员下 `CowFsBindService` 未就绪，以及 `explorer.exe` 受 15 个全局 `ShellIconOverlayIdentifiers` 槽位挤占导致角标不显示 |
| **本地静态路由单测** (`judge_router.py`) | **线上 Gemini Decisions API + Antigravity 宿主** | 真实 API 超时/网络抖动时的 Fail-Closed 退避表现、`hub_*.json` 多实例并发选活与 `language_server.exe` 拉起会话，以及插件经 `bindflt` 挂载到 `%USERPROFILE%\.gemini\config\plugins\a8-agent-mind\` 后的真实加载路径 |
| **普通浏览器直开 `:18765`** | **Antigravity 辅助侧栏 WebView（Sidecar）** | IDE 自定义协议（`plugin://`/`vscode-webview://`/`Origin: null`）对 ES Module 与 `crossorigin` 的拦截、宿主注入 `sidecar_sdk/preload.js` 桥接及 `X-Sidecar-Token` 鉴权链路 |
| **单台 Win11 开发机** | **多显示器 / 干净未装环境的目标 Windows** | 裸机未装 WinFsp/VC++ 运行库时 `install_driver.bat` 的 UAC 提权安装体验，以及多屏混合 DPI 缩放与不同任务栏布局下 `TaskbarSpeedBar` 的停靠坐标精度 |
