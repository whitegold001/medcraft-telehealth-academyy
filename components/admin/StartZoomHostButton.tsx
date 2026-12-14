
"use client";

import { useState } from "react";
import LiveClassNotifications from "@/components/student/LiveClassNotifications";
import { createClient } from "@/lib/supabase/client";

import {
  Video,
  ExternalLink,
  Loader2,
  AlertCircle,
} from "lucide-react";

type Props = {
  classId: string;
};

type StartResponse = {
  success?: boolean;
  startUrl?: string;
  error?: string;
};

export default function StartZoomHostButton({
  classId,
}: Props) {
  const [supabase] = useState(() => createClient());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleStart() {
    if (loading || !classId) return;

    setLoading(true);
    setError("");

    // Open the window immediately to avoid popup blocking.

    const hostWindow = window.open(
      "about:blank",
      "_blank"
    );

    if (!hostWindow) {
      setLoading(false);

      setError(
        "Allow pop-ups for MedCraft before starting the class."
      );

      return;
    }

    try {
      hostWindow.document.title =
        "Preparing MedCraft Zoom Class";

      // 1. Verify administrator login.

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (
        sessionError ||
        !session?.access_token
      ) {
        hostWindow.close();

        window.location.href = "/admin/login";

        return;
      }

      // 2. Retrieve fresh Zoom host URL.

      const response = await fetch(
        "/api/admin/live-classes/start",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization:
              `Bearer ${session.access_token}`,
          },

          cache: "no-store",

          body: JSON.stringify({
            classId,
          }),
        }
      );

      const result =
        (await response.json()) as StartResponse;

      if (
        !response.ok ||
        !result.success ||
        !result.startUrl
      ) {
        throw new Error(
          result.error ||
          "Unable to retrieve the Zoom host link."
        );
      }

      // 3. Verify the URL belongs to Zoom.

      const zoomUrl = new URL(result.startUrl);

      const trusted =
        zoomUrl.protocol === "https:" &&
        (
          zoomUrl.hostname === "zoom.us" ||
          zoomUrl.hostname.endsWith(".zoom.us")
        );

      if (!trusted) {
        throw new Error(
          "The returned host link is not a valid Zoom URL."
        );
      }

      // 4. Open Zoom.

      hostWindow.location.replace(
        zoomUrl.toString()
      );

    } catch (err) {
      hostWindow.close();

      setError(
        err instanceof Error
          ? err.message
          : "Unable to start Zoom."
      );

      console.error(
        "MedCraft admin Zoom error:",
        err
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full">

      <button
        type="button"
        onClick={() => void handleStart()}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#061F69] disabled:cursor-not-allowed disabled:opacity-60"
      >

        {loading ? (
          <>
            <Loader2
              size={18}
              className="animate-spin"
            />
            Preparing Zoom...
          </>
        ) : (
          <>
            <Video size={19} />
            Start as Host
            <ExternalLink size={16} />
          </>
        )}

      </button>

      {error && (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle
            size={15}
            className="mt-0.5 shrink-0"
          />
          {error}
        </div>
      )}

    </div>
  );
}