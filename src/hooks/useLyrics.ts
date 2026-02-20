import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useMediaStore } from "../store/mediaStore";
import { useProgress } from "./useProgress";

export interface LrcLine {
  timeSecs: number;
  text: string;
}

interface RustLrcLine {
  timeSecs: number;
  text: string;
}

/**
 * Fetches synced lyrics for the current track and returns the active line index
 * based on the current playback position.
 */
export function useLyrics() {
  const title = useMediaStore((s) => s.title);
  const artist = useMediaStore((s) => s.artist);
  const album = useMediaStore((s) => s.album);
  const durationSecs = useMediaStore((s) => s.durationSecs);

  const [lines, setLines] = useState<LrcLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prevTrackRef = useRef("");

  const { current: currentSecs } = useProgress();

  // Fetch lyrics whenever track changes
  useEffect(() => {
    const trackKey = `${title}|${artist}`;
    if (!title || !artist || trackKey === prevTrackRef.current) return;

    prevTrackRef.current = trackKey;
    setLines([]);
    setError(null);
    setLoading(true);

    invoke<RustLrcLine[]>("get_lyrics", {
      title,
      artist,
      album,
      durationSecs,
    })
      .then((raw) => {
        setLines(raw.map((l) => ({ timeSecs: l.timeSecs, text: l.text })));
        setLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, [title, artist, album, durationSecs]);

  // Active line: last line whose timestamp is <= current position
  const activeIndex =
    lines.length > 0
      ? [...lines].reduce((best, line, i) => {
          return line.timeSecs <= currentSecs ? i : best;
        }, -1)
      : -1;

  return { lines, activeIndex, loading, error };
}
