
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Radio,
  Video,
  ArrowRight,
  X,
  BellRing,
} from "lucide-react";

type LiveClass = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  live_started_at?: string | null;
};

type ApiResponse = {
  success: boolean;
  liveClasses: LiveClass[];
};

export default function LiveClassBanner() {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [dismissed, setDismissed] = useState(false);

  const loadLiveClasses = useCallback(async () => {
    try {
      const response = await fetch(
        "/api/public/live-classes",
        { cache: "no-store" }
      );

      if (!response.ok) return;

      const result = (await response.json()) as ApiResponse;

      if (!result.success) return;

      setClasses(result.liveClasses || []);

      // Show the notification again if a class becomes live.
      if ((result.liveClasses || []).length > 0) {
        setDismissed(false);
      }
    } catch (error) {
      console.error("Live class homepage update:", error);
    }
  }, []);

  useEffect(() => {
    void loadLiveClasses();

    const interval = window.setInterval(() => {
      void loadLiveClasses();
    }, 15000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadLiveClasses();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      window.clearInterval(interval);
      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [loadLiveClasses]);

  if (classes.length === 0 || dismissed) {
    return null;
  }

  return (
    <section
      aria-live="polite"
      className="relative overflow-hidden bg-[#082C8B] text-white"
    >
      <div className="absolute inset-0 bg-gradient-to-r from-[#082C8B] via-[#1046B8] to-[#087E9D] opacity-95" />

      <div className="relative mx-auto max-w-7xl px-5 py-5 md:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">

          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15">
              <Radio className="h-6 w-6 animate-pulse" />
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-red-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  Live Now
                </span>

                <span className="text-xs font-semibold text-blue-100">
                  MEDCRAFT TELEHEALTH ACADEMY
                </span>
              </div>

              <h2 className="text-xl font-extrabold md:text-2xl">
                Your Live Class Is In Session!
              </h2>

              {classes.map((item) => (
                <p
                  key={item.id}
                  className="mt-1 text-sm text-blue-100"
                >
                  {item.title}
                </p>
              ))}

              <p className="mt-2 text-sm text-blue-100">
                Log in to your student portal to join your
                cohort's live session.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/student/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#082C8B] transition hover:bg-blue-50"
            >
              <Video size={18} />
              Join Live Class
              <ArrowRight size={17} />
            </Link>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss live class notification"
              className="rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <X size={20} />
            </button>
          </div>

        </div>

        {classes.length > 1 && (
          <p className="mt-3 text-xs text-blue-100">
            <BellRing className="mr-1 inline h-3.5 w-3.5" />
            {classes.length} classes are currently live.
          </p>
        )}
      </div>
    </section>
  );
}