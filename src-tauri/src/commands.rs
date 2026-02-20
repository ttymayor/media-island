use serde::Serialize;

use crate::media_session::RepeatMode;

// ─── Lyrics ──────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LrcLine {
    pub time_secs: f64,
    pub text: String,
}

fn parse_lrc(lrc: &str) -> Vec<LrcLine> {
    lrc.lines()
        .filter_map(|line| {
            let line = line.trim();
            if !line.starts_with('[') {
                return None;
            }
            let close = line.find(']')?;
            let time_str = &line[1..close];
            let text = line[close + 1..].trim().to_string();

            // Skip metadata tags like [ar:...], [ti:...], etc.
            if time_str.contains(':') {
                let parts: Vec<&str> = time_str.splitn(2, ':').collect();
                let mins: f64 = parts[0].parse().ok()?;
                let secs: f64 = parts[1].parse().ok()?;
                Some(LrcLine {
                    time_secs: mins * 60.0 + secs,
                    text,
                })
            } else {
                None
            }
        })
        .filter(|l| !l.text.is_empty())
        .collect()
}

#[tauri::command]
pub async fn get_lyrics(
    title: String,
    artist: String,
    album: String,
    duration_secs: f64,
) -> Result<Vec<LrcLine>, String> {
    // Optionally use Spotify to refine the search (falls back automatically)
    // let _spotify_id = crate::spotify::resolve_track_id(&title, &artist).await;

    let url = format!(
        "https://lrclib.net/api/get?artist_name={}&track_name={}&album_name={}&duration={}",
        urlencoding::encode(&artist),
        urlencoding::encode(&title),
        urlencoding::encode(&album),
        duration_secs as u32,
    );

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get(&url)
        .header("Lrclib-Client", "media-island/0.1.0")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("LRCLIB returned {}", resp.status()));
    }

    let data: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;

    if let Some(synced) = data["syncedLyrics"].as_str() {
        if !synced.is_empty() {
            return Ok(parse_lrc(synced));
        }
    }

    Err("No synced lyrics found for this track".to_string())
}

// ─── Playback controls ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn play_pause() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let session = get_current_session()?;
        let info = session.GetPlaybackInfo().map_err(|e| e.to_string())?;
        let status = info.PlaybackStatus().map_err(|e| e.to_string())?;
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus;
        if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
            session
                .TryPauseAsync()
                .map_err(|e| e.to_string())?
                .get()
                .map_err(|e| e.to_string())?;
        } else {
            session
                .TryPlayAsync()
                .map_err(|e| e.to_string())?
                .get()
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn next_track() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let session = get_current_session()?;
        session
            .TrySkipNextAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn prev_track() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let session = get_current_session()?;
        session
            .TrySkipPreviousAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn set_shuffle(enabled: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let session = get_current_session()?;
        session
            .TryChangeShuffleActiveAsync(enabled)
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn set_repeat(mode: RepeatMode) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Media::MediaPlaybackAutoRepeatMode;
        let session = get_current_session()?;
        let winrt_mode = match mode {
            RepeatMode::Off => MediaPlaybackAutoRepeatMode::None,
            RepeatMode::One => MediaPlaybackAutoRepeatMode::Track,
            RepeatMode::All => MediaPlaybackAutoRepeatMode::List,
        };
        session
            .TryChangeAutoRepeatModeAsync(winrt_mode)
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn seek(position_secs: f64) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let session = get_current_session()?;
        // WinRT position is in 100-nanosecond intervals
        let position_100ns = (position_secs * 10_000_000.0) as i64;
        session
            .TryChangePlaybackPositionAsync(position_100ns)
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

// ─── Settings ─────────────────────────────────────────────────────────────────

#[tauri::command]
pub fn get_settings(app: tauri::AppHandle) -> Result<crate::settings::Settings, String> {
    Ok(crate::settings::load(&app))
}

#[tauri::command]
pub fn save_settings(
    app: tauri::AppHandle,
    settings: crate::settings::Settings,
) -> Result<(), String> {
    crate::settings::save(&app, &settings)?;
    crate::settings::apply_position(&app, &settings);
    Ok(())
}

// ─── Window region ────────────────────────────────────────────────────────────

#[tauri::command]
pub fn set_window_region(
    window: tauri::WebviewWindow,
    width: u32,
    height: u32,
) -> Result<(), String> {
    crate::window::set_window_region(&window, width, height);
    Ok(())
}

// ─── Helper ───────────────────────────────────────────────────────────────────

#[cfg(target_os = "windows")]
fn get_current_session(
) -> Result<windows::Media::Control::GlobalSystemMediaTransportControlsSession, String> {
    let manager = crate::media_session::SESSION_MANAGER
        .get()
        .ok_or_else(|| "Session manager not initialized".to_string())?;
    manager
        .GetCurrentSession()
        .map_err(|_| "No active media session".to_string())
}
