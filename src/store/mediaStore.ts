import { create } from "zustand";

export type RepeatMode = "off" | "one" | "all";

export interface MediaState {
  title: string;
  artist: string;
  album: string;
  thumbnailBase64: string | null;
  isPlaying: boolean;
  positionSecs: number;
  durationSecs: number;
  shuffle: boolean;
  repeat: RepeatMode;
  /** The Date.now() timestamp when positionSecs was last synced from Rust. */
  syncedAt: number;
}

interface MediaStore extends MediaState {
  setMediaState: (state: Omit<MediaState, "syncedAt">) => void;
  setPositionOptimistic: (positionSecs: number) => void;
}

export const useMediaStore = create<MediaStore>((set) => ({
  title: "",
  artist: "",
  album: "",
  thumbnailBase64: null,
  isPlaying: false,
  positionSecs: 0,
  durationSecs: 0,
  shuffle: false,
  repeat: "off",
  syncedAt: Date.now(),

  setMediaState: (state) =>
    set({
      ...state,
      syncedAt: Date.now(),
    }),

  setPositionOptimistic: (positionSecs) =>
    set({ positionSecs, syncedAt: Date.now() }),
}));
