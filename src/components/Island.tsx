import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { useMediaSession } from "../hooks/useMediaSession";
import { useMediaStore } from "../store/mediaStore";
import { TrackInfo } from "./TrackInfo";
import { Controls } from "./Controls";
import { ProgressBar } from "./ProgressBar";
import { LyricsView } from "./LyricsView";
import { ToggleBadges } from "./ToggleBadges";

const COLLAPSED_W = 400;
const COLLAPSED_H = 60;
const EXPANDED_W = 400;
const EXPANDED_H = 420;

export function Island() {
  useMediaSession();

  const title = useMediaStore((s) => s.title);
  const [expanded, setExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const prevTitle = useRef("");

  // Collapse when track stops / clears
  useEffect(() => {
    if (!title && expanded) {
      collapse();
    }
  }, [title]);

  // Reset lyrics panel when track changes
  useEffect(() => {
    if (title && title !== prevTitle.current) {
      prevTitle.current = title;
    }
  }, [title]);

  async function expand() {
    setExpanded(true);
    setShowLyrics(true);
    const appWindow = getCurrentWindow();
    await appWindow.setSize(new LogicalSize(EXPANDED_W, EXPANDED_H));
    invoke("set_window_region", { width: EXPANDED_W, height: EXPANDED_H });
  }

  async function collapse() {
    setShowLyrics(false);
    setExpanded(false);
    const appWindow = getCurrentWindow();
    await appWindow.setSize(new LogicalSize(COLLAPSED_W, COLLAPSED_H));
    invoke("set_window_region", { width: COLLAPSED_W, height: COLLAPSED_H });
  }

  function toggle() {
    if (expanded) {
      collapse();
    } else {
      expand();
    }
  }

  return (
    <div
      className="flex items-start justify-center w-full h-screen pt-0"
      style={{ background: "transparent" }}
    >
      <div
        className="island-pill flex flex-col overflow-hidden"
        style={{
          width: COLLAPSED_W,
          transition: "height 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.2s ease",
          height: expanded ? EXPANDED_H : COLLAPSED_H,
        }}
      >
        {/* Collapsed bar — always visible */}
        <div
          className="flex items-center gap-2 px-3 shrink-0"
          style={{ height: COLLAPSED_H }}
        >
          <TrackInfo />
          <Controls />
          <ToggleBadges />

          {/* Expand / collapse toggle */}
          <button
            onClick={toggle}
            title={expanded ? "Collapse" : "Expand lyrics"}
            className="w-6 h-6 flex items-center justify-center rounded-full
              text-white/40 hover:text-white/70 hover:bg-white/10
              transition-all duration-150 active:scale-90 cursor-pointer shrink-0"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 fill-current"
              style={{
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.3s ease",
              }}
            >
              <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
            </svg>
          </button>
        </div>

        {/* Progress bar — visible when expanded */}
        {expanded && (
          <div className="px-3 pb-1 shrink-0">
            <ProgressBar />
          </div>
        )}

        {/* Lyrics panel */}
        {showLyrics && (
          <div className="flex-1 min-h-0">
            <LyricsView />
          </div>
        )}
      </div>
    </div>
  );
}
