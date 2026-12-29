
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  PlayCircle,
  RefreshCw,
} from "lucide-react";

type SecureR2PlayerProps = {
  resourceId: string;
  title: string;
};

export default function SecureR2Player({
  resourceId,
  title,
}: SecureR2PlayerProps) {
  const [playbackUrl, setPlaybackUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const preparePlayback = useCallback(async () => {
    setLoading(true);
    setError("");
    setPlaybackUrl("");

    try {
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
        result.provider !== "r2" ||
        typeof result.playbackUrl !== "string" ||
        !result.playbackUrl
      ) {
        throw new Error(
          "Cloudflare R2 did not return a valid playback URL."
        );
      }

      setPlaybackUrl(result.playbackUrl);
    } catch (err) {
      console.error("Cloudflare R2 playback error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to prepare video playback."
      );
    } finally {
      setLoading(false);
    }
  }, [resourceId]);

  useEffect(() => {
    void preparePlayback();
  }, [preparePlayback, retry]);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">

      {playbackUrl && (
        <video
          key={playbackUrl}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          className="h-full w-full bg-black"
          src={playbackUrl}
          aria-label={title}
          onError={() => {
            setError(
              "Video playback failed. Check the R2 file, permissions, and video format."
            );
            setPlaybackUrl("");
          }}
        >
          Your browser does not support HTML5 video playback.
        </video>
      )}

      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 text-white">
          <Loader2
            size={36}
            className="animate-spin text-teal-400"
          />
          <p className="text-sm">
            Preparing secure video playback...
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 px-5 text-center text-white">
          <AlertCircle
            size={36}
            className="text-amber-400"
          />

          <p className="text-sm font-semibold">
            Video unavailable
          </p>

          <p className="max-w-md text-xs text-slate-400">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold hover:bg-blue-600"
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      )}

      {playbackUrl && !loading && !error && (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
          <PlayCircle size={14} className="text-teal-400" />
          Secure Cloudflare R2 streaming
        </div>
      )}
    </div>
  );
}
