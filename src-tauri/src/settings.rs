use serde::{Deserialize, Serialize};
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub spotify_client_id: String,
    pub window_position: WindowPosition,
    pub window_y_offset: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum WindowPosition {
    Left,
    Center,
    Right,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            spotify_client_id: String::new(),
            window_position: WindowPosition::Center,
            window_y_offset: 0,
        }
    }
}

fn settings_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("settings.json"))
        .map_err(|e| e.to_string())
}

/// Load settings from disk, returning defaults on any error.
pub fn load(app: &tauri::AppHandle) -> Settings {
    let path = match settings_path(app) {
        Ok(p) => p,
        Err(_) => return Settings::default(),
    };
    std::fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

/// Persist settings to disk.
pub fn save(app: &tauri::AppHandle, settings: &Settings) -> Result<(), String> {
    let path = settings_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    std::fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(())
}

/// Immediately move the island window to the position described by the settings.
pub fn apply_position(app: &tauri::AppHandle, settings: &Settings) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Ok(Some(monitor)) = window.current_monitor() else {
        return;
    };

    let screen_width = monitor.size().width;
    let win_width = 400u32;

    let x = match settings.window_position {
        WindowPosition::Left => 16i32,
        WindowPosition::Center => {
            ((screen_width.saturating_sub(win_width)) / 2) as i32
        }
        WindowPosition::Right => {
            screen_width.saturating_sub(win_width).saturating_sub(16) as i32
        }
    };

    let _ = window.set_position(tauri::LogicalPosition::new(x, settings.window_y_offset));
}
