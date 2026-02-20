import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useMediaStore, type RepeatMode } from "../store/mediaStore";

interface RustMediaState {
  title: string;
  artist: string;
  album: string;
  thumbnailBase64: string | null;
  isPlaying: boolean;
  positionSecs: number;
  durationSecs: number;
  shuffle: boolean;
  repeat: "Off" | "One" | "All";
}

function mapRepeat(r: "Off" | "One" | "All"): RepeatMode {
  switch (r) {
    case "One":
      return "one";
    case "All":
      return "all";
    default:
      return "off";
  }
}

/**
 * Subscribe to `media://state` events emitted by the Rust backend.
 * Keeps the Zustand store in sync with WinRT media session state.
 */
export function useMediaSession() {
  const setMediaState = useMediaStore((s) => s.setMediaState);

  useEffect(() => {
    const unlisten = listen<RustMediaState>("media://state", (event) => {
      const p = event.payload;
      setMediaState({
        title: p.title,
        artist: p.artist,
        album: p.album,
        thumbnailBase64: p.thumbnailBase64,
        isPlaying: p.isPlaying,
        positionSecs: p.positionSecs,
        durationSecs: p.durationSecs,
        shuffle: p.shuffle,
        repeat: mapRepeat(p.repeat),
      });
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [setMediaState]);
}
