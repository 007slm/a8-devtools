# BUG：WinFsp 目录挂载点未登记 Mount Manager 导致 canonicalize/realpath 在 COW 工作区失效

- **日期**：2026-12-08
- **状态**：已落地（当时有效）
- **域**：platform-and-storage.md
- **取代**：无

---

## 1. 问题与目标

- **要解决的问题**：会话 `session-cb95a9ff`（工作区 `E:\ncode`）里，DSH 的文件读写在 COW 工作区 `E:\ncode-ast` 上全部失败，报 `cannot resolve "E:\ncode-ast\AGENTS.md": UNKNOWN: unknown error, realpath`；同一路径下 PowerShell、Node 普通 `readFileSync` 与 `cowfs link --direct`（纯 bindflt 视图）都完全正常。
- **设计目标**：不从消费方（DSH / Node / Go / Java）各自绕开，而是在文件系统层把卷身份补齐，让所有走 `canonicalize` 的工具在 COW 工作区内一致可用；同时不破坏 Copy-Up、Whiteout 与 `bindflt` 透明直通的既有语义。

## 2. 核心设计与结论

1. **实测定位（错误码级）**：
   - `GetFinalPathNameByHandleW` 在 COW 路径上返回 `ERROR_UNRECOGNIZED_VOLUME(1005)`，在普通 NTFS 路径上正常；
   - `GetVolumePathNameW` 对 COW 路径返回 `\\?\GLOBALROOT\Device\Volume{GUID}\`，`mountvol` 里查不到该卷的目录挂载点 —— 卷不在 Mount Manager；
   - `fs.realpathSync`（纯 JS 逐级解析）可用、`fs.realpathSync.native`（走 Win32 API）失败 —— 不是文件系统不可访问，而是该卷没有 DOS 名字。
2. **根因（WinFsp 源码依据）**：普通 `C:\...` 目录挂载点只走 `FspMountSet_Directory` 建一个指向卷设备的 junction，卷从未登记 Mount Manager；只有 `\\.\C:\...` 形式才匹配 `FspPathIsMountmgrMountPoint`，进入 `FspMountSet_MountmgrDirectory`：`FspFsctlMakeMountdev` + `FspMountmgrNotifyCreateDirectory`。用户态登记 Mount Manager 需要管理员权限，WinFsp 为此提供内核代办开关 `MountUseMountmgrFromFSD`（`FspVolumeUseMountmgr` 会二次校验该注册表值）。bindflt 那层对此完全透明，问题出在它背后的 WinFsp 卷。
3. **修复落地**：
   - 新增 `modules/cowfs/src/winfsp_fs/mountmgr.rs`：把挂载点改写成 `\\.\C:\...`（含盘符绝对路径守卫）、读取/写入 `HKLM\SOFTWARE\WOW6432Node\WinFsp\MountUseMountmgrFromFSD`、提供 `ensure_ready` 前置检查；
   - `winfsp_fs/host.rs` 统一走该挂载点；`cowfs service-setup` 一次性写入开关；`cowfs link` 在服务就绪后前置拦截（缺失时直接报错并提示运行 `service-setup`，绝不静默退回 junction 挂载）；`cowfs doctor` 第 4 项展示状态；
   - `winfsp_fs/context.rs` 的 `open` / `create` 用 `set_normalized_name` 上报打开时使用的名字，避免 WinFsp 把卷内名字按大写版本返回，`canonicalize` 才能保住原始大小写。
4. **结论**：COW 工作区的读写语义不变（Copy-Up 后源文件字节不变、差异层落盘），额外补齐卷的 DOS 名字，`canonicalize` 返回内部 WinFsp 挂载目录（`%LOCALAPPDATA%\cowlink\mounts\<hash>\...`）内的绝对路径；`E:\<ws>` 自身仍是 bindflt 直通的普通目录、零 `ReparsePoint`。

## 3. 当时验证范围

- **编译与门禁**：`cargo check --workspace`、`cargo test --workspace` 全绿（cowfs 单测 7 项 + `winfsp_test` 1 项含新增 canonicalize 断言 + devtools 27 项）；`check_swallowed_exceptions.mjs`、`check_workspace_hygiene.mjs`、`check_work_records.mjs`、`check_plugin_agent.py` 4 项全 `[PASS]`。
- **实机（D2）**：临时 COW 工作区连续 10 次 `link` / `unlink`，`fs.realpathSync.native` 10/10 返回内部挂载目录路径；挂载点内写文件后源文件字节不变、`.cowdiff/<hash>/diff/` 落盘；DSH `read` 工具读取挂载内文件成功；另做 6 次同目标重挂 + 4 个新目标挂载，`GetFinalPathNameByHandleW` 在挂载后 0s / 2s / 5s / 10s 均返回 `\\.\` 挂载目录路径。
- **部署后**：`E:\ncode-ast`（源 `E:\ncode`）重挂新二进制，`fs.realpathSync.native` 与 DSH `read` 均通过。
- **遗留观察（待确认）**：在替换二进制、多会话并发重挂的过渡窗口里，曾观察到个别挂载在 1~2 秒后丢失 canonicalize 能力，随后 10 次连续重挂与 6 次 remount 均未复现；若再现需开 WinFsp debug log 抓 `FspFsctlUseMountmgr` 返回码。
- **未覆盖**：干净未装 WinFsp 的目标机、多工作区并发压力、ProjFS 迁移可行性。

## 4. 对常青文档的影响

- `docs/evergreen/platform-and-storage.md` 新增 §2.3「WinFsp 挂载点必须登记 Mount Manager（canonicalize 不变量）」并回链本记录；
- `docs/verify.md` D2 前置条件补充一次性 `cowfs service-setup` 开关要求，判据新增第 5 条（`cowfs doctor` 状态 + `canonicalize` 断言）；
- `docs/glossary.md` 新增「Mount Manager（挂载管理器）」「canonicalize / 真实路径规范化」两条术语；
- `AGENTS.md` 红线新增「Mount Manager 挂载点不变量」；
- **部署要求**：已存在的 COW 工作区必须 `cowfs unlink` + `cowfs link` 一次，才会切到新的 `\\.\` 挂载形式。
