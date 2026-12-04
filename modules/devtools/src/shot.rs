//! 截图：多显示器冻结截屏、全屏覆盖层、剪贴板与文件保存。
//!
//! 分层：
//! - 采集：GDI `BitBlt` 逐显示器抓物理像素（进程为 Per-Monitor V2，显示器坐标即物理像素）；
//! - 呈现：每台显示器一个无边框置顶 WebView 窗口，页面 `shot.html` 用 canvas 完成
//!   选区与标注（复用 Tauri/WebView2 前端栈，不新引入 GUI 框架）；
//! - 落库：前端把最终 PNG 原样回传，Rust 侧只负责剪贴板（arboard）与文件写入。

use crate::diag;
use parking_lot::Mutex;
use std::borrow::Cow;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

const LABEL_PREFIX: &str = "shot-";

pub struct ShotState {
    session: Mutex<Option<Session>>,
    capturing: AtomicBool,
    hotkey_ready: Arc<AtomicBool>,
}

struct Session {
    frames: Vec<Frame>,
    labels: Vec<String>,
    focus_index: usize,
}

struct Frame {
    index: usize,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    png: Vec<u8>,
}

impl ShotState {
    pub fn new(hotkey_ready: Arc<AtomicBool>) -> Self {
        Self {
            session: Mutex::new(None),
            capturing: AtomicBool::new(false),
            hotkey_ready,
        }
    }

    pub fn hotkey_ready(&self) -> bool {
        self.hotkey_ready.load(Ordering::SeqCst)
    }
}

/// 触发一次截图。重复按下会先关闭上一轮覆盖层再重新采集：
/// 上一轮覆盖层若没退掉，会话会一直挂着并让后续截图失效。
pub fn start_capture(app: &AppHandle) {
    let Some(state) = app.try_state::<ShotState>() else {
        return;
    };
    if state.capturing.swap(true, Ordering::SeqCst) {
        return;
    }
    diag::event("shot", "capture start");

    let handle = app.clone();
    let scheduled = app.run_on_main_thread(move || {
        close_windows(&handle);
        spawn_capture(handle);
    });
    if scheduled.is_err() {
        reset_capturing(app);
    }
}

/// 关闭全部覆盖层并清空会话；不复位 `capturing`，由调用方决定后续状态。
fn close_windows(app: &AppHandle) {
    let Some(state) = app.try_state::<ShotState>() else {
        return;
    };
    let labels = {
        let mut session = state.session.lock();
        session
            .take()
            .map(|session| session.labels)
            .unwrap_or_default()
    };
    for label in labels {
        if let Some(window) = app.get_webview_window(&label) {
            let _ = window.close();
        }
    }
}

fn spawn_capture(app: AppHandle) {
    std::thread::spawn(move || {
        let captured = capture_all(&app);
        let show_handle = app.clone();
        let fallback = app.clone();
        let dispatched = app.run_on_main_thread(move || match captured {
            Ok(frames) => show_overlays(&show_handle, frames),
            Err(err) => {
                eprintln!("[shot] 截屏失败: {err}");
                reset_capturing(&show_handle);
            }
        });
        if dispatched.is_err() {
            reset_capturing(&fallback);
        }
    });
}

fn reset_capturing(app: &AppHandle) {
    if let Some(state) = app.try_state::<ShotState>() {
        state.capturing.store(false, Ordering::SeqCst);
    }
}

#[cfg(windows)]
fn capture_all(app: &AppHandle) -> Result<Vec<Frame>, String> {
    let monitors = app
        .available_monitors()
        .map_err(|e| format!("枚举显示器失败: {e}"))?;
    let mut frames = Vec::new();

    for (index, monitor) in monitors.iter().enumerate() {
        let position = monitor.position();
        let size = monitor.size();
        if size.width == 0 || size.height == 0 {
            continue;
        }
        let rgba = capture_rect(position.x, position.y, size.width, size.height)?;
        let png = encode_png(size.width, size.height, &rgba)?;
        frames.push(Frame {
            index,
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            png,
        });
    }

    if frames.is_empty() {
        return Err("未捕获到任何显示器".to_string());
    }
    Ok(frames)
}

#[cfg(not(windows))]
fn capture_all(_app: &AppHandle) -> Result<Vec<Frame>, String> {
    Err("截图仅支持 Windows".to_string())
}

#[cfg(windows)]
fn capture_rect(x: i32, y: i32, width: u32, height: u32) -> Result<Vec<u8>, String> {
    use std::ffi::c_void;
    use windows::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC,
        SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, SRCCOPY,
    };

    unsafe {
        let screen = GetDC(None);
        if screen.is_invalid() {
            return Err("获取屏幕 DC 失败".to_string());
        }
        let memory = CreateCompatibleDC(Some(screen));
        if memory.is_invalid() {
            ReleaseDC(None, screen);
            return Err("创建兼容 DC 失败".to_string());
        }

        let info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width as i32,
                biHeight: -(height as i32),
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut bits: *mut c_void = std::ptr::null_mut();
        let dib = match CreateDIBSection(Some(memory), &info, DIB_RGB_COLORS, &mut bits, None, 0) {
            Ok(dib) => dib,
            Err(err) => {
                let _ = DeleteDC(memory);
                ReleaseDC(None, screen);
                return Err(format!("创建位图失败: {err}"));
            }
        };
        if bits.is_null() {
            let _ = DeleteObject(dib.into());
            let _ = DeleteDC(memory);
            ReleaseDC(None, screen);
            return Err("位图像素缓冲为空".to_string());
        }

        let previous = SelectObject(memory, dib.into());
        let blitted = BitBlt(
            memory,
            0,
            0,
            width as i32,
            height as i32,
            Some(screen),
            x,
            y,
            windows::Win32::Graphics::Gdi::ROP_CODE(SRCCOPY.0 | CAPTUREBLT.0),
        )
        .is_ok();

        let mut pixels = if blitted {
            std::slice::from_raw_parts(bits as *const u8, (width * height * 4) as usize).to_vec()
        } else {
            Vec::new()
        };

        SelectObject(memory, previous);
        let _ = DeleteObject(dib.into());
        let _ = DeleteDC(memory);
        ReleaseDC(None, screen);

        if !blitted {
            return Err("屏幕位图拷贝失败".to_string());
        }
        // GDI 位图是 BGRA 排列，PNG 需要 RGBA。
        for pixel in pixels.chunks_exact_mut(4) {
            pixel.swap(0, 2);
        }
        Ok(pixels)
    }
}

fn encode_png(width: u32, height: u32, rgba: &[u8]) -> Result<Vec<u8>, String> {
    use image::ImageEncoder;
    let mut out = Vec::new();
    image::codecs::png::PngEncoder::new_with_quality(
        &mut out,
        image::codecs::png::CompressionType::Fast,
        image::codecs::png::FilterType::Sub,
    )
    .write_image(rgba, width, height, image::ExtendedColorType::Rgba8)
    .map_err(|e| format!("PNG 编码失败: {e}"))?;
    Ok(out)
}

fn show_overlays(app: &AppHandle, frames: Vec<Frame>) {
    let Some(state) = app.try_state::<ShotState>() else {
        reset_capturing(app);
        return;
    };

    let focus_index = focus_frame_index(app, &frames);
    let metas: Vec<(usize, i32, i32, u32, u32)> = frames
        .iter()
        .map(|f| (f.index, f.x, f.y, f.width, f.height))
        .collect();

    {
        let mut session = state.session.lock();
        *session = Some(Session {
            frames,
            labels: Vec::new(),
            focus_index,
        });
    }

    let mut labels: Vec<String> = Vec::new();
    for (index, x, y, width, height) in metas {
        let label = format!("{LABEL_PREFIX}{index}");
        let built = (|| -> tauri::Result<()> {
            let window = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("shot.html".into()))
                .title("a8-devtools 截图")
                .decorations(false)
                .resizable(false)
                .maximizable(false)
                .minimizable(false)
                .shadow(false)
                .skip_taskbar(true)
                .always_on_top(true)
                .visible(false)
                .focused(false)
                .build()?;
            window.set_position(PhysicalPosition::new(x, y))?;
            window.set_size(PhysicalSize::new(width, height))?;
            Ok(())
        })();

        if let Err(err) = built {
            eprintln!("[shot] 创建覆盖层窗口失败: {err}");
            if let Some(window) = app.get_webview_window(&label) {
                let _ = window.close();
            }
            for built_label in &labels {
                if let Some(window) = app.get_webview_window(built_label) {
                    let _ = window.close();
                }
            }
            close_session(app);
            return;
        }
        labels.push(label);
    }

    let overlay_count = labels.len();
    if let Some(session) = state.session.lock().as_mut() {
        session.labels = labels;
    }
    state.capturing.store(false, Ordering::SeqCst);
    diag::event("shot", format!("overlays shown: {overlay_count}"));
}

fn focus_frame_index(app: &AppHandle, frames: &[Frame]) -> usize {
    let Ok(cursor) = app.cursor_position() else {
        return frames[0].index;
    };
    frames
        .iter()
        .find(|f| {
            cursor.x >= f.x as f64
                && cursor.x < (f.x + f.width as i32) as f64
                && cursor.y >= f.y as f64
                && cursor.y < (f.y + f.height as i32) as f64
        })
        .map(|f| f.index)
        .unwrap_or(frames[0].index)
}

fn close_session(app: &AppHandle) {
    diag::event("shot", "session closed");
    if let Some(state) = app.try_state::<ShotState>() {
        state.capturing.store(false, Ordering::SeqCst);
    }
    close_windows(app);
}

fn set_overlays_visible(app: &AppHandle, visible: bool) {
    let Some(state) = app.try_state::<ShotState>() else {
        return;
    };
    let (labels, focus_index) = {
        let session = state.session.lock();
        session
            .as_ref()
            .map(|s| (s.labels.clone(), s.focus_index))
            .unwrap_or_default()
    };
    for label in labels {
        if let Some(window) = app.get_webview_window(&label) {
            if visible {
                let _ = window.show();
            } else {
                let _ = window.hide();
            }
        }
    }
    if visible {
        if let Some(window) = app.get_webview_window(&format!("{LABEL_PREFIX}{focus_index}")) {
            let _ = window.set_focus();
        }
    }
}

fn shot_index(label: &str) -> Option<usize> {
    label.strip_prefix(LABEL_PREFIX)?.parse().ok()
}

fn raw_png(request: &Request<'_>) -> Result<Vec<u8>, String> {
    match request.body() {
        InvokeBody::Raw(bytes) if !bytes.is_empty() => Ok(bytes.clone()),
        _ => Err("截图数据无效".to_string()),
    }
}

#[tauri::command]
pub fn shot_frame(window: WebviewWindow, state: State<'_, ShotState>) -> Result<Response, String> {
    let index = shot_index(window.label()).ok_or("非截图窗口")?;
    let session = state.session.lock();
    let frame = session
        .as_ref()
        .and_then(|s| s.frames.iter().find(|f| f.index == index))
        .ok_or("截图会话已结束")?;
    Ok(Response::new(frame.png.clone()))
}

#[tauri::command]
pub fn shot_show(window: WebviewWindow, state: State<'_, ShotState>) -> Result<(), String> {
    window.show().map_err(|e| format!("显示截图覆盖层失败: {e}"))?;
    let _ = window.set_always_on_top(true);
    let index = shot_index(window.label()).ok_or("非截图窗口")?;
    let is_focus = state
        .session
        .lock()
        .as_ref()
        .map(|s| s.focus_index == index)
        .unwrap_or(false);
    if is_focus {
        let _ = window.set_focus();
    }
    Ok(())
}

#[tauri::command]
pub fn shot_copy(request: Request<'_>) -> Result<(), String> {
    let png = raw_png(&request)?;
    let decoded = image::load_from_memory_with_format(&png, image::ImageFormat::Png)
        .map_err(|e| format!("截图解码失败: {e}"))?;
    let rgba = decoded.to_rgba8();
    let (width, height) = rgba.dimensions();
    let mut clipboard =
        arboard::Clipboard::new().map_err(|e| format!("打开系统剪贴板失败: {e}"))?;
    clipboard
        .set_image(arboard::ImageData {
            width: width as usize,
            height: height as usize,
            bytes: Cow::Owned(rgba.into_raw()),
        })
        .map_err(|e| format!("写入剪贴板失败: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn shot_save(request: Request<'_>, app: AppHandle) -> Result<Option<String>, String> {
    let png = raw_png(&request)?;
    set_overlays_visible(&app, false);

    let file = rfd::FileDialog::new()
        .set_title("保存截图")
        .set_file_name(&default_file_name())
        .add_filter("PNG 图片", &["png"])
        .save_file();

    match file {
        None => {
            set_overlays_visible(&app, true);
            Ok(None)
        }
        Some(path) => match std::fs::write(&path, &png) {
            Ok(()) => Ok(Some(path.to_string_lossy().to_string())),
            Err(err) => {
                set_overlays_visible(&app, true);
                Err(format!("写入截图文件失败: {err}"))
            }
        },
    }
}

#[tauri::command]
pub fn shot_cancel(app: AppHandle) {
    close_session(&app);
}

fn default_file_name() -> String {
    #[cfg(windows)]
    {
        use windows::Win32::System::SystemInformation::GetLocalTime;
        unsafe {
            let now = GetLocalTime();
            format!(
                "a8-shot-{:04}{:02}{:02}-{:02}{:02}{:02}.png",
                now.wYear, now.wMonth, now.wDay, now.wHour, now.wMinute, now.wSecond
            )
        }
    }
    #[cfg(not(windows))]
    {
        "a8-shot.png".to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::shot_index;

    #[test]
    fn shot_index_parses_only_shot_labels() {
        assert_eq!(shot_index("shot-0"), Some(0));
        assert_eq!(shot_index("shot-12"), Some(12));
        assert_eq!(shot_index("main"), None);
        assert_eq!(shot_index("shot-"), None);
        assert_eq!(shot_index("shot-x"), None);
    }
}
