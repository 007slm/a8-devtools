//! 进程级全局快捷键：独立消息窗口 + RegisterHotKey。
//!
//! 选择原生实现而不是引入插件的原因：本仓是纯 Windows 宿主，已有
//! `wake_receiver` 同款消息窗口模式；RegisterHotKey 能明确拿到注册失败
//! 的返回值，托盘可据此提示“快捷键被其他程序占用”。

#[cfg(windows)]
mod imp {
    use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
    use std::sync::{mpsc, Arc, OnceLock};
    use std::time::Duration;
    use windows::core::{w, PCWSTR};
    use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        RegisterHotKey, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, PostMessageW,
        PostQuitMessage, RegisterClassExW, TranslateMessage, HWND_MESSAGE, MSG, WINDOW_EX_STYLE,
        WINDOW_STYLE, WM_CLOSE, WM_DESTROY, WM_HOTKEY, WNDCLASSEXW,
    };

    const HOTKEY_CLASS: PCWSTR = w!("A8DevToolsHotkeyWindow");
    const HOTKEY_ID: i32 = 0xA8A1;
    const CAPTURE_KEY_VK: u32 = 0x41; // 'A'

    static PRESS_CALLBACK: OnceLock<Box<dyn Fn() + Send + Sync + 'static>> = OnceLock::new();

    pub struct GlobalHotkey {
        hwnd: Arc<AtomicIsize>,
    }

    impl GlobalHotkey {
        /// 注册 Ctrl+Alt+A 并启动消息循环。`ready` 会在注册结果确定后写入，
        /// 未注册成功时仍保留消息窗口，后续 `shutdown` 可正常回收。
        pub fn start<F>(ready: Arc<AtomicBool>, on_press: F) -> Self
        where
            F: Fn() + Send + Sync + 'static,
        {
            let _ = PRESS_CALLBACK.set(Box::new(on_press));
            let hwnd = Arc::new(AtomicIsize::new(0));
            let loop_hwnd = hwnd.clone();
            let (tx, rx) = mpsc::channel::<bool>();

            std::thread::spawn(move || {
                run_message_loop(loop_hwnd, ready, tx);
            });

            let _ = rx.recv_timeout(Duration::from_secs(2));
            Self { hwnd }
        }

        pub fn shutdown(&self) {
            let raw = self.hwnd.swap(0, Ordering::SeqCst);
            if raw != 0 {
                unsafe {
                    let _ = PostMessageW(Some(HWND(raw as *mut _)), WM_CLOSE, WPARAM(0), LPARAM(0));
                }
            }
        }
    }

    impl Drop for GlobalHotkey {
        fn drop(&mut self) {
            self.shutdown();
        }
    }

    fn run_message_loop(hwnd_holder: Arc<AtomicIsize>, ready: Arc<AtomicBool>, tx: mpsc::Sender<bool>) {
        unsafe {
            let hinstance: HINSTANCE = GetModuleHandleW(None).unwrap_or_default().into();
            let wnd_class = WNDCLASSEXW {
                cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
                lpfnWndProc: Some(hotkey_wnd_proc),
                hInstance: hinstance,
                lpszClassName: HOTKEY_CLASS,
                ..Default::default()
            };
            let _ = RegisterClassExW(&wnd_class);

            let Ok(hwnd) = CreateWindowExW(
                WINDOW_EX_STYLE(0),
                HOTKEY_CLASS,
                w!("a8-devtools-hotkey"),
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
                ready.store(false, Ordering::SeqCst);
                let _ = tx.send(false);
                return;
            };

            let registered = RegisterHotKey(
                Some(hwnd),
                HOTKEY_ID,
                MOD_CONTROL | MOD_ALT | MOD_NOREPEAT,
                CAPTURE_KEY_VK,
            )
            .is_ok();
            ready.store(registered, Ordering::SeqCst);
            let _ = tx.send(registered);

            hwnd_holder.store(hwnd.0 as isize, Ordering::SeqCst);

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            hwnd_holder.store(0, Ordering::SeqCst);
        }
    }

    unsafe extern "system" fn hotkey_wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_HOTKEY => {
                if wparam.0 as i32 == HOTKEY_ID {
                    if let Some(callback) = PRESS_CALLBACK.get() {
                        callback();
                    }
                }
                LRESULT(0)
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
}

#[cfg(windows)]
pub use imp::GlobalHotkey;

#[cfg(not(windows))]
pub struct GlobalHotkey;

#[cfg(not(windows))]
impl GlobalHotkey {
    pub fn start<F>(_ready: std::sync::Arc<std::sync::atomic::AtomicBool>, _on_press: F) -> Self
    where
        F: Fn() + Send + Sync + 'static,
    {
        Self
    }

    pub fn shutdown(&self) {}
}
