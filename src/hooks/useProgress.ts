import { useState, useEffect, useRef } from "react";
import { useMediaStore } from "../store/mediaStore";

/**
 * Client-side progress interpolation using requestAnimationFrame.
 * Avoids polling Rust for position on every frame — instead we extrapolate
 * from the last synced position + elapsed wall-clock time.
 */
export function useProgress() {
  const positionSecs = useMediaStore((s) => s.positionSecs);
  const durationSecs = useMediaStore((s) => s.durationSecs);
  const isPlaying = useMediaStore((s) => s.isPlaying);
  const syncedAt = useMediaStore((s) => s.syncedAt);

  const [current, setCurrent] = useState(positionSecs);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const tick = () => {
      if (isPlaying) {
        const elapsed = (Date.now() - syncedAt) / 1000;
        const computed = Math.min(positionSecs + elapsed, durationSecs);
        setCurrent(computed);
      } else {
        setCurrent(positionSecs);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [positionSecs, durationSecs, isPlaying, syncedAt]);

  return { current, duration: durationSecs };
}
