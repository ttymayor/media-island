import { useMediaStore } from "../store/mediaStore";

export function TrackInfo() {
  const title = useMediaStore((s) => s.title);
  const artist = useMediaStore((s) => s.artist);
  const thumbnailBase64 = useMediaStore((s) => s.thumbnailBase64);

  return (
    <div className="flex items-center gap-2.5 min-w-0 flex-1">
      {/* Album art */}
      <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-white/10">
        {thumbnailBase64 ? (
          <img
            src={`data:image/jpeg;base64,${thumbnailBase64}`}
            alt="Album art"
            className="w-full h-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-white/30 fill-current"
            >
              <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
            </svg>
          </div>
        )}
      </div>

      {/* Title + Artist */}
      <div className="flex flex-col min-w-0">
        <span
          className="text-white text-xs font-semibold leading-tight truncate"
          title={title}
        >
          {title || "Nothing playing"}
        </span>
        <span
          className="text-white/50 text-[10px] leading-tight truncate mt-0.5"
          title={artist}
        >
          {artist}
        </span>
      </div>
    </div>
  );
}
