use crate::agent_mind::{
    clean_display_path, detect_plugin_location, launch_antigravity_conversation, unix_secs_to_ymd_cn,
    AdvanceProposalResultDto,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DriftSourceDto {
    #[serde(default)]
    pub path: String,
    #[serde(default)]
    pub quote: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ContextDriftRecordDto {
    pub id: String,
    #[serde(default)]
    pub timestamp: String,
    #[serde(default)]
    pub ts: u64,
    #[serde(default)]
    pub category: String, // "conflict" | "stale"
    #[serde(default = "default_open_status")]
    pub status: String, // "open" | "resolved" | "dismissed"
    #[serde(default)]
    pub repo: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub sources: Vec<DriftSourceDto>,
    #[serde(default)]
    pub followed: String,
    #[serde(default)]
    pub resolved_at: String,
}

fn default_open_status() -> String {
    "open".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct ContextDriftStatsDto {
    pub total: usize,
    pub open_count: usize,
    pub conflict_open: usize,
    pub stale_open: usize,
    pub resolved_count: usize,
    pub dismissed_count: usize,
    pub parse_errors: usize,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ContextDriftOverviewDto {
    pub log_path: String,
    pub data_dir: String,
    pub mcp_configured: bool,
    pub mcp_server_name: String,
    pub tool_name: String,
    pub stats: ContextDriftStatsDto,
    pub repos: Vec<String>,
    pub items: Vec<ContextDriftRecordDto>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ClearResolvedResultDto {
    pub removed_count: usize,
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn now_iso_cn() -> String {
    let now = now_unix_secs();
    let ymd = unix_secs_to_ymd_cn(now);
    let local = now + 8 * 3600;
    let sod = local % 86400;
    let h = sod / 3600;
    let m = (sod % 3600) / 60;
    let s = sod % 60;
    format!("{}T{:02}:{:02}:{:02}+08:00", ymd, h, m, s)
}

pub(crate) fn locate_drift_data_dir() -> Result<PathBuf, String> {
    if let Ok(pd) = std::env::var("PLUGIN_DATA") {
        let trimmed = pd.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed));
        }
    }
    let home = std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .map_err(|_| "无法定位用户主目录以读取上下文漂移日志".to_string())?;
    Ok(PathBuf::from(home)
        .join(".gemini")
        .join("antigravity")
        .join("plugin_data")
        .join("a8-agent-mind"))
}

fn is_mcp_drift_configured() -> bool {
    let Ok((plugin_root, _, _)) = detect_plugin_location() else {
        return false;
    };
    let mcp_cfg = plugin_root.join("mcp_config.json");
    let Ok(raw) = std::fs::read_to_string(&mcp_cfg) else {
        return false;
    };
    raw.contains("a8-agent-mind-drift")
}

fn write_records_atomic(log_path: &Path, items: &[ContextDriftRecordDto]) -> Result<(), String> {
    if let Some(parent) = log_path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("创建漂移日志目录失败: {}", e))?;
    }
    let mut buf = String::new();
    for item in items {
        let line = serde_json::to_string(item)
            .map_err(|e| format!("序列化漂移记录失败: {}", e))?;
        buf.push_str(&line);
        buf.push('\n');
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp = log_path.with_file_name(format!(
        ".context_drift.tmp.{}.{}",
        std::process::id(),
        nanos
    ));
    std::fs::write(&tmp, buf.as_bytes()).map_err(|e| format!("写入漂移临时文件失败: {}", e))?;
    if let Err(e) = std::fs::rename(&tmp, log_path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(format!("原子落盘漂移日志失败: {}", e));
    }
    Ok(())
}

pub(crate) fn read_drift_records_from_path(
    log_path: &Path,
) -> (Vec<ContextDriftRecordDto>, usize) {
    if !log_path.is_file() {
        return (Vec::new(), 0);
    }
    let Ok(raw) = std::fs::read_to_string(log_path) else {
        return (Vec::new(), 1);
    };
    let mut items = Vec::new();
    let mut parse_errors = 0usize;
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        match serde_json::from_str::<ContextDriftRecordDto>(trimmed) {
            Ok(mut rec) => {
                if rec.category != "conflict" && rec.category != "stale" {
                    rec.category = "stale".to_string();
                }
                if rec.status != "open" && rec.status != "resolved" && rec.status != "dismissed" {
                    rec.status = "open".to_string();
                }
                items.push(rec);
            }
            Err(_) => {
                parse_errors += 1;
            }
        }
    }
    (items, parse_errors)
}

pub(crate) fn build_drift_overview_at(
    data_dir: &Path,
    mcp_configured: bool,
) -> ContextDriftOverviewDto {
    let log_path = data_dir.join("context_drift.jsonl");
    let (mut items, parse_errors) = read_drift_records_from_path(&log_path);

    let mut repos_set = BTreeSet::new();
    let mut stats = ContextDriftStatsDto {
        total: items.len(),
        parse_errors,
        ..Default::default()
    };
    for it in &items {
        if !it.repo.trim().is_empty() {
            repos_set.insert(it.repo.trim().to_string());
        }
        match it.status.as_str() {
            "open" => {
                stats.open_count += 1;
                if it.category == "conflict" {
                    stats.conflict_open += 1;
                } else {
                    stats.stale_open += 1;
                }
            }
            "resolved" => stats.resolved_count += 1,
            "dismissed" => stats.dismissed_count += 1,
            _ => {}
        }
    }

    items.sort_by(|a, b| {
        let rank = |s: &str| match s {
            "open" => 0,
            "resolved" => 1,
            _ => 2,
        };
        rank(&a.status)
            .cmp(&rank(&b.status))
            .then_with(|| b.ts.cmp(&a.ts))
            .then_with(|| b.id.cmp(&a.id))
    });

    ContextDriftOverviewDto {
        log_path: clean_display_path(&log_path),
        data_dir: clean_display_path(data_dir),
        mcp_configured,
        mcp_server_name: "a8-agent-mind-drift".to_string(),
        tool_name: "report_inconsistency".to_string(),
        stats,
        repos: repos_set.into_iter().collect(),
        items,
    }
}

pub(crate) fn update_drift_status_at(
    log_path: &Path,
    id: &str,
    next_status: &str,
) -> Result<ContextDriftRecordDto, String> {
    let clean_status = next_status.trim().to_ascii_lowercase();
    if !matches!(clean_status.as_str(), "open" | "resolved" | "dismissed") {
        return Err(format!("非法漂移状态: {}", next_status));
    }
    let clean_id = id.trim();
    if clean_id.is_empty() {
        return Err("缺少记录 ID".to_string());
    }
    let (mut items, _) = read_drift_records_from_path(log_path);
    let mut updated: Option<ContextDriftRecordDto> = None;
    for item in &mut items {
        if item.id == clean_id {
            item.status = clean_status.clone();
            item.resolved_at = if clean_status == "open" {
                String::new()
            } else {
                now_iso_cn()
            };
            updated = Some(item.clone());
            break;
        }
    }
    let found = updated.ok_or_else(|| format!("未找到漂移记录: {}", clean_id))?;
    write_records_atomic(log_path, &items)?;
    Ok(found)
}

pub(crate) fn delete_drift_item_at(log_path: &Path, id: &str) -> Result<(), String> {
    let clean_id = id.trim();
    if clean_id.is_empty() {
        return Err("缺少记录 ID".to_string());
    }
    let (items, _) = read_drift_records_from_path(log_path);
    let before = items.len();
    let kept: Vec<ContextDriftRecordDto> =
        items.into_iter().filter(|it| it.id != clean_id).collect();
    if kept.len() == before {
        return Ok(());
    }
    write_records_atomic(log_path, &kept)
}

pub(crate) fn clear_resolved_drifts_at(log_path: &Path) -> Result<usize, String> {
    let (items, _) = read_drift_records_from_path(log_path);
    let before = items.len();
    let kept: Vec<ContextDriftRecordDto> = items
        .into_iter()
        .filter(|it| it.status == "open")
        .collect();
    let removed = before.saturating_sub(kept.len());
    if removed > 0 {
        write_records_atomic(log_path, &kept)?;
    }
    Ok(removed)
}

pub(crate) fn build_drift_fix_prompt(item: &ContextDriftRecordDto) -> (String, String) {
    let cat_label = if item.category == "conflict" {
        "规则/文档冲突"
    } else {
        "过时失配"
    };
    let short_summary: String = item.summary.chars().take(28).collect();
    let title = format!("修复上下文漂移（{}）：{}", cat_label, short_summary);

    let mut sources_md = String::new();
    for (idx, s) in item.sources.iter().enumerate() {
        sources_md.push_str(&format!(
            "{}. `{}`\n   > {}\n",
            idx + 1,
            s.path,
            s.quote.replace('\n', " ")
        ));
    }
    let followed_line = if item.followed.trim().is_empty() {
        String::new()
    } else {
        format!("\n- **当时遵循的版本**：{}\n", item.followed.trim())
    };
    let prompt = format!(
        "请基于以下被动捕获的上下文漂移记录，核对真实源码与相关文档/规则/Skill，定位唯一真源并消除不一致（修完后告诉我已对齐哪一处）：\n\n- **类型**：`{}`（{}）\n- **仓库**：`{}`\n- **摘要**：{}{}\n- **涉及来源与原文摘录**：\n{}",
        item.category, cat_label, item.repo, item.summary, followed_line, sources_md
    );
    (title, prompt)
}

#[tauri::command]
pub fn get_context_drift_overview() -> Result<ContextDriftOverviewDto, String> {
    let data_dir = locate_drift_data_dir()?;
    Ok(build_drift_overview_at(&data_dir, is_mcp_drift_configured()))
}

#[tauri::command]
pub fn update_context_drift_status(
    id: String,
    status: String,
) -> Result<ContextDriftRecordDto, String> {
    let log_path = locate_drift_data_dir()?.join("context_drift.jsonl");
    update_drift_status_at(&log_path, &id, &status)
}

#[tauri::command]
pub fn delete_context_drift_item(id: String) -> Result<(), String> {
    let log_path = locate_drift_data_dir()?.join("context_drift.jsonl");
    delete_drift_item_at(&log_path, &id)
}

#[tauri::command]
pub fn clear_resolved_context_drifts() -> Result<ClearResolvedResultDto, String> {
    let log_path = locate_drift_data_dir()?.join("context_drift.jsonl");
    let removed_count = clear_resolved_drifts_at(&log_path)?;
    Ok(ClearResolvedResultDto { removed_count })
}

#[tauri::command]
pub fn open_context_drift_dir() -> Result<(), String> {
    let data_dir = locate_drift_data_dir()?;
    std::fs::create_dir_all(&data_dir)
        .map_err(|e| format!("创建漂移日志目录失败: {}", e))?;
    crate::open_in_explorer_native(&data_dir);
    Ok(())
}

#[tauri::command]
pub fn fix_context_drift_in_antigravity(
    id: String,
    title: Option<String>,
    prompt: Option<String>,
) -> Result<AdvanceProposalResultDto, String> {
    let log_path = locate_drift_data_dir()?.join("context_drift.jsonl");
    let (items, _) = read_drift_records_from_path(&log_path);
    let item = items
        .into_iter()
        .find(|it| it.id == id.trim())
        .ok_or_else(|| format!("未找到漂移记录: {}", id))?;
    let (default_title, default_prompt) = build_drift_fix_prompt(&item);
    let conv_title = title
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(default_title);
    let conv_prompt = prompt
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(default_prompt);
    launch_antigravity_conversation(&conv_title, &conv_prompt)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TempDirGuard(PathBuf);
    impl TempDirGuard {
        fn new(prefix: &str) -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let dir = std::env::temp_dir().join(format!(
                "a8_drift_test_{}_{}_{}",
                prefix,
                std::process::id(),
                nanos
            ));
            std::fs::create_dir_all(&dir).expect("create temp dir");
            Self(dir)
        }
    }
    impl Drop for TempDirGuard {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn test_drift_log_parse_status_clear_and_malformed_tolerance() {
        let tmp = TempDirGuard::new("crud");
        let log = tmp.0.join("context_drift.jsonl");
        let seed = concat!(
            r#"{"id":"d1","timestamp":"2026-12-03T10:00:00+08:00","ts":100,"category":"conflict","status":"open","repo":"a8-devtools","summary":"AGENTS.md 与 Skill 矛盾","sources":[{"path":"AGENTS.md","quote":"MUST X"},{"path":"skills/a/SKILL.md","quote":"use Y"}],"followed":"AGENTS.md","resolved_at":""}"#,
            "\n",
            "not-valid-json-line\n",
            r#"{"id":"d2","timestamp":"2026-12-03T11:00:00+08:00","ts":200,"category":"stale","status":"open","repo":"a8-turbo","summary":"文档引用旧函数名","sources":[{"path":"docs/evergreen/a.md","quote":"oldFn()"}],"followed":"newFn()","resolved_at":""}"#,
            "\n"
        );
        std::fs::write(&log, seed).unwrap();

        let ov = build_drift_overview_at(&tmp.0, true);
        assert_eq!(ov.stats.total, 2);
        assert_eq!(ov.stats.open_count, 2);
        assert_eq!(ov.stats.conflict_open, 1);
        assert_eq!(ov.stats.stale_open, 1);
        assert_eq!(ov.stats.parse_errors, 1);
        assert_eq!(ov.items[0].id, "d2");

        let updated = update_drift_status_at(&log, "d1", "resolved").unwrap();
        assert_eq!(updated.status, "resolved");
        assert!(!updated.resolved_at.is_empty());

        assert!(update_drift_status_at(&log, "d1", "invalid_status").is_err());

        let removed = clear_resolved_drifts_at(&log).unwrap();
        assert_eq!(removed, 1);

        let ov_after = build_drift_overview_at(&tmp.0, true);
        assert_eq!(ov_after.stats.total, 1);
        assert_eq!(ov_after.items[0].id, "d2");

        delete_drift_item_at(&log, "d2").unwrap();
        delete_drift_item_at(&log, "d2").unwrap();
        let ov_empty = build_drift_overview_at(&tmp.0, true);
        assert_eq!(ov_empty.stats.total, 0);
    }
}
