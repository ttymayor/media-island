import { invoke } from "@tauri-apps/api/core";
import { useMediaStore, type RepeatMode } from "../store/mediaStore";

export function ToggleBadges() {
  const shuffle = useMediaStore((s) => s.shuffle);
  const repeat = useMediaStore((s) => s.repeat);

  function toggleShuffle() {
    invoke("set_shuffle", { enabled: !shuffle });
  }

  function cycleRepeat() {
    const next: RepeatMode =
      repeat === "off" ? "all" : repeat === "all" ? "one" : "off";
    invoke("set_repeat", { mode: next === "off" ? "Off" : next === "one" ? "One" : "All" });
  }

  return (
    <div className="flex items-center gap-1">
      {/* Shuffle */}
      <button
        onClick={toggleShuffle}
        title="Shuffle"
        className={`w-6 h-6 flex items-center justify-center rounded-full transition-all duration-150
          active:scale-90 cursor-pointer relative
          ${shuffle ? "text-green-400" : "text-white/40 hover:text-white/70"}`}
      >
        <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current">
          <path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" />
        </svg>
      </button>

      {/* Repeat */}
      <button
        onClick={cycleRepeat}
        title={`Repeat: ${repeat}`}
        className={`w-6 h-6 flex items-center justify-center rounded-full transition-all duration-150
          active:scale-90 cursor-pointer relative
          ${repeat !== "off" ? "text-green-400" : "text-white/40 hover:text-white/70"}`}
      >
        {repeat === "one" ? (
          <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current">
            <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current">
            <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
          </svg>
        )}
        {repeat === "one" && (
          <span className="absolute -top-0.5 -right-0.5 text-[6px] font-bold leading-none">
            1
          </span>
        )}
      </button>
    </div>
  );
}
