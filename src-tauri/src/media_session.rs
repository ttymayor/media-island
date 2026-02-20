use serde::{Deserialize, Serialize};
use std::sync::{Arc, OnceLock};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum RepeatMode {
    Off,
    One,
    All,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub thumbnail_base64: Option<String>,
    pub is_playing: bool,
    pub position_secs: f64,
    pub duration_secs: f64,
    pub shuffle: bool,
    pub repeat: RepeatMode,
}

impl Default for MediaState {
    fn default() -> Self {
        Self {
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            thumbnail_base64: None,
            is_playing: false,
            position_secs: 0.0,
            duration_secs: 0.0,
            shuffle: false,
            repeat: RepeatMode::Off,
        }
    }
}

/// Global session manager — populated once the WinRT listener starts.
pub static SESSION_MANAGER: OnceLock<
    windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager,
> = OnceLock::new();

/// Start the WinRT media session listener on a dedicated thread.
/// Emits `media://state` Tauri events on every change.
#[cfg(target_os = "windows")]
pub fn start_listener(app: AppHandle) {
    use windows::{
        Foundation::TypedEventHandler,
        Media::Control::GlobalSystemMediaTransportControlsSessionManager,
    };

    let manager = match GlobalSystemMediaTransportControlsSessionManager::RequestAsync() {
        Ok(op) => match op.get() {
            Ok(m) => m,
            Err(e) => {
                log::error!("Failed to get session manager: {e}");
                return;
            }
        },
        Err(e) => {
            log::error!("Failed to request session manager: {e}");
            return;
        }
    };

    SESSION_MANAGER.set(manager.clone()).ok();

    let app = Arc::new(app);

    // Emit state for the current session immediately
    if let Ok(session) = manager.GetCurrentSession() {
        setup_session_handlers(&session, Arc::clone(&app));
        emit_state(&session, &app);
    }

    // Listen for session changes (e.g., switching from Spotify to VLC)
    let app_for_session = Arc::clone(&app);
    let manager_for_session = manager.clone();
    let session_changed = TypedEventHandler::new(
        move |_: &Option<GlobalSystemMediaTransportControlsSessionManager>, _| {
            if let Ok(session) = manager_for_session.GetCurrentSession() {
                setup_session_handlers(&session, Arc::clone(&app_for_session));
                emit_state(&session, &app_for_session);
            }
            Ok(())
        },
    );
    if let Err(e) = manager.CurrentSessionChanged(&session_changed) {
        log::error!("Failed to subscribe to CurrentSessionChanged: {e}");
    }

    // Keep the thread alive so the event tokens aren't dropped
    loop {
        std::thread::sleep(std::time::Duration::from_secs(3600));
    }
}

#[cfg(target_os = "windows")]
fn setup_session_handlers(
    session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
    app: Arc<AppHandle>,
) {
    use windows::Foundation::TypedEventHandler;
    use windows::Media::Control::GlobalSystemMediaTransportControlsSession;

    let session = session.clone();

    // Media properties changed (title, artist, album art)
    {
        let app = Arc::clone(&app);
        let session_clone = session.clone();
        let handler = TypedEventHandler::<GlobalSystemMediaTransportControlsSession, _>::new(
            move |s: &Option<GlobalSystemMediaTransportControlsSession>, _| {
                let s = s.as_ref().unwrap_or(&session_clone);
                emit_state(s, &app);
                Ok(())
            },
        );
        let _ = session.MediaPropertiesChanged(&handler);
    }

    // Playback info changed (play/pause, shuffle, repeat)
    {
        let app = Arc::clone(&app);
        let session_clone = session.clone();
        let handler = TypedEventHandler::<GlobalSystemMediaTransportControlsSession, _>::new(
            move |s: &Option<GlobalSystemMediaTransportControlsSession>, _| {
                let s = s.as_ref().unwrap_or(&session_clone);
                emit_state(s, &app);
                Ok(())
            },
        );
        let _ = session.PlaybackInfoChanged(&handler);
    }

    // Timeline properties changed (position, duration)
    {
        let app = Arc::clone(&app);
        let session_clone = session.clone();
        let handler = TypedEventHandler::<GlobalSystemMediaTransportControlsSession, _>::new(
            move |s: &Option<GlobalSystemMediaTransportControlsSession>, _| {
                let s = s.as_ref().unwrap_or(&session_clone);
                emit_state(s, &app);
                Ok(())
            },
        );
        let _ = session.TimelinePropertiesChanged(&handler);
    }
}

#[cfg(target_os = "windows")]
fn emit_state(
    session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
    app: &AppHandle,
) {
    let state = build_state(session);
    if let Err(e) = app.emit("media://state", &state) {
        log::error!("Failed to emit media state: {e}");
    }
}

#[cfg(target_os = "windows")]
fn build_state(
    session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
) -> MediaState {
    use base64::Engine;
    use windows::{
        Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus,
        Media::MediaPlaybackAutoRepeatMode,
        Storage::Streams::DataReader,
    };

    let mut state = MediaState::default();

    // Media properties (title, artist, album, thumbnail) — async, block on result
    if let Ok(props_op) = session.TryGetMediaPropertiesAsync() {
        if let Ok(props) = props_op.get() {
            state.title = props.Title().unwrap_or_default().to_string();
            state.artist = props.Artist().unwrap_or_default().to_string();
            state.album = props.AlbumTitle().unwrap_or_default().to_string();

            // Read thumbnail
            if let Ok(thumb_ref) = props.Thumbnail() {
                if let Ok(stream_op) = thumb_ref.OpenReadAsync() {
                    if let Ok(stream) = stream_op.get() {
                        if let Ok(size) = stream.Size() {
                            let size = size as u32;
                            if size > 0 {
                                if let Ok(reader) = DataReader::CreateDataReader(&stream) {
                                    if let Ok(load_op) = reader.LoadAsync(size) {
                                        if load_op.get().is_ok() {
                                            let mut bytes = vec![0u8; size as usize];
                                            if reader.ReadBytes(&mut bytes).is_ok() {
                                                state.thumbnail_base64 = Some(
                                                    base64::engine::general_purpose::STANDARD
                                                        .encode(&bytes),
                                                );
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Playback info
    if let Ok(info) = session.GetPlaybackInfo() {
        let status = info
            .PlaybackStatus()
            .unwrap_or(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Stopped);
        state.is_playing =
            status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;

        state.shuffle = info
            .IsShuffleActive()
            .ok()
            .and_then(|b| b.Value().ok())
            .unwrap_or(false);

        let repeat_mode = info
            .AutoRepeatMode()
            .ok()
            .and_then(|m| m.Value().ok())
            .unwrap_or(MediaPlaybackAutoRepeatMode::None);
        state.repeat = match repeat_mode {
            MediaPlaybackAutoRepeatMode::Track => RepeatMode::One,
            MediaPlaybackAutoRepeatMode::List => RepeatMode::All,
            _ => RepeatMode::Off,
        };
    }

    // Timeline properties (position, duration)
    if let Ok(timeline) = session.GetTimelineProperties() {
        let pos = timeline.Position().unwrap_or_default();
        let end = timeline.EndTime().unwrap_or_default();
        // TimeSpan::Duration is in 100-nanosecond intervals
        state.position_secs = pos.Duration as f64 / 10_000_000.0;
        state.duration_secs = end.Duration as f64 / 10_000_000.0;
    }

    state
}

/// Non-Windows stub so the project compiles on other platforms.
#[cfg(not(target_os = "windows"))]
pub fn start_listener(_app: AppHandle) {
    log::warn!("Media session listener is only supported on Windows.");
}
