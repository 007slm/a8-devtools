#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod agent_mind;
mod brain_wiki;
mod diag;
mod drift_log;
mod hotkey;
mod net_speed;
mod screen_alert;
mod settings;
mod shot;
mod sidecar;
mod taskbar_window;

use cowfs::config::WorkspaceMeta;
use cowfs::doctor::SystemDoctor;
use net_speed::{NetSpeedDto, NetSpeedMonitor};
use screen_alert::{ScreenAlertManager, ScreenAlertStatusDto};
use taskbar_window::TaskbarSpeedBar;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Serialize, Deserialize, Clone)]
pub struct ChangeItemDto {
    pub rel_path: String,
    pub change_type: String,
    pub size_bytes: u64,
    pub size_kb: f64,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct WorkspaceCardDto {
    pub name: String,
    pub target_path: String,
    pub source_path: String,
    pub diff_path: String,
    pub mode: String,
    pub is_alive: bool,
    pub pid: Option<u32>,
    pub modified_count: usize,
    pub added_count: usize,
    pub deleted_count: usize,
    pub total_diff_kb: f64,
    pub changes: Vec<ChangeItemDto>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct SystemStatusDto {
    pub winfsp_driver_running: bool,
    pub bindflt_service_running: bool,
    pub is_admin: bool,
    pub total_workspaces: usize,
    pub active_workspaces: usize,
    pub total_diff_bytes: u64,
    pub saved_disk_bytes: u64,
}

fn find_cowfs_binary() -> PathBuf {
    if let Ok(mut exe) = std::env::current_exe() {
        exe.pop();
        for name in ["cowfs.exe", "cowlink.exe"] {
            let candidate = exe.join(name);
            if candidate.exists() {
                return candidate;
            }
        }
    }
    for rel in [
        "target/release/cowfs.exe",
        "target/debug/cowfs.exe",
        "target/release/cowlink.exe",
        "target/debug/cowlink.exe",
        "cowfs.exe",
        "cowlink.exe",
    ] {
        let p = PathBuf::from(rel);
        if p.exists() {
            return p;
        }
    }
    PathBuf::from("cowfs.exe")
}

fn clean_path_for_explorer(path: &Path) -> PathBuf {
    let s = path.to_string_lossy();
    let stripped = if s.starts_with(r"\\?\") {
        &s[4..]
    } else {
        &s
    };
    PathBuf::from(stripped)
}

#[cfg(windows)]
pub(crate) fn open_in_explorer_native(path: &Path) {
    let clean = clean_path_for_explorer(path);
    let target = if clean.exists() {
        clean
    } else if let Some(parent) = clean.parent() {
        if parent.exists() {
            parent.to_path_buf()
        } else {
            clean
        }
    } else {
        clean
    };

    let _ = std::process::Command::new("explorer")
        .arg(&target)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
}

#[cfg(not(windows))]
pub(crate) fn open_in_explorer_native(path: &Path) {
    let clean = clean_path_for_explorer(path);
    let _ = std::process::Command::new("xdg-open").arg(&clean).spawn();
}

#[cfg(windows)]
fn locate_in_explorer_native(path: &Path) {
    let clean = clean_path_for_explorer(path);
    let arg = if clean.exists() {
        format!("/select,\"{}\"", clean.display())
    } else if let Some(parent) = clean.parent() {
        if parent.exists() {
            format!("/select,\"{}\"", parent.display())
        } else {
            clean.display().to_string()
        }
    } else {
        clean.display().to_string()
    };

    let _ = std::process::Command::new("explorer")
        .arg(&arg)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
}

#[cfg(not(windows))]
fn locate_in_explorer_native(path: &Path) {
    let clean = clean_path_for_explorer(path);
    let _ = std::process::Command::new("xdg-open").arg(&clean).spawn();
}

#[cfg(windows)]
fn terminate_process_by_pid(pid: u32) {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{OpenProcess, TerminateProcess, PROCESS_TERMINATE};
    unsafe {
        if let Ok(handle) = OpenProcess(PROCESS_TERMINATE, false, pid) {
            if !handle.is_invalid() {
                let _ = TerminateProcess(handle, 0);
                let _ = CloseHandle(handle);
            }
        }
    }
}

#[cfg(not(windows))]
fn terminate_process_by_pid(_pid: u32) {}

#[cfg(windows)]
struct SingleInstanceGuard(windows::Win32::Foundation::HANDLE);

#[cfg(windows)]
impl Drop for SingleInstanceGuard {
    fn drop(&mut self) {
        if !self.0.is_invalid() {
            unsafe {
                let _ = windows::Win32::Foundation::CloseHandle(self.0);
            }
        }
    }
}

#[cfg(not(windows))]
struct SingleInstanceGuard;

#[cfg(windows)]
fn current_desktop_mutex_name() -> String {
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::StationsAndDesktops::{
        GetThreadDesktop, GetUserObjectInformationW, UOI_NAME,
    };
    use windows::Win32::System::Threading::GetCurrentThreadId;

    unsafe {
        if let Ok(desk) = GetThreadDesktop(GetCurrentThreadId()) {
            let mut buf = [0u16; 128];
            let mut needed = 0u32;
            let buf_bytes = (buf.len() * std::mem::size_of::<u16>()) as u32;
            if GetUserObjectInformationW(
                HANDLE(desk.0),
                UOI_NAME,
                Some(buf.as_mut_ptr() as *mut _),
                buf_bytes,
                Some(&mut needed),
            )
            .is_ok()
                && needed >= 2
            {
                let len = ((needed as usize) / 2).saturating_sub(1).min(buf.len());
                let raw = String::from_utf16_lossy(&buf[..len]);
                let sanitized: String = raw
                    .chars()
                    .map(|c| {
                        if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                            c
                        } else {
                            '_'
                        }
                    })
                    .collect();
                if !sanitized.is_empty() {
                    return format!("Local\\A8DevTools_SingleInstance_Mutex_{}", sanitized);
                }
            }
        }
    }
    "Local\\A8DevTools_SingleInstance_Mutex".to_string()
}

#[cfg(not(windows))]
fn current_desktop_mutex_name() -> String {
    "Local\\A8DevTools_SingleInstance_Mutex".to_string()
}

#[cfg(windows)]
fn try_acquire_single_instance(mutex_name: &str) -> Option<SingleInstanceGuard> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{
        CloseHandle, GetLastError, ERROR_ACCESS_DENIED, ERROR_ALREADY_EXISTS,
    };
    use windows::Win32::System::Threading::CreateMutexW;

    let wide: Vec<u16> = mutex_name.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        match CreateMutexW(None, false, PCWSTR(wide.as_ptr())) {
            Ok(handle) => {
                if GetLastError() == ERROR_ALREADY_EXISTS {
                    let _ = CloseHandle(handle);
                    None
                } else {
                    Some(SingleInstanceGuard(handle))
                }
            }
            Err(e) => {
                if e.code() == ERROR_ACCESS_DENIED.to_hresult() {
                    None
                } else {
                    None
                }
            }
        }
    }
}

#[cfg(not(windows))]
fn try_acquire_single_instance(_mutex_name: &str) -> Option<SingleInstanceGuard> {
    Some(SingleInstanceGuard)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum WindowToggleAction {
    ShowAndFocus,
    Hide,
}

fn decide_toggle_window_action(is_visible: bool, is_minimized: bool) -> WindowToggleAction {
    if is_visible && !is_minimized {
        WindowToggleAction::Hide
    } else {
        WindowToggleAction::ShowAndFocus
    }
}

#[cfg(windows)]
fn force_bring_window_to_front(window: &tauri::WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Gdi::{MonitorFromWindow, MONITOR_DEFAULTTONULL};
    use windows::Win32::UI::WindowsAndMessaging::{
        BringWindowToTop, IsIconic, SetForegroundWindow, SetWindowPos, ShowWindow, HWND_NOTOPMOST,
        HWND_TOPMOST, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW, SW_RESTORE, SW_SHOW,
    };

    let Ok(raw_hwnd) = window.hwnd() else {
        return;
    };
    let hwnd = HWND(raw_hwnd.0);

    unsafe {
        if IsIconic(hwnd).as_bool() {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        } else {
            let _ = ShowWindow(hwnd, SW_SHOW);
        }

        if MonitorFromWindow(hwnd, MONITOR_DEFAULTTONULL).is_invalid() {
            let _ = window.center();
        }

        let _ = BringWindowToTop(hwnd);
        if !SetForegroundWindow(hwnd).as_bool() {
            // Windows 前台锁拦住跨进程激活时，用短暂置顶再复位把窗口推至顶层
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_TOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            );
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_NOTOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            );
            let _ = SetForegroundWindow(hwnd);
        }
    }
}

#[cfg(windows)]
fn foreground_signature() -> String {
    use windows::Win32::UI::WindowsAndMessaging::{GetClassNameW, GetForegroundWindow};

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_invalid() {
            return String::from("none");
        }
        let mut class_buf = [0u16; 128];
        let class_len = GetClassNameW(hwnd, &mut class_buf) as usize;
        if class_len == 0 {
            return format!("hwnd:{:?}", hwnd.0);
        }
        String::from_utf16_lossy(&class_buf[..class_len])
    }
}

#[cfg(not(windows))]
fn foreground_signature() -> String {
    String::from("n/a")
}

pub(crate) fn show_and_focus_main_window(app: &tauri::AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(window) = handle.get_webview_window("main") else {
            return;
        };
        diag::event("main", "show+focus");
        if window.is_minimized().unwrap_or(false) {
            let _ = window.unminimize();
        }
        let _ = window.show();
        let _ = window.unminimize();
        #[cfg(windows)]
        force_bring_window_to_front(&window);
        let _ = window.set_focus();
    });
}

pub(crate) fn toggle_main_window(app: &tauri::AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(window) = handle.get_webview_window("main") else {
            return;
        };
        let is_visible = window.is_visible().unwrap_or(false);
        let is_minimized = window.is_minimized().unwrap_or(false);
        match decide_toggle_window_action(is_visible, is_minimized) {
            WindowToggleAction::Hide => {
                diag::event("main", "hide");
                let _ = window.hide();
            }
            WindowToggleAction::ShowAndFocus => {
                diag::event("main", "show+focus");
                if is_minimized {
                    let _ = window.unminimize();
                }
                let _ = window.show();
                let _ = window.unminimize();
                #[cfg(windows)]
                force_bring_window_to_front(&window);
                let _ = window.set_focus();
            }
        }
    });
}

#[cfg(windows)]
mod wake_receiver {
    use super::show_and_focus_main_window;
    use std::sync::atomic::{AtomicIsize, Ordering};
    use std::sync::{Arc, OnceLock};
    use windows::core::{w, PCWSTR};
    use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::WindowsAndMessaging::{
        AllowSetForegroundWindow, ChangeWindowMessageFilterEx, CreateWindowExW, DefWindowProcW,
        DestroyWindow, DispatchMessageW, FindWindowExW, FindWindowW, GetMessageW, IsIconic,
        PostMessageW, PostQuitMessage, RegisterClassExW, SendMessageTimeoutW, SetForegroundWindow,
        ShowWindow, TranslateMessage, ASFW_ANY, HWND_MESSAGE, MSG, MSGFLT_ALLOW, SMTO_ABORTIFHUNG,
        SMTO_BLOCK, SW_RESTORE, SW_SHOW, WINDOW_EX_STYLE, WINDOW_STYLE, WM_APP, WM_CLOSE,
        WM_DESTROY, WNDCLASSEXW,
    };

    const WAKE_CLASS_NAME: PCWSTR = w!("A8DevToolsWakeReceiver");
    const WM_APP_WAKE_MAIN: u32 = WM_APP + 101;
    const WAKE_ACK: usize = 0xA801;

    static WAKE_TAURI_APP: OnceLock<tauri::AppHandle> = OnceLock::new();

    pub struct WakeReceiver {
        hwnd: Arc<AtomicIsize>,
    }

    impl WakeReceiver {
        pub fn start(app_handle: tauri::AppHandle) -> Self {
            let _ = WAKE_TAURI_APP.set(app_handle);
            let hwnd_holder = Arc::new(AtomicIsize::new(0));
            let holder_clone = hwnd_holder.clone();

            std::thread::spawn(move || {
                run_message_loop(holder_clone);
            });

            Self { hwnd: hwnd_holder }
        }

        pub fn shutdown(&self) {
            let raw = self.hwnd.swap(0, Ordering::SeqCst);
            if raw != 0 {
                unsafe {
                    let _ = PostMessageW(
                        Some(HWND(raw as *mut _)),
                        WM_CLOSE,
                        WPARAM(0),
                        LPARAM(0),
                    );
                }
            }
        }
    }

    impl Drop for WakeReceiver {
        fn drop(&mut self) {
            self.shutdown();
        }
    }

    fn run_message_loop(hwnd_holder: Arc<AtomicIsize>) {
        unsafe {
            let hinstance: HINSTANCE = GetModuleHandleW(None).unwrap_or_default().into();
            let wnd_class = WNDCLASSEXW {
                cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
                lpfnWndProc: Some(wake_wnd_proc),
                hInstance: hinstance,
                lpszClassName: WAKE_CLASS_NAME,
                ..Default::default()
            };
            let _ = RegisterClassExW(&wnd_class);

            // HWND_MESSAGE 独立于桌面与 Shell_TrayWnd，explorer.exe 重启不会连带销毁唤醒通道
            let Ok(hwnd) = CreateWindowExW(
                WINDOW_EX_STYLE(0),
                WAKE_CLASS_NAME,
                w!("a8-devtools-wake"),
                WINDOW_STYLE(0),
                0,
                0,
                0,
                0,
                Some(HWND_MESSAGE),
                None,
                Some(hinstance),
                None,
            ) else {
                return;
            };

            let _ = ChangeWindowMessageFilterEx(hwnd, WM_APP_WAKE_MAIN, MSGFLT_ALLOW, None);
            hwnd_holder.store(hwnd.0 as isize, Ordering::SeqCst);

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            hwnd_holder.store(0, Ordering::SeqCst);
        }
    }

    unsafe extern "system" fn wake_wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_APP_WAKE_MAIN => {
                if let Some(app) = WAKE_TAURI_APP.get() {
                    show_and_focus_main_window(app);
                }
                LRESULT(WAKE_ACK as isize)
            }
            WM_CLOSE => {
                unsafe {
                    let _ = DestroyWindow(hwnd);
                }
                LRESULT(0)
            }
            WM_DESTROY => {
                unsafe {
                    PostQuitMessage(0);
                }
                LRESULT(0)
            }
            _ => unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
    }

    pub fn activate_existing_instance() -> bool {
        unsafe {
            let _ = AllowSetForegroundWindow(ASFW_ANY);

            for attempt in 0..4 {
                if let Ok(wake_hwnd) =
                    FindWindowExW(Some(HWND_MESSAGE), None, WAKE_CLASS_NAME, PCWSTR::null())
                {
                    if !wake_hwnd.is_invalid() {
                        let mut result: usize = 0;
                        let sent = SendMessageTimeoutW(
                            wake_hwnd,
                            WM_APP_WAKE_MAIN,
                            WPARAM(0),
                            LPARAM(0),
                            SMTO_ABORTIFHUNG | SMTO_BLOCK,
                            1500,
                            Some(&mut result),
                        );
                        if sent.0 != 0 && result == WAKE_ACK {
                            return true;
                        }
                    }
                }
                if attempt < 3 {
                    std::thread::sleep(std::time::Duration::from_millis(120));
                }
            }

            if let Ok(main_hwnd) = FindWindowW(None, w!("a8-devtools 开发者工作台")) {
                if !main_hwnd.is_invalid() {
                    if IsIconic(main_hwnd).as_bool() {
                        let _ = ShowWindow(main_hwnd, SW_RESTORE);
                    } else {
                        let _ = ShowWindow(main_hwnd, SW_SHOW);
                    }
                    let _ = SetForegroundWindow(main_hwnd);
                    return true;
                }
            }
        }
        false
    }
}

#[cfg(windows)]
fn activate_existing_instance() {
    let _ = wake_receiver::activate_existing_instance();
}

#[cfg(not(windows))]
fn activate_existing_instance() {}

fn spawn_cowfs_mount(
    bin: &Path,
    source: &Path,
    target: &Path,
    direct: bool,
) -> std::io::Result<std::process::Child> {
    let mut cmd = std::process::Command::new(bin);
    cmd.arg("link")
        .arg(source)
        .arg(target);
    if direct {
        cmd.arg("--direct");
    }
    cmd.stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn()
}

// ---------------- Tauri 2.0 Commands ----------------

#[tauri::command]
fn get_workspaces() -> Vec<WorkspaceCardDto> {
    let metas = WorkspaceMeta::list_all();
    let mut cards = Vec::new();

    for meta in metas {
        let is_alive = meta.is_alive();
        let target_str = meta.target_dir.to_string_lossy().to_string();
        let source_str = meta.source_dir.to_string_lossy().to_string();
        let diff_str = meta.diff_dir.to_string_lossy().to_string();

        let name = meta
            .target_dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("workspace")
            .to_string();

        let stats = meta.compute_diff_stats();
        let diff_kb = stats.total_bytes as f64 / 1024.0;

        let changes = stats
            .changes
            .into_iter()
            .map(|c| ChangeItemDto {
                rel_path: c.rel_path,
                change_type: c.change_type,
                size_bytes: c.size_bytes,
                size_kb: c.size_bytes as f64 / 1024.0,
            })
            .collect();

        cards.push(WorkspaceCardDto {
            name,
            target_path: target_str,
            source_path: source_str,
            diff_path: diff_str,
            mode: meta.mode,
            is_alive,
            pid: meta.pid,
            modified_count: stats.modified_count,
            added_count: stats.added_count,
            deleted_count: stats.deleted_count,
            total_diff_kb: diff_kb,
            changes,
        });
    }

    cards
}

fn compute_source_size_bounded(root: &Path) -> u64 {
    fn walk(dir: &Path, total: &mut u64, count: &mut usize) {
        if *count >= 25_000 {
            return;
        }
        let Ok(entries) = std::fs::read_dir(dir) else {
            return;
        };
        for entry in entries.flatten() {
            if *count >= 25_000 {
                break;
            }
            let name = entry.file_name();
            if name == ".cowdiff" {
                continue;
            }
            *count += 1;
            let Ok(meta) = entry.metadata() else {
                continue;
            };
            if meta.is_dir() {
                walk(&entry.path(), total, count);
            } else {
                *total += meta.len();
            }
        }
    }
    let mut total = 0u64;
    let mut count = 0usize;
    walk(root, &mut total, &mut count);
    total
}

#[tauri::command]
fn get_system_status() -> SystemStatusDto {
    let doctor = SystemDoctor::diagnose();
    let metas = WorkspaceMeta::list_all();
    let total_workspaces = metas.len();
    let mut active_workspaces = 0;
    let mut total_diff_bytes = 0;
    let mut saved_disk_bytes = 0;

    for m in &metas {
        let alive = m.is_alive();
        let st = m.compute_diff_stats();
        total_diff_bytes += st.total_bytes;
        if alive {
            active_workspaces += 1;
            let src_bytes = compute_source_size_bounded(&m.source_dir);
            saved_disk_bytes += src_bytes.saturating_sub(st.total_bytes);
        }
    }

    SystemStatusDto {
        winfsp_driver_running: doctor.winfsp_driver_running,
        bindflt_service_running: doctor.bindflt_service_running,
        is_admin: doctor.is_admin,
        total_workspaces,
        active_workspaces,
        total_diff_bytes,
        saved_disk_bytes,
    }
}

#[tauri::command]
fn setup_kernel_environment() -> Result<String, String> {
    let cowfs_bin = find_cowfs_binary();
    cowfs::bindflt::ensure_service_installed_and_running(&cowfs_bin)?;
    Ok("内核服务 (CowFsBindService & WinFsp) 已安装并启动就绪！".to_string())
}

#[tauri::command]
fn create_workspace(source: String, target: String, direct: Option<bool>) -> Result<String, String> {
    let src = PathBuf::from(source.trim());
    let tgt = cowfs::bindflt::strip_unc_prefix(Path::new(target.trim()));
    let is_direct = direct.unwrap_or(false);

    if !src.exists() || !src.is_dir() {
        return Err("基础源目录不存在或不是一个有效目录！".to_string());
    }
    if target.trim().is_empty() {
        return Err("目标虚拟工作区路径不能为空！".to_string());
    }

    let cowfs_bin = find_cowfs_binary();
    if !cowfs_bin.exists() {
        return Err(format!("未找到 cowfs 驱动可执行文件: {}", cowfs_bin.display()));
    }

    cowfs::bindflt::ensure_service_installed_and_running(&cowfs_bin)?;
    if !is_direct {
        let doctor = SystemDoctor::diagnose();
        if !doctor.winfsp_driver_running {
            return Err("WinFsp 内核驱动未启动，请确认 WinFsp 服务状态！".to_string());
        }
    }

    match spawn_cowfs_mount(&cowfs_bin, &src, &tgt, is_direct) {
        Ok(mut child) => {
            let pid = child.id();
            std::thread::sleep(Duration::from_millis(500));
            if let Ok(Some(status)) = child.try_wait() {
                return Err(format!("内核挂载进程提前退出 (code: {:?})，请检查目标目录是否非空或内核服务状态。", status.code()));
            }
            if let Ok(mut meta) = WorkspaceMeta::load_global(&tgt) {
                meta.pid = Some(pid);
                meta.active = true;
                let _ = meta.save_both();
            }
            Ok(format!("内核工作区已成功挂载 (PID: {})", pid))
        }
        Err(e) => Err(format!("启动内核挂载进程失败: {}", e)),
    }
}

#[tauri::command]
fn unlink_workspace(target: String) -> Result<String, String> {
    let tgt = cowfs::bindflt::strip_unc_prefix(Path::new(target.trim()));
    let _ = cowfs::bindflt::client_unbind(&tgt);

    if let Ok(mut meta) = WorkspaceMeta::load_global(&tgt) {
        if let Some(pid) = meta.pid {
            terminate_process_by_pid(pid);
        }

        std::thread::sleep(Duration::from_millis(150));

        let internal_mount = WorkspaceMeta::internal_mount_dir(&tgt);
        if internal_mount.exists() || cowfs::bindflt::has_reparse_point(&internal_mount) {
            let _ = std::fs::remove_dir(&internal_mount);
        }
        if tgt.exists() {
            let _ = std::fs::remove_dir(&tgt);
        }

        meta.active = false;
        meta.pid = None;
        let _ = meta.save_both();
    } else if tgt.exists() {
        let _ = std::fs::remove_dir(&tgt);
    }

    Ok("工作区已断开内核绑定，驱动已卸载，增量数据已持久化。".to_string())
}

#[tauri::command]
fn resume_workspace(target: String) -> Result<String, String> {
    let tgt = cowfs::bindflt::strip_unc_prefix(Path::new(target.trim()));
    let meta = WorkspaceMeta::load_global(&tgt)
        .map_err(|e| format!("加载工作区元数据失败: {}", e))?;

    let is_direct = meta.mode == "direct_mirror";
    let cowfs_bin = find_cowfs_binary();
    cowfs::bindflt::ensure_service_installed_and_running(&cowfs_bin)?;
    if !is_direct && !SystemDoctor::diagnose().winfsp_driver_running {
        return Err("WinFsp 内核驱动未启动，无法恢复写时复制挂载！".to_string());
    }

    let mut child = spawn_cowfs_mount(&cowfs_bin, &meta.source_dir, &tgt, is_direct)
        .map_err(|e| format!("启动挂载服务失败: {}", e))?;

    let pid = child.id();
    std::thread::sleep(Duration::from_millis(500));

    if let Ok(Some(status)) = child.try_wait() {
        return Err(format!("恢复挂载失败，内核进程退出 (code: {:?})", status.code()));
    }

    if let Ok(mut m) = WorkspaceMeta::load_global(&tgt) {
        m.pid = Some(pid);
        m.active = true;
        let _ = m.save_both();
    }

    Ok("虚拟工作区已通过内核驱动重新挂载！".to_string())
}

#[tauri::command]
fn delete_workspace(target: String) -> Result<String, String> {
    let tgt = cowfs::bindflt::strip_unc_prefix(Path::new(target.trim()));
    let _ = cowfs::bindflt::client_unbind(&tgt);

    if let Ok(meta) = WorkspaceMeta::load_global(&tgt) {
        if let Some(pid) = meta.pid {
            terminate_process_by_pid(pid);
        }
        std::thread::sleep(Duration::from_millis(150));
        let internal_mount = WorkspaceMeta::internal_mount_dir(&tgt);
        if internal_mount.exists() || cowfs::bindflt::has_reparse_point(&internal_mount) {
            let _ = std::fs::remove_dir(&internal_mount);
        }
    }
    if tgt.exists() {
        let _ = std::fs::remove_dir(&tgt);
    }

    WorkspaceMeta::delete_global(&tgt, true)
        .map_err(|e| format!("清除工作区数据失败: {}", e))?;

    Ok("已彻底清除工作区元数据与物理差异层。".to_string())
}

#[tauri::command]
fn open_explorer(path: String) -> Result<(), String> {
    open_in_explorer_native(Path::new(&path));
    Ok(())
}

#[tauri::command]
fn locate_in_explorer(path: String) -> Result<(), String> {
    locate_in_explorer_native(Path::new(&path));
    Ok(())
}

#[tauri::command]
fn open_global_dir() -> Result<(), String> {
    open_in_explorer_native(&WorkspaceMeta::global_root());
    Ok(())
}

#[tauri::command]
fn scan_and_import_source(source: String) -> Result<usize, String> {
    let src = PathBuf::from(source.trim());
    if !src.exists() || !src.is_dir() {
        return Err("指定的源目录不存在或不是有效文件夹".to_string());
    }
    let discovered = WorkspaceMeta::scan_source_cowdiff(&src);
    Ok(discovered.len())
}

#[tauri::command]
fn pick_folder() -> Result<Option<String>, String> {
    let folder = rfd::FileDialog::new().pick_folder();
    Ok(folder.map(|p| p.to_string_lossy().to_string()))
}

// ---------------- 预留开发者工具模块：Hosts 维护 ----------------

fn get_hosts_path() -> PathBuf {
    #[cfg(windows)]
    {
        let system_root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".to_string());
        PathBuf::from(system_root).join("System32\\drivers\\etc\\hosts")
    }
    #[cfg(not(windows))]
    {
        PathBuf::from("/etc/hosts")
    }
}

#[tauri::command]
fn get_hosts_content() -> Result<String, String> {
    let path = get_hosts_path();
    std::fs::read_to_string(&path).map_err(|e| format!("读取 hosts 文件失败: {}", e))
}

#[tauri::command]
fn save_hosts_content(content: String) -> Result<(), String> {
    let path = get_hosts_path();
    std::fs::write(&path, content).map_err(|e| format!("写入 hosts 文件失败（需要管理员权限）: {}", e))
}

#[tauri::command]
fn get_net_speed(state: tauri::State<'_, Arc<NetSpeedMonitor>>) -> Result<NetSpeedDto, String> {
    Ok(state.get_current())
}

#[tauri::command]
fn get_app_settings(
    state: tauri::State<'_, Arc<parking_lot::RwLock<settings::AppSettings>>>,
) -> Result<settings::AppSettings, String> {
    Ok(state.read().clone())
}

#[tauri::command]
fn save_app_settings(
    new_settings: settings::AppSettings,
    state: tauri::State<'_, Arc<parking_lot::RwLock<settings::AppSettings>>>,
    bar_state: tauri::State<'_, Arc<TaskbarSpeedBar>>,
    alert_state: tauri::State<'_, Arc<ScreenAlertManager>>,
) -> Result<(), String> {
    let mut normalized = new_settings;
    normalized.screen_alert_processes =
        screen_alert::normalize_process_list(&normalized.screen_alert_processes);
    settings::save_settings(normalized.clone())?;
    bar_state.set_visible(normalized.taskbar_speed_enabled);
    alert_state.apply_settings(
        normalized.screen_alert_enabled,
        normalized.screen_alert_processes.clone(),
    );
    *state.write() = normalized;
    Ok(())
}

#[tauri::command]
fn get_screen_alert_status(
    alert_state: tauri::State<'_, Arc<ScreenAlertManager>>,
) -> Result<ScreenAlertStatusDto, String> {
    Ok(alert_state.get_status())
}

#[tauri::command]
fn set_screen_alert_preview(
    preview: bool,
    alert_state: tauri::State<'_, Arc<ScreenAlertManager>>,
) -> Result<ScreenAlertStatusDto, String> {
    Ok(alert_state.set_preview(preview))
}

#[tauri::command]
fn app_minimize(window: tauri::WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn app_maximize(window: tauri::WebviewWindow) {
    if window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    } else {
        let _ = window.maximize();
    }
}

#[tauri::command]
fn app_close(window: tauri::WebviewWindow) {
    let _ = window.hide();
}

pub(crate) fn quit_app_cleanly(app: &tauri::AppHandle) {
    #[cfg(windows)]
    if let Some(receiver) = app.try_state::<wake_receiver::WakeReceiver>() {
        receiver.shutdown();
    }
    if let Some(hotkey) = app.try_state::<hotkey::GlobalHotkey>() {
        hotkey.shutdown();
    }
    if let Some(bar) = app.try_state::<Arc<TaskbarSpeedBar>>() {
        bar.shutdown();
    }
    if let Some(alert) = app.try_state::<Arc<ScreenAlertManager>>() {
        alert.shutdown();
    }
    app.exit(0);
}

#[tauri::command]
fn app_quit(app: tauri::AppHandle) {
    quit_app_cleanly(&app);
}

#[tauri::command]
fn app_start_drag(window: tauri::WebviewWindow) {
    let _ = window.start_dragging();
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 && args[1] == "sidecar-board" {
        sidecar::run();
        return;
    }

    let mutex_name = current_desktop_mutex_name();
    let Some(_single_instance_guard) = try_acquire_single_instance(&mutex_name) else {
        activate_existing_instance();
        return;
    };

    let initial_settings = settings::load_settings();
    let settings_state = Arc::new(parking_lot::RwLock::new(initial_settings));
    let settings_setup = settings_state.clone();

    let monitor = NetSpeedMonitor::new();
    let monitor_setup = monitor.clone();

    let app = tauri::Builder::default()
        .manage(monitor)
        .manage(settings_state)
        .setup(move |app| {
            diag::init();
            diag::event(
                "app",
                format!(
                    "started pid={} exe={}",
                    std::process::id(),
                    std::env::current_exe()
                        .map(|path| path.display().to_string())
                        .unwrap_or_default()
                ),
            );

            // 1. Premium App Tray Icon (sharp, branded, fluent)
            let tray_icon = app
                .default_window_icon()
                .cloned()
                .or_else(|| tauri::image::Image::from_app_icon_resource(32).ok())
                .expect("valid app icon");

            // 2. Tray menu items
            let speed_item = MenuItem::with_id(
                app,
                "speed_display",
                "↑ 0 B/s   ↓ 0 B/s",
                false,
                None::<&str>,
            )?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let toggle_item = MenuItem::with_id(
                app,
                "toggle_window",
                "显示 / 隐藏工作台",
                true,
                None::<&str>,
            )?;
            let capture_item = MenuItem::with_id(
                app,
                "capture_shot",
                "截图  Ctrl+Alt+A",
                true,
                None::<&str>,
            )?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(
                app,
                "quit_app",
                "退出 a8-devtools",
                true,
                None::<&str>,
            )?;

            let menu = Menu::with_items(
                app,
                &[&speed_item, &sep1, &toggle_item, &capture_item, &sep2, &quit_item],
            )?;

            // 3. Build Tray Icon
            let tray = TrayIconBuilder::new()
                .icon(tray_icon)
                .tooltip("a8-devtools 开发者工作台\n实时网速监控就绪")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle_window" => {
                        toggle_main_window(app);
                    }
                    "capture_shot" => {
                        shot::start_capture(app);
                    }
                    "quit_app" => {
                        quit_app_cleanly(app);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| match event {
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                    | TrayIconEvent::DoubleClick {
                        button: MouseButton::Left,
                        ..
                    } => {
                        show_and_focus_main_window(tray.app_handle());
                    }
                    _ => {}
                })
                .build(app)?;

            #[cfg(windows)]
            {
                let receiver = wake_receiver::WakeReceiver::start(app.handle().clone());
                app.manage(receiver);
            }

            // 4. Intercept window close request -> minimize to tray
            if let Some(window) = app.get_webview_window("main") {
                let win_clone = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            // 5. Native Win32 Taskbar Speed Bar (Directly on Windows Taskbar)
            let (initial_bar_enabled, initial_alert_enabled, initial_alert_processes) = {
                let s = settings_setup.read();
                (
                    s.taskbar_speed_enabled,
                    s.screen_alert_enabled,
                    s.screen_alert_processes.clone(),
                )
            };
            let taskbar_bar = TaskbarSpeedBar::start(app.handle().clone(), initial_bar_enabled);
            app.manage(taskbar_bar.clone());

            let screen_alert_mgr = ScreenAlertManager::start(
                app.handle().clone(),
                initial_alert_enabled,
                initial_alert_processes,
            );
            app.manage(screen_alert_mgr);

            // 5.1 Global Ctrl+Alt+A screenshot hotkey + overlay session state
            let hotkey_ready = Arc::new(AtomicBool::new(false));
            app.manage(shot::ShotState::new(hotkey_ready.clone()));
            let hotkey_app = app.handle().clone();
            let hotkey = hotkey::GlobalHotkey::start(hotkey_ready, move || {
                diag::event("hotkey", "Ctrl+Alt+A");
                shot::start_capture(&hotkey_app);
            });
            app.manage(hotkey);

            // 5.2 前台窗口采样（1 Hz）：只在类名变化时落一条，用于给外部现象提供时间轴
            std::thread::spawn(|| {
                let mut last_foreground = String::new();
                loop {
                    std::thread::sleep(Duration::from_secs(1));
                    let foreground = foreground_signature();
                    if foreground != last_foreground {
                        diag::event("foreground", &foreground);
                        last_foreground = foreground;
                    }
                }
            });

            // 6. Background thread: periodic network speed ticker
            let tray_handle = tray.clone();
            let app_handle = app.handle().clone();
            let monitor_thread = monitor_setup.clone();
            let taskbar_thread = taskbar_bar.clone();
            let settings_loop = settings_setup.clone();
            let speed_item_thread = speed_item.clone();

            std::thread::spawn(move || {
                loop {
                    let interval = settings_loop.read().sample_interval_secs.clamp(1, 60);
                    std::thread::sleep(Duration::from_secs(interval));

                    let speed = monitor_thread.tick();

                    // 1. Update taskbar speed bar if enabled
                    if settings_loop.read().taskbar_speed_enabled {
                        taskbar_thread.update_speed(&speed.upload_formatted, &speed.download_formatted);
                    }

                    // 2. Only emit IPC events to WebView when the main window is actually visible
                    if let Some(window) = app_handle.get_webview_window("main") {
                        if window.is_visible().unwrap_or(false) {
                            let _ = app_handle.emit("net-speed-update", &speed);
                        }
                    }

                    // 3. Update tray menu item text & tooltip
                    let _ = speed_item_thread.set_text(format!(
                        "↑ {}   ↓ {}",
                        speed.upload_formatted, speed.download_formatted
                    ));
                    let tooltip = format!(
                        "a8-devtools 开发者工作台\n↑ 上传: {}\n↓ 下载: {}\n总发送: {} | 总接收: {}{}",
                        speed.upload_formatted,
                        speed.download_formatted,
                        net_speed::format_speed(speed.total_sent_bytes),
                        net_speed::format_speed(speed.total_recv_bytes),
                        if app_handle.state::<shot::ShotState>().hotkey_ready() {
                            String::new()
                        } else {
                            "\n⚠ Ctrl+Alt+A 截图快捷键被其他程序占用，可从托盘菜单触发".to_string()
                        },
                    );
                    let _ = tray_handle.set_tooltip(Some(tooltip));
                }
            });

            // 7. Auto-check/install CowFsBindService, Explorer icon overlay, and auto-resume active workspaces
            std::thread::spawn(|| {
                let cowfs_bin = find_cowfs_binary();
                if !cowfs::bindflt::is_service_ready() {
                    let _ = cowfs::bindflt::ensure_service_installed_and_running(&cowfs_bin);
                }
                cowfs::bindflt::ensure_overlay_registered(&cowfs_bin);
                for meta in WorkspaceMeta::list_all() {
                    if meta.active && !meta.is_alive() {
                        let target = meta.target_dir.to_string_lossy().to_string();
                        let _ = resume_workspace(target);
                    }
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_workspaces,
            get_system_status,
            setup_kernel_environment,
            create_workspace,
            unlink_workspace,
            resume_workspace,
            delete_workspace,
            open_explorer,
            locate_in_explorer,
            open_global_dir,
            scan_and_import_source,
            pick_folder,
            get_hosts_content,
            save_hosts_content,
            get_net_speed,
            get_app_settings,
            save_app_settings,
            get_screen_alert_status,
            set_screen_alert_preview,
            shot::shot_frame,
            shot::shot_show,
            shot::shot_copy,
            shot::shot_save,
            shot::shot_cancel,
            app_minimize,
            app_maximize,
            app_close,
            app_quit,
            app_start_drag,
            agent_mind::get_agent_mind_overview,
            agent_mind::read_agent_mind_file,
            agent_mind::save_agent_mind_file,
            agent_mind::create_agent_mind_rule,
            agent_mind::delete_agent_mind_file,
            agent_mind::open_agent_mind_dir,
            agent_mind::launch_agent_mind_sidecar,
            agent_mind::read_grok_proposal,
            agent_mind::delete_grok_proposal,
            agent_mind::open_grok_proposals_dir,
            agent_mind::advance_proposal_in_antigravity,
            agent_mind::update_grok_proposal_status,
            agent_mind::run_repo_lints,
            agent_mind::get_repo_git_diff,
            brain_wiki::get_brain_wiki_overview,
            brain_wiki::read_brain_wiki_file,
            brain_wiki::create_brain_raw_note,
            brain_wiki::save_brain_wiki_file,
            brain_wiki::delete_brain_wiki_file,
            brain_wiki::open_brain_wiki_dir,
            brain_wiki::set_brain_wiki_dir,
            brain_wiki::launch_brain_in_antigravity,
            drift_log::get_context_drift_overview,
            drift_log::update_context_drift_status,
            drift_log::delete_context_drift_item,
            drift_log::clear_resolved_context_drifts,
            drift_log::open_context_drift_dir,
            drift_log::fix_context_drift_in_antigravity,
        ]);

    let app_built = app
        .build(tauri::generate_context!())
        .expect("error while building a8-devtools application");

    app_built.run(|app_handle, event| {
        if let tauri::RunEvent::ExitRequested { code, api, .. } = event {
            if code.is_none() {
                api.prevent_exit();
            } else {
                #[cfg(windows)]
                if let Some(receiver) = app_handle.try_state::<wake_receiver::WakeReceiver>() {
                    receiver.shutdown();
                }
                if let Some(hotkey) = app_handle.try_state::<hotkey::GlobalHotkey>() {
                    hotkey.shutdown();
                }
                if let Some(bar) = app_handle.try_state::<Arc<TaskbarSpeedBar>>() {
                    bar.shutdown();
                }
                if let Some(alert) = app_handle.try_state::<Arc<ScreenAlertManager>>() {
                    alert.shutdown();
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::{decide_toggle_window_action, try_acquire_single_instance, WindowToggleAction};

    #[test]
    fn test_single_instance_mutex_prevents_second_acquire_until_dropped() {
        let test_name = format!("Local\\A8DevTools_Test_Mutex_{}", std::process::id());
        let first = try_acquire_single_instance(&test_name);
        assert!(first.is_some(), "第一次获取命名互斥体必须成功");

        let second = try_acquire_single_instance(&test_name);
        assert!(second.is_none(), "首个锁未释放前第二次获取必须被拦截");

        drop(first);
        let third = try_acquire_single_instance(&test_name);
        assert!(third.is_some(), "释放锁后应允许重新获取");
    }

    #[test]
    fn test_toggle_window_action_restores_hidden_or_minimized_and_hides_visible() {
        assert_eq!(
            decide_toggle_window_action(false, false),
            WindowToggleAction::ShowAndFocus
        );
        assert_eq!(
            decide_toggle_window_action(true, true),
            WindowToggleAction::ShowAndFocus,
            "窗口最小化时 IsWindowVisible 仍为 true，切换动作必须还原而非隐藏"
        );
        assert_eq!(
            decide_toggle_window_action(false, true),
            WindowToggleAction::ShowAndFocus
        );
        assert_eq!(
            decide_toggle_window_action(true, false),
            WindowToggleAction::Hide
        );
    }
}
