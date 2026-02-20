#[cfg(target_os = "windows")]
use tauri::WebviewWindow;

/// Apply Win32 window flags and center the window horizontally at y=0.
#[cfg(target_os = "windows")]
pub fn setup_window(window: &WebviewWindow) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use windows::Win32::{
        Foundation::HWND,
        UI::WindowsAndMessaging::{
            GetWindowLongPtrW, GWL_EXSTYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
            SetWindowLongPtrW, SetWindowPos, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
        },
    };

    // Center horizontally, snap to the top of the primary monitor
    if let Ok(Some(monitor)) = window.current_monitor() {
        let screen_width = monitor.size().width;
        let win_width = 400u32;
        let x = ((screen_width.saturating_sub(win_width)) / 2) as i32;
        let _ = window.set_position(tauri::LogicalPosition::new(x, 0));
    }

    let hwnd = match window.window_handle() {
        Ok(h) => match h.as_ref() {
            RawWindowHandle::Win32(w) => HWND(w.hwnd.get() as *mut core::ffi::c_void),
            _ => return,
        },
        Err(_) => return,
    };

    unsafe {
        // Add WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW so the island never steals focus
        let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        SetWindowLongPtrW(
            hwnd,
            GWL_EXSTYLE,
            ex_style | WS_EX_NOACTIVATE.0 as isize | WS_EX_TOOLWINDOW.0 as isize,
        );

        // Enforce topmost without triggering an activation
        let _ = SetWindowPos(
            hwnd,
            HWND_TOPMOST,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

/// Update the click-through region to match the visible island area.
/// Both `SetWindowRgn` and `HGDIOBJ` live in Win32::Graphics::Gdi.
#[cfg(target_os = "windows")]
pub fn set_window_region(window: &WebviewWindow, width: u32, height: u32) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use windows::Win32::{
        Foundation::{BOOL, HWND},
        Graphics::Gdi::{CreateRectRgn, DeleteObject, HGDIOBJ, HRGN, SetWindowRgn},
    };

    let hwnd = match window.window_handle() {
        Ok(h) => match h.as_ref() {
            RawWindowHandle::Win32(w) => HWND(w.hwnd.get() as *mut core::ffi::c_void),
            _ => return,
        },
        Err(_) => return,
    };

    unsafe {
        let region: HRGN = CreateRectRgn(0, 0, width as i32, height as i32);
        let _ = SetWindowRgn(hwnd, region, BOOL(1));
        // HRGN and HGDIOBJ are both *mut c_void wrappers — cast directly
        let _ = DeleteObject(HGDIOBJ(region.0));
    }
}

#[cfg(not(target_os = "windows"))]
pub fn setup_window(_window: &tauri::WebviewWindow) {}

#[cfg(not(target_os = "windows"))]
pub fn set_window_region(_window: &tauri::WebviewWindow, _width: u32, _height: u32) {}
