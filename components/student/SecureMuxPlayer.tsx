
"use client";

import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  Loader2,
  AlertCircle,
  PlayCircle,
} from "lucide-react";

type SecureMuxPlayerProps = {
  resourceId: string;
  title: string;
};

export default function SecureMuxPlayer({
  resourceId,
  title,
}: SecureMuxPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playbackReady, setPlaybackReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let hls: Hls | null = null;
    let video: HTMLVideoElement | null = null;

    const initializePlayer = async () => {
      try {
        setLoading(true);
        setError("");
        setPlaybackReady(false);

        const response = await fetch(
          `/api/student/resources/${encodeURIComponent(resourceId)}/playback-token`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: {
              Accept: "application/json",
            },
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error || "Unable to authorize video playback."
          );
        }

        if (
          !result.playbackId ||
          !result.token
        ) {
          throw new Error("Secure playback credentials are missing.");
        }

        if (cancelled) return;

        video = videoRef.current;

        if (!video) return;

        const streamUrl =
          `https://stream.mux.com/${encodeURIComponent(result.playbackId)}.m3u8` +
          `?token=${encodeURIComponent(result.token)}`;

        const handleReady = () => {
          if (cancelled) return;

          setLoading(false);
          setPlaybackReady(true);
        };

        if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = streamUrl;
          video.addEventListener("loadedmetadata", handleReady);

          video.addEventListener("error", () => {
            if (!cancelled) {
              setLoading(false);
              setError("Unable to load this video. Please try again.");
            }
          });

          video.load();
          return;
        }

        if (Hls.isSupported()) {
          hls = new Hls({
            enableWorker: true,
            capLevelToPlayerSize: true,
            maxBufferLength: 30,
          });

          hls.loadSource(streamUrl);
          hls.attachMedia(video);

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            handleReady();
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (!data.fatal || cancelled) return;

            console.error("Mux HLS playback error:", data);

            setLoading(false);
            setError(
              "Video playback failed. Please refresh and try again."
            );
          });

          return;
        }

        throw new Error(
          "Your browser does not support HLS video playback."
        );

      } catch (err) {
        if (cancelled) return;

        console.error("Secure Mux player error:", err);

        setLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to start video playback."
        );
      }
    };

    void initializePlayer();

    return () => {
      cancelled = true;

      if (hls) {
        hls.destroy();
      }

      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [resourceId]);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">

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
          <Loader2
            size={34}
            className="animate-spin text-teal-400"
          />

          <p className="text-sm">
            Preparing secure video playback...
          </p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 px-5 text-center text-white">
          <AlertCircle
            size={36}
            className="text-red-400"
          />

          <p className="text-sm">{error}</p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold hover:bg-blue-600"
          >
            Refresh page
          </button>
        </div>
      )}

      {playbackReady && (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
          <PlayCircle size={14} className="text-teal-400" />
          Secure streaming
        </div>
      )}

    </div>
  );
}
