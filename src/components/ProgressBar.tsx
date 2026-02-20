import { invoke } from "@tauri-apps/api/core";
import { useMediaStore } from "../store/mediaStore";
import { useProgress } from "../hooks/useProgress";

function fmt(secs: number): string {
  if (!isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ProgressBar() {
  const { current, duration } = useProgress();
  const setPositionOptimistic = useMediaStore((s) => s.setPositionOptimistic);

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const target = Math.max(0, Math.min(ratio * duration, duration));
    setPositionOptimistic(target);
    invoke("seek", { positionSecs: target });
  }

  return (
    <div className="w-full px-1">
      <div className="progress-track" onClick={handleClick}>
        <div
          className="progress-fill"
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-white/40 text-[9px] tabular-nums">{fmt(current)}</span>
        <span className="text-white/40 text-[9px] tabular-nums">{fmt(duration)}</span>
      </div>
    </div>
  );
}
