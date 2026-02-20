import { invoke } from "@tauri-apps/api/core";
import { useMediaStore } from "../store/mediaStore";

function IconButton({
  onClick,
  title,
  children,
  active,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-7 h-7 flex items-center justify-center rounded-full transition-all duration-150
        hover:bg-white/10 active:scale-90 cursor-pointer
        ${active ? "text-green-400" : "text-white/70 hover:text-white"}`}
    >
      {children}
    </button>
  );
}

export function Controls() {
  const isPlaying = useMediaStore((s) => s.isPlaying);

  return (
    <div className="flex items-center gap-1">
      <IconButton title="Previous" onClick={() => invoke("prev_track")}>
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
          <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
        </svg>
      </IconButton>

      <button
        onClick={() => invoke("play_pause")}
        title={isPlaying ? "Pause" : "Play"}
        className="w-8 h-8 flex items-center justify-center rounded-full bg-white/90 hover:bg-white
          text-black transition-all duration-150 active:scale-90 cursor-pointer shrink-0"
      >
        {isPlaying ? (
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current ml-0.5">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      <IconButton title="Next" onClick={() => invoke("next_track")}>
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
          <path d="M6 18l8.5-6L6 6v12zm8.5-6 3.5 2.5V9.5L14.5 12z" />
          <path d="M16 6h2v12h-2z" />
        </svg>
      </IconButton>
    </div>
  );
}
