
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import SecureCloudflarePlayer from "@/components/student/SecureCloudflarePlayer";

import {
  Folder,
  FileText,
  Download,
  ChevronRight,
  Home,
  Video,
  Image as ImageIcon,
  Presentation,
  File,
  Loader2,
  RefreshCw,
  PlayCircle,
  AlertCircle,
  X,
} from "lucide-react";

type ResourceFolder = {
  id: string;
  name: string;
  parent_id: string | null;
  cohort_id: string | null;
};

type ResourceFile = {
  id: string;
  name: string;
  description: string | null;
  folder_id: string | null;
  cohort_id: string | null;
  storage_path: string | null;
  file_type: string | null;
  file_size: number;
  signed_url?: string | null;
  playback_url?: string | null;
  download_url?: string | null;
  resource_provider?: string | null;
  video_status?: string | null;
  is_video?: boolean;
  resource_type?: string | null;
  live_class_id?: string | null;
  live_class_title?: string | null;
};

type StudentResourcesResponse = {
  success: boolean;
  message?: string;
  error?: string;
  folders?: ResourceFolder[];
  resources?: Array<{
    id: string;
    name?: string | null;
    title?: string | null;
    original_file_name?: string | null;
    description?: string | null;
    folder_id?: string | null;
    cohort_id?: string | null;
    storage_path?: string | null;
    file_type?: string | null;
    mime_type?: string | null;
    file_size?: number | null;
    file_size_bytes?: number | null;
    signed_url?: string | null;
    playback_url?: string | null;
    download_url?: string | null;
    resource_provider?: string | null;
    video_status?: string | null;
    is_video?: boolean;
    resource_type?: string | null;
    live_class_id?: string | null;
    live_class_title?: string | null;
  }>;
};

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "File";

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getFileIcon(type: string | null) {
  const mime = String(type || "").toLowerCase();

  if (mime.startsWith("video/")) {
    return <Video size={25} />;
  }

  if (mime.startsWith("image/")) {
    return <ImageIcon size={25} />;
  }

  if (
    mime.includes("presentation") ||
    mime.includes("powerpoint")
  ) {
    return <Presentation size={25} />;
  }

  if (
    mime.includes("pdf") ||
    mime.includes("document") ||
    mime.includes("word")
  ) {
    return <FileText size={25} />;
  }

  return <File size={25} />;
}

function isVideoResource(file: {
  file_type: string | null;
  name: string;
  resource_type?: string | null;
  is_video?: boolean;
}) {
  const mime = String(file.file_type || "").toLowerCase();
  const name = file.name.toLowerCase();
  const type = String(file.resource_type || "").toLowerCase();

  return (
    file.is_video === true ||
    mime.startsWith("video/") ||
    [
      ".mp4",
      ".mov",
      ".m4v",
      ".webm",
      ".mkv",
      ".avi",
      ".m3u8",
    ].some((extension) => name.endsWith(extension)) ||
    ["video", "recording", "class_recording"].includes(type)
  );
}

export default function StudentResourcesPage() {
  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentName, setStudentName] = useState("Student");

  const [selectedVideo, setSelectedVideo] =
    useState<ResourceFile | null>(null);

  // Load student resources from the API.
  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        window.location.href = "/student/login";
        return;
      }

      const {
        data: profile,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile) {
        throw new Error(
          "Unable to verify your student account."
        );
      }

      if (String(profile.role).toLowerCase() !== "student") {
        throw new Error(
          "Student account access is required."
        );
      }

      setStudentName(profile.full_name || "Student");

      const {
        data: sessionData,
        error: sessionError,
      } = await supabase.auth.getSession();

      if (
        sessionError ||
        !sessionData.session?.access_token
      ) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      const response = await fetch(
        "/api/student/live-class-resources",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        }
      );

      const result =
        (await response.json()) as StudentResourcesResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
            result.message ||
            "Unable to load your learning resources."
        );
      }

      const mappedFolders: ResourceFolder[] = (
        result.folders || []
      ).map((folder) => ({
        id: folder.id,
        name: folder.name,
        parent_id: folder.parent_id ?? null,
        cohort_id: folder.cohort_id ?? null,
      }));

      const mappedFiles: ResourceFile[] = (
        result.resources || []
      ).map((resource) => {
        const name =
          resource.name ||
          resource.title ||
          resource.original_file_name ||
          "Untitled resource";

        const mime =
          resource.file_type ||
          resource.mime_type ||
          null;

        const file: ResourceFile = {
          id: resource.id,
          name,
          description: resource.description ?? null,
          folder_id: resource.folder_id ?? null,
          cohort_id: resource.cohort_id ?? null,
          storage_path: resource.storage_path ?? null,
          file_type: mime,
          file_size:
            resource.file_size ??
            resource.file_size_bytes ??
            0,

          signed_url: resource.signed_url ?? null,

          playback_url:
            resource.playback_url ??
            resource.signed_url ??
            null,

          download_url: resource.download_url ?? null,

          resource_provider:
            resource.resource_provider ?? "r2",

          video_status:
            resource.video_status ?? "ready",

          resource_type:
            resource.resource_type ?? null,

          live_class_id:
            resource.live_class_id ?? null,

          live_class_title:
            resource.live_class_title ?? null,
        };

        file.is_video = isVideoResource({
          file_type: file.file_type,
          name: file.name,
          resource_type: file.resource_type,
          is_video: resource.is_video,
        });

        return file;
      });

      setFolders(mappedFolders);
      setFiles(mappedFiles);

      // Reset selected video if it no longer exists.
      setSelectedVideo((previous) => {
        if (!previous) return null;

        return (
          mappedFiles.find((file) => file.id === previous.id) ||
          null
        );
      });
    } catch (err) {
      console.error(
        "STUDENT RESOURCES LOAD ERROR:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load learning resources."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  // Build folder breadcrumbs.
  const breadcrumbs = useMemo(() => {
    const result: ResourceFolder[] = [];
    const visited = new Set<string>();

    let folderId = currentFolder;

    while (folderId) {
      if (visited.has(folderId)) break;

      visited.add(folderId);

      const folder = folders.find(
        (item) => item.id === folderId
      );

      if (!folder) break;

      result.unshift(folder);
      folderId = folder.parent_id;
    }

    return result;
  }, [folders, currentFolder]);

  // Only show folders inside the current folder.
  const visibleFolders = useMemo(() => {
    return folders.filter(
      (folder) =>
        (folder.parent_id ?? null) === currentFolder
    );
  }, [folders, currentFolder]);

  // Only show files inside the current folder.
  const visibleFiles = useMemo(() => {
    return files.filter(
      (file) =>
        (file.folder_id ?? null) === currentFolder
    );
  }, [files, currentFolder]);

  // Download a learning resource.
  const downloadFile = (file: ResourceFile) => {
    setError("");

    const url =
      file.download_url ||
      file.signed_url ||
      file.playback_url;

    if (!url) {
      setError(
        "The file is unavailable. Please refresh and try again."
      );
      return;
    }

    window.open(
      url,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // Open Cloudflare video player.
  const watchVideo = (file: ResourceFile) => {
    setError("");

    const url =
      file.playback_url ||
      file.signed_url;

    if (!url) {
      setError(
        "Video playback is currently unavailable. Please refresh and try again."
      );
      return;
    }

    setSelectedVideo({
      ...file,
      playback_url: url,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Loading state.
  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-3">
        <Loader2
          className="animate-spin text-blue-700"
          size={30}
        />

        <span className="text-slate-600">
          Loading learning materials...
        </span>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Page header */}
        <header className="rounded-2xl bg-[#082C8B] p-6 text-white md:p-8">
          <p className="text-sm text-blue-200">
            Student Learning Centre
          </p>

          <h1 className="mt-2 text-2xl font-bold md:text-3xl">
            Learning Resources
          </h1>

          <p className="mt-2 text-sm text-blue-100">
            Welcome, {studentName}. Access your course materials,
            study notes and class recordings here.
          </p>
        </header>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0"
            />

            <span>{error}</span>
          </div>
        )}

        {/* Breadcrumb navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">

            <button
              type="button"
              onClick={() => {
                setCurrentFolder(null);
                setSelectedVideo(null);
              }}
              className="flex items-center gap-2 font-semibold text-[#082C8B]"
            >
              <Home size={17} />
              Resources
            </button>

            {breadcrumbs.map((folder) => (
              <span
                key={folder.id}
                className="flex items-center gap-2"
              >
                <ChevronRight
                  size={15}
                  className="text-slate-400"
                />

                <button
                  type="button"
                  onClick={() => {
                    setCurrentFolder(folder.id);
                    setSelectedVideo(null);
                  }}
                  className="text-slate-700 hover:text-blue-700"
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadResources()}
            className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* Cloudflare video player */}
        {selectedVideo && (
          <section
            className="overflow-hidden rounded-xl border bg-white shadow-sm"
            id="resource-video-player"
          >
            <div className="flex items-center justify-between gap-3 border-b p-4">
              <div className="min-w-0">
                <h2 className="break-words font-bold text-slate-900">
                  {selectedVideo.name}
                </h2>

                <p className="text-xs text-slate-500">
                  Cloudflare R2 class recording
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                className="flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                <X size={16} />
                Close video
              </button>
            </div>

            <SecureCloudflarePlayer
  title={selectedVideo.name}
  playbackUrl={
    selectedVideo.playback_url ||
    selectedVideo.signed_url ||
    ""
  }
/>
          
          </section>
        )}

        {/* Resource browser */}
        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">

          <div className="border-b p-5">
            <h2 className="font-bold text-slate-900">
              {breadcrumbs.length
                ? breadcrumbs[breadcrumbs.length - 1].name
                : "Your Learning Materials"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {visibleFolders.length} folders ·{" "}
              {visibleFiles.length} files
            </p>
          </div>

          {/* Empty state */}
          {visibleFolders.length === 0 &&
          visibleFiles.length === 0 ? (
            <div className="p-12 text-center">
              <Folder
                size={48}
                className="mx-auto text-slate-300"
              />

              <h3 className="mt-4 font-semibold text-slate-800">
                No resources available yet
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Your administrator has not uploaded materials
                for this section or your cohort yet.
              </p>

              {currentFolder && (
                <button
                  type="button"
                  onClick={() => {
                    const folder = folders.find(
                      (item) => item.id === currentFolder
                    );

                    setCurrentFolder(
                      folder?.parent_id ?? null
                    );
                  }}
                  className="mt-4 text-sm font-semibold text-[#082C8B] hover:underline"
                >
                  Go back
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y">

              {/* Folders */}
              {visibleFolders.map((folder) => (
                <button
                  type="button"
                  key={folder.id}
                  onClick={() => {
                    setCurrentFolder(folder.id);
                    setSelectedVideo(null);
                  }}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Folder
                      size={27}
                      className="shrink-0 text-amber-500"
                    />

                    <span className="break-words font-semibold text-slate-800">
                      {folder.name}
                    </span>
                  </span>

                  <ChevronRight
                    size={19}
                    className="shrink-0 text-slate-400"
                  />
                </button>
              ))}

              {/* Files and videos */}
              {visibleFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 text-[#082C8B]">
                      {getFileIcon(file.file_type)}
                    </span>

                    <div className="min-w-0">
                      <p className="break-words font-semibold text-slate-800">
                        {file.name}
                      </p>

                      <p className="text-xs text-slate-500">
                        {formatSize(file.file_size)}
                      </p>

                      {file.live_class_title && (
                        <p className="mt-1 text-xs font-medium text-blue-700">
                          {file.live_class_title}
                        </p>
                      )}

                      {file.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          {file.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Resource action */}
                  {file.is_video ? (
                    <button
                      type="button"
                      onClick={() => watchVideo(file)}
                      disabled={
                        !file.playback_url &&
                        !file.signed_url
                      }
                      className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <PlayCircle size={17} />
                      Watch Video
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => downloadFile(file)}
                      disabled={
                        !file.download_url &&
                        !file.signed_url &&
                        !file.playback_url
                      }
                      className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#12B6AE] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Download size={17} />
                      Download
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400">
          MedCraft Telehealth Academy · Student Learning Centre
        </p>

      </div>
    </main>
  );
}
