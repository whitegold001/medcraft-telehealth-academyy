
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Clock3,
  ExternalLink,
  GraduationCap,
  Loader2,
  RefreshCw,
  Video,
  Radio,
  BookOpen,
  FileText,
  Download,
  Film,
  Presentation,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type LiveClass = {
  id: string;
  title: string;
  description: string | null;
  course_id?: string | null;
  cohort_id?: string | null;
  meeting_id?: string | null;
  join_url: string | null;
  scheduled_at: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  timezone?: string | null;
  status: string;
  live_started_at: string | null;
  live_ended_at?: string | null;
};

type LiveClassesResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  liveClasses?: LiveClass[];
  liveCount?: number;
  upcomingCount?: number;
};

type StudentClassResource = {
  id: string;
  live_class_id: string;
  class_title: string;
  title: string;
  description: string | null;
  resource_type: "recording" | "pdf" | "slides";
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
  signed_url: string;
  download_url: string;
};

function normalizeStatus(value: unknown): string {
  return String(value ?? "scheduled").trim().toLowerCase();
}

function formatClassDate(value: string | null | undefined): string {
  if (!value) return "Date to be announced";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(date);
}

function formatFileSize(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return "File size unavailable";
  }

  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(0)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function isTrustedZoomUrl(value: string | null): boolean {
  if (!value) return false;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      (url.hostname === "zoom.us" ||
        url.hostname.endsWith(".zoom.us"))
    );
  } catch {
    return false;
  }
}

export default function StudentLiveClassesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [emptyMessage, setEmptyMessage] = useState("");

  const [resources, setResources] = useState<StudentClassResource[]>([]);
  const [resourcesError, setResourcesError] = useState("");
  const [resourcesMessage, setResourcesMessage] = useState("");

  const loadClasses = useCallback(
    async (showLoader = true, refreshResources = true) => {
      if (showLoader) setLoading(true);

      setError("");

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          router.replace("/student/login");
          return;
        }

        // LOAD LIVE CLASSES

        try {
          const response = await fetch(
            "/api/student/live-classes",
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${session.access_token}`,
              },
              cache: "no-store",
            }
          );

          if (response.status === 401) {
            router.replace("/student/login");
            return;
          }

          const result =
            (await response.json()) as LiveClassesResponse;

          if (!response.ok || !result.success) {
            throw new Error(
              result.error || "Unable to load your live classes."
            );
          }

          setClasses(
            Array.isArray(result.liveClasses)
              ? result.liveClasses
              : []
          );

          setEmptyMessage(result.message || "");
        } catch (classError) {
          setClasses([]);

          setError(
            classError instanceof Error
              ? classError.message
              : "Your Zoom class list could not be loaded."
          );
        }

        // LOAD CLASS RECORDINGS AND MATERIALS INDEPENDENTLY

        if (refreshResources) {
          setResourcesError("");

          try {
            const resourcesResponse = await fetch(
              "/api/student/live-class-resources",
              {
                method: "GET",
                headers: {
                  Authorization: `Bearer ${session.access_token}`,
                },
                cache: "no-store",
              }
            );

            if (resourcesResponse.status === 401) {
              router.replace("/student/login");
              return;
            }

            const resourcesResult =
              await resourcesResponse.json().catch(() => ({}));

            if (
              !resourcesResponse.ok ||
              !resourcesResult.success
            ) {
              throw new Error(
                resourcesResult.error ||
                  "Unable to load class recordings and materials."
              );
            }

            setResources(
              Array.isArray(resourcesResult.resources)
                ? resourcesResult.resources
                : []
            );

            setResourcesMessage(
              String(resourcesResult.message || "")
            );
          } catch (resourceError) {
            setResourcesError(
              resourceError instanceof Error
                ? resourceError.message
                : "Class recordings and materials could not be loaded."
            );

            setResources([]);
            setResourcesMessage("");
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify your student session."
        );
      } finally {
        if (showLoader) setLoading(false);

        setRefreshing(false);
      }
    },
    [router, supabase]
  );

  // AUTOMATIC REFRESH EVERY 15 SECONDS

  useEffect(() => {
    void loadClasses(true);

    const intervalId = window.setInterval(() => {
      void loadClasses(false, true);
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [loadClasses]);

  // SORT CLASSES

  const sortedClasses = useMemo(() => {
    return [...classes].sort((a, b) => {
      const aLive = normalizeStatus(a.status) === "live";
      const bLive = normalizeStatus(b.status) === "live";

      if (aLive !== bLive) {
        return aLive ? -1 : 1;
      }

      return String(
        a.start_time || a.scheduled_at || ""
      ).localeCompare(
        String(b.start_time || b.scheduled_at || "")
      );
    });
  }, [classes]);

  const liveClasses = sortedClasses.filter(
    (item) => normalizeStatus(item.status) === "live"
  );

  const upcomingClasses = sortedClasses.filter(
    (item) => normalizeStatus(item.status) === "scheduled"
  );

  async function refreshNow() {
    setRefreshing(true);
    await loadClasses(false, true);
  }

  // INITIAL LOADING

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center">
          <Loader2
            size={42}
            className="mx-auto animate-spin text-[#082C8B]"
          />

          <p className="mt-4 text-sm font-semibold text-[#082C8B]">
            Loading your live classes...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] transition hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} />
          Student Dashboard
        </Link>

        {/* PAGE HERO */}

        <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#082C8B] shadow-lg">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#12B6AE]/20 blur-2xl" />

          <div className="absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-white/10 blur-2xl" />

          <div className="relative flex flex-col justify-between gap-6 p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">

              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-wide text-teal-100">
                <GraduationCap size={16} />
                MEDCRAFT TELEHEALTH ACADEMY
              </div>

              <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                Your Live Learning Space
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
                Find your scheduled training sessions, see when your instructor is live, and join your cohort&apos;s Zoom class directly from your student portal.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">

              <a
                href="#class-resources"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-extrabold text-[#062D4C] transition hover:bg-white"
              >
                <BookOpen size={17} />
                Class Recordings & Materials
              </a>

              <button
                type="button"
                onClick={() => void refreshNow()}
                disabled={refreshing}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
                Refresh Classes
              </button>

            </div>
          </div>
        </section>

        {/* SUMMARY CARDS */}

        <section className="mb-8 grid gap-4 sm:grid-cols-3">

          <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Live Now
              </p>

              <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
                <Radio size={21} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-extrabold text-red-600">
              {liveClasses.length}
            </p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Upcoming Classes
              </p>

              <div className="rounded-xl bg-blue-50 p-2.5 text-[#082C8B]">
                <CalendarDays size={21} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {upcomingClasses.length}
            </p>
          </div>

          <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                My Available Classes
              </p>

              <div className="rounded-xl bg-teal-50 p-2.5 text-[#12B6AE]">
                <BookOpen size={21} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {sortedClasses.length}
            </p>
          </div>

        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* LIVE CLASSES */}

        {liveClasses.length > 0 && (
          <section className="mb-8">

            <div className="mb-4 flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />

              <h2 className="text-xl font-extrabold text-[#082C8B]">
                Happening Now
              </h2>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">

              {liveClasses.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm"
                >

                  <div className="flex items-center justify-between bg-red-600 px-5 py-3 text-white">

                    <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                      <Radio size={17} className="animate-pulse" />
                      Instructor is live
                    </span>

                    <span className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-red-600">
                      LIVE NOW
                    </span>

                  </div>

                  <div className="p-5 sm:p-6">

                    <h3 className="text-xl font-extrabold text-[#082C8B]">
                      {item.title}
                    </h3>

                    {item.description && (
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">

                      {item.live_started_at && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 size={15} />
                          Started {formatClassDate(item.live_started_at)}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1.5">
                        <Video size={15} />
                        {item.duration_minutes || 120} minutes
                      </span>

                    </div>

                    {isTrustedZoomUrl(item.join_url) ? (
                      <a
                        href={item.join_url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0E948D]"
                      >
                        <Video size={19} />
                        JOIN ZOOM CLASS NOW
                        <ExternalLink size={16} />
                      </a>
                    ) : (
                      <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                        The joining link is not available yet. Please contact the academy.
                      </p>
                    )}

                  </div>
                </article>
              ))}

            </div>
          </section>
        )}

        {/* UPCOMING CLASSES */}

        <section className="mb-8">

          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                Upcoming Classes
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your cohort&apos;s scheduled Zoom training sessions.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#082C8B]">
              {upcomingClasses.length} scheduled
            </span>
          </div>

          {upcomingClasses.length > 0 ? (

            <div className="grid gap-4 md:grid-cols-2">

              {upcomingClasses.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6"
                >

                  <div className="flex items-start justify-between gap-3">

                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#082C8B]">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-extrabold tracking-wide text-emerald-700">
                      SCHEDULED
                    </span>

                  </div>

                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">

                    <div className="flex items-start gap-3 text-sm text-slate-600">
                      <CalendarDays size={18} className="mt-0.5 shrink-0 text-[#12B6AE]" />
                      <span>
                        {formatClassDate(item.start_time || item.scheduled_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-sm text-slate-600">
                      <Clock3 size={18} className="shrink-0 text-[#12B6AE]" />
                      <span>{item.duration_minutes || 120} minutes</span>
                    </div>

                  </div>

                  {isTrustedZoomUrl(item.join_url) ? (
                    <a
                      href={item.join_url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#082C8B] px-4 py-3 text-sm font-bold text-[#082C8B] transition hover:bg-blue-50"
                    >
                      Open Cohort Zoom Link
                      <ExternalLink size={15} />
                    </a>
                  ) : (
                    <p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                      The Zoom joining link will appear here when it is available.
                    </p>
                  )}

                </article>
              ))}

            </div>

          ) : (

            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#082C8B]">
                <CalendarDays size={27} />
              </div>

              <h3 className="mt-4 font-bold text-slate-800">
                No upcoming classes
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Your academy will publish your next live training schedule here.
              </p>

            </div>

          )}

        </section>

        {/* CLASS RECORDINGS AND MATERIALS */}

        <section id="class-resources" className="mb-8">

          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">

            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#12B6AE]">
                Your cohort resources
              </p>

              <h2 className="mt-2 text-xl font-extrabold text-[#082C8B]">
                Class Recordings & Materials
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Recordings and PDF notes uploaded for your cohort appear here automatically.
              </p>
            </div>

            <span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800">
              {resources.length} available
            </span>

          </div>

          {resourcesError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
            >
              {resourcesError}
            </div>
          )}

          {resources.length > 0 ? (

            <div className="grid gap-5 lg:grid-cols-2">

              {resources.map((resource) => (

                <article
                  key={resource.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >

                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">

                    <div className="flex min-w-0 items-start gap-3">

                      <div
                        className={`rounded-xl p-3 ${
                          resource.resource_type === "recording"
                            ? "bg-blue-50 text-[#082C8B]"
                            : resource.resource_type === "slides"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {resource.resource_type === "recording" ? (
                          <Film size={22} />
                        ) : resource.resource_type === "slides" ? (
                          <Presentation size={22} />
                        ) : (
                          <FileText size={22} />
                        )}
                      </div>

                      <div className="min-w-0">

                        <h3 className="break-words font-extrabold text-[#082C8B]">
                          {resource.title}
                        </h3>

                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {resource.class_title}
                        </p>

                        <p className="mt-1 break-all text-[11px] text-slate-400">
                          {resource.original_file_name} · {formatFileSize(resource.file_size_bytes)}
                        </p>

                      </div>

                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                        resource.resource_type === "recording"
                          ? "bg-blue-50 text-blue-700"
                          : resource.resource_type === "slides"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {resource.resource_type === "recording"
                        ? "RECORDING"
                        : resource.resource_type === "slides"
                        ? "SLIDES"
                        : "PDF NOTES"}
                    </span>

                  </div>

                  {resource.description && (
                    <p className="px-5 pt-4 text-sm leading-6 text-slate-600">
                      {resource.description}
                    </p>
                  )}

                  {resource.resource_type === "recording" ? (

                    <div className="p-4 sm:p-5">

                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={resource.signed_url}
                        className="aspect-video w-full rounded-xl bg-black"
                        aria-label={resource.title}
                      >
                        Your browser does not support video playback.
                      </video>

                      <a
                        href={resource.download_url}
                        download={resource.original_file_name}
                        className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
                      >
                        <Download size={16} />
                        Download recording
                      </a>

                    </div>

                  ) : resource.resource_type === "pdf" ? (

                    <div className="p-5">

                      <a
                        href={resource.signed_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-900"
                      >
                        <FileText size={17} />
                        Open PDF material
                        <ExternalLink size={15} />
                      </a>

                      <a
                        href={resource.download_url}
                        download={resource.original_file_name}
                        className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
                      >
                        <Download size={16} />
                        Download PDF
                      </a>

                    </div>

                  ) : (

                    <div className="p-5">

                      <p className="text-sm text-slate-600">
                        PowerPoint presentation shared for this class.
                      </p>

                      <a
                        href={resource.download_url}
                        download={resource.original_file_name}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-900"
                      >
                        <Presentation size={17} />
                        Download slides
                        <Download size={15} />
                      </a>

                    </div>

                  )}

                </article>

              ))}

            </div>

          ) : (

            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">

              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-[#12B6AE]">
                <BookOpen size={24} />
              </div>

              <h3 className="mt-3 font-bold text-slate-800">
                No class materials shared yet
              </h3>

              <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-slate-500">
                {resourcesMessage ||
                  "When your instructor publishes a class recording, PDF notes or PowerPoint slides for your active cohort, they will appear here."}
              </p>

              <button
                type="button"
                onClick={() => void refreshNow()}
                disabled={refreshing}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#082C8B] disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={refreshing ? "animate-spin" : ""}
                />
                Check for new materials
              </button>

            </div>

          )}

        </section>

        {/* EMPTY STATE */}

        {sortedClasses.length === 0 && !error && (
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-blue-900">
            {emptyMessage ||
              "There are currently no live classes assigned to your active paid cohort. Please check again later or contact the academy."}
          </div>
        )}

        {/* FOOTER */}

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left">

          <div>
            <p className="text-sm font-bold text-[#082C8B]">
              MedCraft Telehealth Academy
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Bridging Skills to Virtual Healthcare
            </p>
          </div>

          <p className="text-xs text-slate-400">
            Your classes and published resources refresh automatically every 15 seconds.
          </p>

        </footer>

      </div>
    </main>
  );
}
