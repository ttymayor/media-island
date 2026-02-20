import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

interface Settings {
  spotifyClientId: string;
  windowPosition: "left" | "center" | "right";
  windowYOffset: number;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <h2 className="text-[11px] font-semibold tracking-widest uppercase text-white/40 mb-3">
        {title}
      </h2>
      <div className="bg-white/5 rounded-xl border border-white/8 p-4 space-y-3">
        {children}
      </div>
    </div>
  );
}

function PositionButton({
  value,
  current,
  label,
  onClick,
}: {
  value: string;
  current: string;
  label: string;
  onClick: () => void;
}) {
  const active = value === current;
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer
        ${active
          ? "bg-white text-black"
          : "bg-white/8 text-white/60 hover:bg-white/12 hover:text-white/80"
        }`}
    >
      {label}
    </button>
  );
}

export function SettingsDashboard() {
  const [settings, setSettings] = useState<Settings>({
    spotifyClientId: "",
    windowPosition: "center",
    windowYOffset: 0,
  });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    invoke<Settings>("get_settings")
      .then((s) => {
        setSettings(s);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setStatus("saving");
    try {
      await invoke("save_settings", { settings });
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (e) {
      setErrorMsg(String(e));
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
    }
  }

  function handleClose() {
    getCurrentWindow().close();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111] flex items-center justify-center">
        <span className="text-white/40 text-sm">Loading…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111] text-white font-sans">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-white/8">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current text-white/70">
              <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white">Media Island</h1>
            <p className="text-[11px] text-white/40">Settings</p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-5 overflow-y-auto" style={{ maxHeight: "calc(100vh - 128px)" }}>
        {/* Spotify Integration */}
        <Section title="Spotify Integration">
          <div>
            <label className="block text-xs text-white/60 mb-1.5">
              Client ID
            </label>
            <input
              type="text"
              value={settings.spotifyClientId}
              onChange={(e) => update("spotifyClientId", e.target.value)}
              placeholder="Paste your Spotify Client ID here…"
              className="w-full bg-white/8 border border-white/12 rounded-lg px-3 py-2
                text-xs text-white placeholder-white/25 outline-none
                focus:border-white/30 focus:bg-white/10 transition-colors"
            />
            <p className="text-[10px] text-white/30 mt-1.5 leading-relaxed">
              Optional. Used to improve lyrics matching via Spotify search.
              Set <code className="text-white/50">SPOTIFY_ACCESS_TOKEN</code> env var to activate.
              Lyrics still work without this.
            </p>
          </div>
        </Section>

        {/* Window Position */}
        <Section title="Window Position">
          <div>
            <label className="block text-xs text-white/60 mb-2">
              Horizontal alignment
            </label>
            <div className="flex gap-2">
              <PositionButton
                value="left"
                current={settings.windowPosition}
                label="Left"
                onClick={() => update("windowPosition", "left")}
              />
              <PositionButton
                value="center"
                current={settings.windowPosition}
                label="Center"
                onClick={() => update("windowPosition", "center")}
              />
              <PositionButton
                value="right"
                current={settings.windowPosition}
                label="Right"
                onClick={() => update("windowPosition", "right")}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-white/60 mb-1.5">
              Y offset from top{" "}
              <span className="text-white/30">({settings.windowYOffset} px)</span>
            </label>
            <input
              type="range"
              min={0}
              max={120}
              step={1}
              value={settings.windowYOffset}
              onChange={(e) =>
                update("windowYOffset", parseInt(e.target.value, 10))
              }
              className="w-full accent-white h-1 cursor-pointer"
            />
            <div className="flex justify-between mt-1">
              <span className="text-[10px] text-white/25">0 px</span>
              <span className="text-[10px] text-white/25">120 px</span>
            </div>
          </div>
        </Section>

        {/* About */}
        <Section title="About">
          <div className="text-xs text-white/40 leading-relaxed space-y-1">
            <p>
              <span className="text-white/60">Version</span> 0.1.0
            </p>
            <p>
              <span className="text-white/60">Lyrics</span> LRCLIB public API
            </p>
            <p>
              <span className="text-white/60">Media info</span> Windows Media
              Session (WinRT)
            </p>
          </div>
        </Section>
      </div>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 px-6 py-4 border-t border-white/8 bg-[#111] flex items-center justify-between gap-3">
        <button
          onClick={handleClose}
          className="px-4 py-1.5 rounded-lg text-xs text-white/50 hover:text-white/80
            hover:bg-white/8 transition-all cursor-pointer"
        >
          Close
        </button>

        <div className="flex items-center gap-3">
          {status === "saved" && (
            <span className="text-xs text-green-400 animate-pulse">
              ✓ Saved
            </span>
          )}
          {status === "error" && (
            <span className="text-xs text-red-400" title={errorMsg}>
              ✗ Error saving
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={status === "saving"}
            className="px-5 py-1.5 rounded-lg text-xs font-semibold bg-white text-black
              hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed
              transition-all cursor-pointer active:scale-95"
          >
            {status === "saving" ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
