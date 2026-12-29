
"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, AlertCircle, PlayCircle } from "lucide-react";

type Props = {
  title: string;
  playbackUrl: string;
};

export default function SecureCloudflarePlayer({
  title,
  playbackUrl,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !playbackUrl) {
      setLoading(false);
      setError("Video playback URL is unavailable.");
      return;
    }

    setLoading(true);
    setError("");

    const handleReady = () => {
      setLoading(false);
      setError("");
    };

    const handleError = () => {
      setLoading(false);

      const mediaError = video.error;

      console.error("Cloudflare video playback error:", {
        code: mediaError?.code,
        message: mediaError?.message,
        playbackUrl,
      });

      setError(
        mediaError?.code === 4
          ? "This video format or playback URL is not supported."
          : "Unable to load this video. Please check the Cloudflare file URL and try again."
      );
    };

    video.addEventListener("canplay", handleReady);
    video.addEventListener("error", handleError);

    video.src = playbackUrl;
    video.load();

    return () => {
      video.pause();
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("error", handleError);
      video.removeAttribute("src");
      video.load();
    };
  }, [playbackUrl]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
      <video
        ref={videoRef}
        className="h-full w-full"
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload"
        aria-label={title}
      />

      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 text-white">
          <Loader2 size={34} className="animate-spin text-teal-400" />
          <p className="text-sm">Loading video...</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 px-5 text-center text-white">
          <AlertCircle size={36} className="text-red-400" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
          <PlayCircle size={14} className="text-teal-400" />
          Cloudflare R2 Streaming
        </div>
      )}
    </div>
  );
}
