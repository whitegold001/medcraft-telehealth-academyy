
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Film,
  Presentation,
  Download,
  ExternalLink,
  RefreshCw,
  Loader2,
  AlertCircle,
  FolderOpen,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Resource = {
  id: string;
  live_class_id?: string;
  class_title?: string | null;
  live_class_title?: string | null;

  title: string;
  name?: string;
  description: string | null;

  resource_type: "recording" | "pdf" | "slides" | "document";

  original_file_name?: string | null;
  mime_type?: string | null;
  file_type?: string | null;

  file_size_bytes: number;
  created_at: string;

  signed_url: string | null;
  playback_url?: string | null;
  download_url: string | null;

  resource_provider?: string;
  is_video?: boolean;
  video_status?: string;
};

type ApiResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  resources?: Resource[];
};

type Filter = "all" | "recording" | "pdf" | "slides";

const filters: { label: string; value: Filter }[] = [
  { label: "All Resources", value: "all" },
  { label: "Recordings", value: "recording" },
  { label: "PDF Materials", value: "pdf" },
  { label: "Slides", value: "slides" },
];

function formatSize(bytes: number) {
  if (!bytes || bytes <= 0) return "Size unavailable";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function isVideoResource(resource: Resource): boolean {
  return (
    resource.is_video === true ||
    resource.resource_type === "recording" ||
    (resource.mime_type || resource.file_type || "")
      .toLowerCase()
      .startsWith("video/")
  );
}

export default function StudentClassResourcesPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const loadResources = useCallback(async () => {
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

      const response = await fetch(
        "/api/student/live-class-resources",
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

      const result: ApiResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to load your class resources."
        );
      }

      setResources(result.resources || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load class resources."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const filteredResources = useMemo(() => {
    return resources.filter((resource) => {
      const matchesType =
        filter === "all" || resource.resource_type === filter;

      const term = search.trim().toLowerCase();

      const matchesSearch =
        !term ||
        resource.title.toLowerCase().includes(term) ||
        (resource.class_title || resource.live_class_title || "")
          .toLowerCase()
          .includes(term) ||
        (resource.original_file_name || resource.name || "")
          .toLowerCase()
          .includes(term);

      return matchesType && matchesSearch;
    });
  }, [resources, filter, search]);

  const recordings = resources.filter(
    (item) => item.resource_type === "recording"
  );

  const pdfs = resources.filter(
    (item) => item.resource_type === "pdf"
  );

  const slides = resources.filter(
    (item) => item.resource_type === "slides"
  );

  function refresh() {
    setRefreshing(true);
    void loadResources();
  }

  function getIcon(type: Resource["resource_type"]) {
    if (type === "recording") return <Film size={23} />;
    if (type === "slides") return <Presentation size={23} />;
    return <FileText size={23} />;
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <div className="text-center">
          <Loader2
            size={42}
            className="mx-auto animate-spin text-[#082C8B]"
          />
          <p className="mt-4 font-semibold text-[#082C8B]">
            Loading your class resources...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/student/live-classes"
          className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Back to Live Classes
        </Link>

        <section className="mb-8 rounded-3xl bg-[#082C8B] p-7 text-white shadow-lg sm:p-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-teal-200">
                <BookOpen size={19} />
                MEDCRAFT TELEHEALTH ACADEMY
              </div>

              <h1 className="text-3xl font-extrabold sm:text-4xl">
                My Class Resources
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100">
                Access your published class recordings, PDF notes,
                presentations and other learning materials.
              </p>
            </div>

            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </section>

        {error && (
          <div className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "All Resources",
              value: resources.length,
              icon: FolderOpen,
            },
            {
              label: "Recordings",
              value: recordings.length,
              icon: Film,
            },
            {
              label: "PDF Materials",
              value: pdfs.length,
              icon: FileText,
            },
            {
              label: "Presentations",
              value: slides.length,
              icon: Presentation,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex justify-between">
                <p className="text-sm text-slate-500">
                  {item.label}
                </p>
                <item.icon size={22} className="text-[#12B6AE]" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="relative mb-5">
            <Search
              size={19}
              className="absolute left-4 top-3.5 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search class resources..."
              className="w-full rounded-xl border border-slate-200 py-3 pl-11 pr-4 text-sm outline-none focus:border-[#12B6AE]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  filter === item.value
                    ? "bg-[#082C8B] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-blue-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">
            <h2 className="text-lg font-extrabold text-[#082C8B]">
              Available Learning Materials
            </h2>

            <span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800">
              {filteredResources.length} files
            </span>
          </div>

          {filteredResources.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <FolderOpen
                size={45}
                className="mx-auto mb-4 text-slate-300"
              />
              <h3 className="font-bold text-slate-700">
                No resources found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Published class resources will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredResources.map((resource) => (
                <article
                  key={resource.id}
                  className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                      {getIcon(resource.resource_type)}
                    </div>

                    <div className="min-w-0">
                      <h3 className="break-words font-extrabold text-[#082C8B]">
                        {resource.title}
                      </h3>

                      <p className="mt-1 text-xs font-semibold text-teal-700">
                        {resource.class_title}
                      </p>

                      {resource.description && (
                        <p className="mt-2 text-sm text-slate-500">
                          {resource.description}
                        </p>
                      )}
{isVideoResource(resource) && (
  <div className="mt-4 w-full max-w-2xl overflow-hidden rounded-xl bg-black">
    {resource.signed_url || resource.playback_url ? (
      <video
        controls
        playsInline
        preload="metadata"
        src={resource.playback_url || resource.signed_url || undefined}
        className="aspect-video w-full rounded-xl bg-black"
        aria-label={resource.title}
      >
        Your browser does not support video playback.
      </video>
    ) : (
      <div className="p-6 text-center text-sm text-white">
        Video playback is currently unavailable.
      </div>
    )}
  </div>
)}
                      <p className="mt-2 break-all text-xs text-slate-400">
                        {resource.original_file_name}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {formatSize(resource.file_size_bytes)}
                        {" Â· "}
                        {formatDate(resource.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <a
                  href={resource.signed_url || resource.playback_url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-[#082C8B] px-4 py-2.5 text-xs font-bold text-[#082C8B] hover:bg-blue-50"
                    >
                      <ExternalLink size={15} />
                      Open
                    </a>

                    <a
                    href={
  resource.download_url ||
  resource.signed_url ||
  resource.playback_url ||
  "#"
}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#12B6AE]"
                    >
                      <Download size={15} />
                      Download
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <p className="mt-6 text-center text-xs text-slate-400">
          MedCraft Telehealth Academy Â· Bridging Skills to Virtual Healthcare
        </p>
      </div>
    </main>
  );
}
