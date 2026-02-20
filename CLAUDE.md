# CLAUDE.md

## Project Overview

A Windows **Status Island** desktop widget built with Tauri, displaying Spotify playback
information in a floating, always-on-top, transparent overlay anchored to the top of the screen.

**Core features:**
- Current track info (title, artist, album art)
- Playback controls (previous, play/pause, next, shuffle, repeat)
- Progress bar with seek support
- Synced lyrics (LRC format via LRCLIB)
- Non-focus-stealing window behavior

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Tauri 2.x |
| Frontend | React + TypeScript |
| Styling | Tailwind CSS + CSS animations |
| Backend | Rust |
| Media Info | Windows Media Session API (WinRT via `windows-rs`) |
| Track Metadata | Spotify Web API (PKCE OAuth — for track ID lookup) |
| Lyrics | LRCLIB public API |

---

## Repository Structure

```
/
├── src/                        # React frontend
│   ├── components/
│   │   ├── Island.tsx          # Root island container & expand/collapse logic
│   │   ├── TrackInfo.tsx       # Album art, title, artist
│   │   ├── Controls.tsx        # Playback control buttons
│   │   ├── ProgressBar.tsx     # Seek bar + timestamps
│   │   ├── LyricsView.tsx      # Scrolling synced lyrics
│   │   └── ToggleBadges.tsx    # Shuffle / repeat state indicators
│   ├── hooks/
│   │   ├── useMediaSession.ts  # Tauri event listener for Rust-emitted state
│   │   ├── useProgress.ts      # Client-side progress interpolation
│   │   └── useLyrics.ts        # Fetch + parse LRC, sync to playback position
│   ├── store/                  # Zustand global state
│   └── main.tsx
├── src-tauri/
│   ├── src/
│   │   ├── main.rs             # Tauri app entry, window setup
│   │   ├── media_session.rs    # WinRT GlobalSystemMediaTransportControls
│   │   ├── spotify.rs          # Spotify Web API client (track ID fetch)
│   │   ├── window.rs           # Win32 window flags (no-activate, topmost, click-through regions)
│   │   └── commands.rs         # Tauri commands exposed to frontend
│   └── Cargo.toml
├── AGENTS.md
└── tauri.conf.json
```

---

## Architecture & Data Flow

```
WinRT Media Session
        │  (real-time events: title, artist, status, position)
        ▼
 media_session.rs  ──────────────────────────────────────────────▶  Frontend
        │                                                          (Tauri events)
        │  track title + artist
        ▼
  spotify.rs  →  Spotify Web API  →  track_id
        │
        ▼
  LRCLIB API  →  LRC lyrics for track_id
        │
        ▼
  commands.rs  →  Tauri command `get_lyrics`  →  Frontend
```

**Key design principle:** WinRT handles all real-time state (no polling lag).
Spotify Web API is only called once per track change to resolve the track ID for lyrics lookup.

---

## Tauri Window Configuration

`tauri.conf.json` window settings:

```json
{
  "label": "main",
  "decorations": false,
  "transparent": true,
  "alwaysOnTop": true,
  "skipTaskbar": true,
  "resizable": false,
  "width": 400,
  "height": 60,
  "x": null,
  "y": 0
}
```

Width/height will be dynamically adjusted via `appWindow.setSize()` when the island expands
to show lyrics or controls.

---

## Rust — Win32 Window Flags

After window creation, apply the following via `windows-rs` in `window.rs`:

```rust
// Prevent focus steal on click
SetWindowLongPtrW(hwnd, GWL_EXSTYLE,
    GetWindowLongPtrW(hwnd, GWL_EXSTYLE) | WS_EX_NOACTIVATE as isize | WS_EX_TOOLWINDOW as isize
);

// Keep topmost, no size/move, no activate
SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0,
    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE
);
```

Click-through for the transparent background region should be toggled via `SetWindowRgn` or
`WM_NCHITTEST` based on island expand state.

---

## Rust — WinRT Media Session

`media_session.rs` responsibilities:

- Subscribe to `GlobalSystemMediaTransportControlsSessionManager` session changed events
- On each update, emit a Tauri event `media://state` with the following payload:
  ```rust
  pub struct MediaState {
      pub title: String,
      pub artist: String,
      pub album: String,
      pub thumbnail_base64: Option<String>,
      pub is_playing: bool,
      pub position_secs: f64,
      pub duration_secs: f64,
      pub shuffle: bool,
      pub repeat: RepeatMode,  // Off | One | All
  }
  ```
- Expose Tauri commands for control actions:
  - `play_pause()`
  - `next_track()`
  - `prev_track()`
  - `set_shuffle(enabled: bool)`
  - `set_repeat(mode: RepeatMode)`
  - `seek(position_secs: f64)` — via `TryChangePlaybackPositionAsync`

---

## Frontend — Progress Bar

Do **not** poll Rust for position on every frame. Instead:

1. On `media://state` event, record `position_secs` + `Date.now()` as `syncedAt`
2. Use `useProgress` hook with `requestAnimationFrame` to compute:
   ```ts
   const elapsed = (Date.now() - syncedAt) / 1000
   const current = isPlaying ? positionSecs + elapsed : positionSecs
   ```
3. On seek, call `invoke('seek', { positionSecs: target })` and optimistically update local state

---

## Frontend — Lyrics Sync

`useLyrics` hook:

1. On track change, call `invoke('get_lyrics', { title, artist })` → returns parsed `LrcLine[]`
   ```ts
   interface LrcLine {
     timeSecs: number
     text: string
   }
   ```
2. Use `useProgress` current position to find the active line index:
   ```ts
   const activeIndex = lines.findLastIndex(l => l.timeSecs <= currentSecs)
   ```
3. `LyricsView` uses `scrollIntoView({ behavior: 'smooth' })` on the active line ref

LRCLIB endpoint: `GET https://lrclib.net/api/get?artist_name={artist}&track_name={title}`

---

## Spotify Web API Usage

Only used to resolve a **Spotify Track ID** from title + artist, so that LRCLIB results are
more accurate. Flow:

1. Authenticate once via PKCE OAuth (store token in Tauri's secure store)
2. On track change: `GET /v1/search?q=track:{title} artist:{artist}&type=track&limit=1`
3. Extract `items[0].id` and pass to `get_lyrics` command

If Spotify auth is unavailable, fall back to passing raw title + artist directly to LRCLIB.

---

## Coding Conventions

- All Tauri commands must return `Result<T, String>` — serialize errors as strings for frontend
- Frontend state updates from Rust events must be handled in a single Zustand `useMediaStore`
- CSS animations for island expand/collapse must use `transition` on `height` + `opacity`, not JS
- Avoid `unwrap()` in Rust async paths; use `?` and log errors via `log::error!`
- Use `tokio::sync::watch` channel to broadcast WinRT events to the Tauri event emitter thread

---

## Development Notes

- WinRT bindings require Windows SDK; build will fail on non-Windows machines
- Use `cfg(target_os = "windows")` guards around all Win32/WinRT code
- For hot-reload during dev, the island can be positioned in the center of screen;
  only snap to top-0 in release builds or when a `--production` flag is passed
- Test lyrics sync with tracks that have known LRC files on LRCLIB before optimizing scroll UX
