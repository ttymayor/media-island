pub mod commands;
pub mod media_session;
pub mod settings;
pub mod spotify;
pub mod window;

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    Manager,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::play_pause,
            commands::next_track,
            commands::prev_track,
            commands::set_shuffle,
            commands::set_repeat,
            commands::seek,
            commands::get_lyrics,
            commands::set_window_region,
            commands::get_settings,
            commands::save_settings,
        ])
        .setup(|app| {
            // ── Island window ──────────────────────────────────────────────
            let window = app
                .get_webview_window("main")
                .expect("main window must exist");

            // Apply saved position, then Win32 no-activate / topmost flags
            let saved = settings::load(app.handle());
            settings::apply_position(app.handle(), &saved);
            window::setup_window(&window);

            // ── System tray ────────────────────────────────────────────────
            let settings_i =
                MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
            let show_hide_i = MenuItem::with_id(
                app,
                "show_hide",
                "Show / Hide Island",
                true,
                None::<&str>,
            )?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_i = PredefinedMenuItem::quit(app, Some("Quit"))?;

            let menu =
                Menu::with_items(app, &[&settings_i, &sep1, &show_hide_i, &sep2, &quit_i])?;

            let icon = app
                .default_window_icon()
                .cloned()
                .expect("no default app icon");

            let _tray = TrayIconBuilder::with_id("main")
                .icon(icon)
                .menu(&menu)
                .tooltip("Media Island")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "settings" => open_settings_window(app),
                    "show_hide" => toggle_island(app),
                    _ => {}
                })
                .build(app)?;

            // ── WinRT media session listener ───────────────────────────────
            let app_handle = app.handle().clone();
            std::thread::spawn(move || {
                media_session::start_listener(app_handle);
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// ── Tray helpers ──────────────────────────────────────────────────────────────

fn open_settings_window(app: &tauri::AppHandle) {
    // Reuse an existing settings window if already open
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        return;
    }

    let _ = tauri::WebviewWindowBuilder::new(
        app,
        "settings",
        tauri::WebviewUrl::App("index.html?page=settings".into()),
    )
    .title("Media Island — Settings")
    .inner_size(520.0, 480.0)
    .resizable(false)
    .center()
    .build();
}

fn toggle_island(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            let _ = window.show();
        }
    }
}
