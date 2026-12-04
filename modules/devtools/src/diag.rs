//! 诊断日志：只记录会改变窗口/显示状态的主动动作，用来把外部现象（例如游戏黑屏）
//! 与宿主行为分开。写入 `%LOCALAPPDATA%\cowlink\devtools.log`，超过 2MB 时重写。
//!
//! 这里不记录周期性采样值，只记录「我们动手了」的瞬间，避免日志本身成为噪音。

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;

static SINK: Mutex<Option<File>> = Mutex::new(None);

const MAX_BYTES: u64 = 2 * 1024 * 1024;

pub fn init() {
    init_at(log_path());
}

fn init_at(path: Option<PathBuf>) {
    let Some(path) = path else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if std::fs::metadata(&path)
        .map(|meta| meta.len() > MAX_BYTES)
        .unwrap_or(false)
    {
        let _ = std::fs::remove_file(&path);
    }
    let file = OpenOptions::new().create(true).append(true).open(&path).ok();
    *SINK.lock().unwrap_or_else(|err| err.into_inner()) = file;
    event("diag", format!("log ready: {}", path.display()));
}

pub fn event(scope: &str, detail: impl AsRef<str>) {
    let mut sink = SINK.lock().unwrap_or_else(|err| err.into_inner());
    let Some(file) = sink.as_mut() else {
        return;
    };
    let _ = writeln!(file, "{} [{scope}] {}", timestamp(), detail.as_ref());
    let _ = file.flush();
}

fn log_path() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    Some(PathBuf::from(base).join("cowlink").join("devtools.log"))
}

fn timestamp() -> String {
    #[cfg(windows)]
    unsafe {
        use windows::Win32::System::SystemInformation::GetLocalTime;

        let now = GetLocalTime();
        format!(
            "{:04}-{:02}-{:02} {:02}:{:02}:{:02}.{:03}",
            now.wYear, now.wMonth, now.wDay, now.wHour, now.wMinute, now.wSecond, now.wMilliseconds
        )
    }
    #[cfg(not(windows))]
    {
        String::from("-")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn event_writes_timestamped_line_to_sink() {
        let dir = std::env::temp_dir().join(format!("a8-diag-test-{}", std::process::id()));
        let path = dir.join("devtools.log");
        init_at(Some(path.clone()));
        event("test", "hello");

        let text = std::fs::read_to_string(&path).expect("诊断日志应已写入");
        let first = text.lines().next().unwrap_or_default();
        assert!(text.contains("[diag] log ready:"), "缺少初始化行: {text}");
        assert!(text.contains("[test] hello"), "缺少事件行: {text}");
        assert!(
            first.starts_with("20") && first.contains('.') && first.len() >= 23,
            "首行缺少毫秒时间戳: {first}"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
