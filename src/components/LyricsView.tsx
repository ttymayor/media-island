import { useEffect, useRef } from "react";
import { useLyrics } from "../hooks/useLyrics";

export function LyricsView() {
  const { lines, activeIndex, loading, error } = useLyrics();
  const activeRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Smooth-scroll the active lyric line into view
  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeIndex]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="text-white/30 text-xs">Loading lyrics…</span>
      </div>
    );
  }

  if (error || lines.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <span className="text-white/20 text-xs">No lyrics available</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="overflow-y-auto h-full px-4 py-3 mask-y-from-80%"
      style={{
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
        scrollbarWidth: "none",
      }}
    >
      <div className="flex flex-col items-center gap-3 py-12">
        {lines.map((line, i) => {
          const isActive = i === activeIndex;
          return (
            <div
              key={i}
              ref={isActive ? activeRef : undefined}
              className={`lyric-line text-center text-sm font-medium leading-snug max-w-[320px]
                ${isActive ? "active" : "inactive"}`}
            >
              {line.text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
