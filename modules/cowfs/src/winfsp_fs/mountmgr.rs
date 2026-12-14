use std::ffi::OsString;
use std::io;
use std::path::Path;
use winfsp::{FspError, Result};

const FSD_MOUNTMGR_VALUE: &str = "MountUseMountmgrFromFSD";

/// 把用户可见的挂载目录改写成 WinFsp 的 Mount Manager 挂载点形式（`\\.\C:\...`）。
///
/// 只有这种形式才会走 `FspMountSet_MountmgrDirectory`：先建目录联接（junction），
/// 再把卷登记进 Mount Manager。普通 `C:\...` 形式只建 junction，卷在 Mount Manager
/// 里不存在，导致 `GetFinalPathNameByHandleW` 在该卷上返回
/// `ERROR_UNRECOGNIZED_VOLUME`，进而让 `std::fs::canonicalize`、
/// `fs.realpathSync.native`、Go `EvalSymlinks`、Java `toRealPath` 以及依赖它们的
/// 文件工具（如 DSH 的读写工具）在 COW 工作区内全部失败。
pub fn mount_point(target: &Path) -> Result<OsString> {
    let text = target.to_string_lossy();
    let bytes = text.as_bytes();
    let drive_absolute = bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && (bytes[2] == b'\\' || bytes[2] == b'/');

    if !drive_absolute {
        return Err(FspError::from(io::Error::new(
            io::ErrorKind::InvalidInput,
            format!(
                "WinFsp 挂载点必须是盘符绝对路径（Mount Manager 只接受 \\.\\C:\\...）: {}",
                target.display()
            ),
        )));
    }

    let mut mount_point = OsString::from(r"\\.\");
    mount_point.push(text.as_ref());
    Ok(mount_point)
}

/// 内核 FSD 代办 Mount Manager 注册的开关是否已开启。
///
/// 用户态登记 Mount Manager 挂载点需要管理员权限；开启该开关后由 FSD 在内核侧完成，
/// 普通用户挂载的 COW 卷才能拿到 DOS 名字。开关关闭时挂载会以
/// `STATUS_ACCESS_DENIED` 失败，所以 `cowfs link` 与 `cowfs doctor` 都要先读它。
#[cfg(windows)]
pub fn fsd_mountmgr_enabled() -> bool {
    use windows::core::w;
    use windows::Win32::System::Registry::{RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD};

    let mut value: u32 = 0;
    let mut size = std::mem::size_of::<u32>() as u32;
    let status = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            w!("SOFTWARE\\WOW6432Node\\WinFsp"),
            w!("MountUseMountmgrFromFSD"),
            RRF_RT_REG_DWORD,
            None,
            Some(&mut value as *mut u32 as *mut _),
            Some(&mut size),
        )
    };

    status.is_ok() && value == 1
}

#[cfg(not(windows))]
pub fn fsd_mountmgr_enabled() -> bool {
    false
}

/// 开启内核 FSD 代办 Mount Manager 注册（需要管理员权限，由 `cowfs service-setup` 调用）。
#[cfg(windows)]
pub fn enable_fsd_mountmgr() -> std::result::Result<(), String> {
    use windows::core::w;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegSetValueExW, HKEY, HKEY_LOCAL_MACHINE, KEY_SET_VALUE,
        REG_DWORD, REG_OPTION_NON_VOLATILE,
    };

    unsafe {
        let mut key = HKEY::default();
        let status = RegCreateKeyExW(
            HKEY_LOCAL_MACHINE,
            w!("SOFTWARE\\WOW6432Node\\WinFsp"),
            None,
            w!(""),
            REG_OPTION_NON_VOLATILE,
            KEY_SET_VALUE,
            None,
            &mut key,
            None,
        );
        if status.is_err() {
            return Err(format!(
                "无法打开 WinFsp 设置注册表项（需要管理员权限）: 错误码 {}",
                status.0
            ));
        }

        let value: u32 = 1;
        let status = RegSetValueExW(
            key,
            w!("MountUseMountmgrFromFSD"),
            None,
            REG_DWORD,
            Some(&value.to_le_bytes()),
        );
        let _ = RegCloseKey(key);

        if status.is_err() {
            return Err(format!(
                "写入 {} = 1 失败: 错误码 {}",
                FSD_MOUNTMGR_VALUE, status.0
            ));
        }
    }

    Ok(())
}

#[cfg(not(windows))]
pub fn enable_fsd_mountmgr() -> std::result::Result<(), String> {
    Err("仅支持 Windows".to_string())
}

/// `cowfs link` 前置检查：未开启时给出可执行的修复指令，而不是让挂载抛出 NTSTATUS。
pub fn ensure_ready() -> std::result::Result<(), String> {
    if fsd_mountmgr_enabled() {
        return Ok(());
    }

    Err(format!(
        "WinFsp Mount Manager 注册尚未启用（{} 未设为 1）。\
         不启用时 COW 卷在 Mount Manager 里不存在，GetFinalPathNameByHandleW / \
         canonicalize / realpath 在挂载点内会失败。\
         请以管理员身份运行一次: cowfs service-setup",
        FSD_MOUNTMGR_VALUE
    ))
}
