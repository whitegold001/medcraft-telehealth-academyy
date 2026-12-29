
"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Film,
  Upload,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  FolderPlus,
  Folder,
  ChevronRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Resource = {
  id: string;
  live_class_id: string;
  title: string;
  description: string | null;
  resource_type: "recording" | "pdf";
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  storage_path: string;
  is_published: boolean;
  created_at: string;
};

type ResourceType = "recording" | "pdf";
type FolderType = "recordings" | "pdfs";

type ApiResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  resources?: Resource[];
  liveClass?: {
    id: string;
    title: string;
    status: string;
  };
  notificationCount?: number;
  notificationWarning?: string | null;
};

type FolderResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  folders?: string[];
};

const BUCKET = "class-resources";
const MAX_FILE_SIZE = 1024 * 1024 * 1024;

function LoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <RefreshCw
          size={20}
          className="animate-spin text-[#12B6AE]"
        />
        Loading class resources...
      </div>
    </div>
  );
}

function getFileMimeType(file: File, type: ResourceType): string {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (type === "pdf") {
    return "application/pdf";
  }

  if (extension === "mp4") return "video/mp4";
  if (extension === "webm") return "video/webm";
  if (extension === "mov") return "video/quicktime";

  return file.type;
}

function isAllowedFile(file: File, type: ResourceType): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (type === "pdf") {
    return extension === "pdf";
  }

  return ["mp4", "webm", "mov"].includes(extension || "");
}

export default function AdminClassResourcesPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <LiveClassResourcesContent />
    </Suspense>
  );
}

function LiveClassResourcesContent() {
  const params = useParams<{ classId: string }>();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const classId = params.classId;

  const [resources, setResources] = useState<Resource[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [classTitle, setClassTitle] = useState("Class Resources");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [folderBusy, setFolderBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [resourceType, setResourceType] =
    useState<ResourceType>("pdf");
  const [file, setFile] = useState<File | null>(null);

  const [folderType, setFolderType] =
    useState<FolderType>("pdfs");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [showFolderForm, setShowFolderForm] = useState(false);

  const folderCategory: FolderType =
    resourceType === "recording" ? "recordings" : "pdfs";

  const formatSize = (bytes: number) => {
    if (!bytes || !Number.isFinite(bytes)) {
      return "Unknown size";
    }

    if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Unknown date";
    }

    return date.toLocaleDateString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getSession = useCallback(async () => {
    const { data, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError || !data.session?.access_token) {
      router.replace("/login");
      throw new Error("Your session has expired. Please sign in again.");
    }

    return data.session;
  }, [router, supabase]);

  const apiRequest = useCallback(
    async (
      method: string,
      body?: Record<string, unknown>
    ): Promise<ApiResponse> => {
      const session = await getSession();

      const response = await fetch(
        "/api/admin/live-class-resources",
        {
          method,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
          cache: "no-store",
        }
      );

      const result: ApiResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
            result.message ||
            `Resource request failed (${response.status}).`
        );
      }

      return result;
    },
    [getSession]
  );

  const folderRequest = useCallback(
    async (
      method: string,
      body?: Record<string, unknown>,
      query = ""
    ): Promise<FolderResponse> => {
      const session = await getSession();

      const response = await fetch(
        `/api/admin/live-class-folders${query}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
          cache: "no-store",
        }
      );

      const result: FolderResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
            result.message ||
            `Folder request failed (${response.status}).`
        );
      }

      return result;
    },
    [getSession]
  );

  const loadResources = useCallback(async () => {
    if (!classId) {
      setLoading(false);
      setError("The live class ID is missing.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const session = await getSession();

      const response = await fetch(
        `/api/admin/live-class-resources?classId=${encodeURIComponent(
          classId
        )}`,
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result: ApiResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to load class resources."
        );
      }

      setResources(result.resources || []);
      setClassTitle(result.liveClass?.title || "Class Resources");

      const folderResult = await folderRequest(
        "GET",
        undefined,
        `?classId=${encodeURIComponent(classId)}&type=${folderType}`
      );

      setFolders(folderResult.folders || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load class resources."
      );
    } finally {
      setLoading(false);
    }
  }, [classId, folderRequest, folderType, getSession]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  function changeResourceType(nextType: ResourceType) {
    setResourceType(nextType);
    setFolderType(nextType === "recording" ? "recordings" : "pdfs");
    setSelectedFolder("");
    setFile(null);
    setError("");
    setSuccess("");

    const input = document.getElementById(
      "resource-file"
    ) as HTMLInputElement | null;

    if (input) {
      input.value = "";
    }
  }

  async function createFolder(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const name = newFolderName.trim();

    if (!name) {
      setError("Enter a folder name.");
      return;
    }

    if (
      name.length > 80 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/.test(name)
    ) {
      setError(
        "Use letters, numbers, spaces, underscores or hyphens for folder names."
      );
      return;
    }

    setFolderBusy(true);
    setError("");
    setSuccess("");

    try {
      const result = await folderRequest("POST", {
        classId,
        type: folderType,
        name,
      });

      setSuccess(result.message || "Folder created successfully.");
      setNewFolderName("");
      setShowFolderForm(false);

      await loadResources();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create folder."
      );
    } finally {
      setFolderBusy(false);
    }
  }

  async function deleteFolder(name: string) {
    const confirmed = window.confirm(
      `Permanently delete the folder "${name}" and all its files? This cannot be undone.`
    );

    if (!confirmed) return;

    setFolderBusy(true);
    setError("");
    setSuccess("");

    try {
      const result = await folderRequest("DELETE", {
        classId,
        type: folderType,
        name,
      });

      if (selectedFolder === name) {
        setSelectedFolder("");
      }

      setSuccess(
        result.message || "Folder and its contents deleted."
      );

      await loadResources();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete folder."
      );
    } finally {
      setFolderBusy(false);
    }
  }

  async function uploadResource(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!title.trim()) {
      setError("Enter a resource title.");
      return;
    }

    if (!file) {
      setError("Select a file to upload.");
      return;
    }

    if (!isAllowedFile(file, resourceType)) {
      setError(
        resourceType === "pdf"
          ? "Please select a PDF file."
          : "Select an MP4, WebM or MOV recording."
      );
      return;
    }

    if (file.size <= 0) {
      setError("The selected file is empty.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Files cannot exceed 1 GB.");
      return;
    }

    const mimeType = getFileMimeType(file, resourceType);

    if (
      resourceType === "recording" &&
      !["video/mp4", "video/webm", "video/quicktime"].includes(
        mimeType
      )
    ) {
      setError("The selected recording format is not supported.");
      return;
    }

    setUploading(true);

    let storagePath = "";
    let storageUploadCompleted = false;

    try {
      const session = await getSession();

      const safeName =
        file.name
          .split(/[\\/]/)
          .pop()
          ?.replace(/[^a-zA-Z0-9._-]+/g, "-")
          .slice(0, 180) || "uploaded-file";

      const folderPrefix = selectedFolder
        ? `${selectedFolder.replace(/^\/+|\/+$/g, "")}/`
        : "";

      storagePath =
        `${classId}/${folderCategory}/${folderPrefix}` +
        `${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, file, {
          contentType: mimeType,
          upsert: false,
          cacheControl: "3600",
        });

      if (uploadError) {
        throw new Error(
          `File upload failed: ${uploadError.message}`
        );
      }

      storageUploadCompleted = true;

      const response = await fetch(
        "/api/admin/live-class-resources",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            classId,
            title: title.trim(),
            description: description.trim(),
            resourceType,
            storagePath,
            originalFileName: file.name,
            mimeType,
            fileSizeBytes: file.size,
          }),
        }
      );

      const result: ApiResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
            result.message ||
            "Unable to save the uploaded resource."
        );
      }

      storageUploadCompleted = false;

      setSuccess(
        result.notificationWarning
          ? `File uploaded and published. ${result.notificationWarning}`
          : `Resource published successfully. ${
              result.notificationCount || 0
            } student(s) notified.`
      );

      setTitle("");
      setDescription("");
      setFile(null);

      const input = document.getElementById(
        "resource-file"
      ) as HTMLInputElement | null;

      if (input) {
        input.value = "";
      }

      await loadResources();
    } catch (err) {
      if (storageUploadCompleted && storagePath) {
        const { error: cleanupError } = await supabase.storage
          .from(BUCKET)
          .remove([storagePath]);

        if (cleanupError) {
          console.error(
            "Unable to clean up failed resource upload:",
            cleanupError.message
          );
        }
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload resource."
      );
    } finally {
      setUploading(false);
    }
  }

  async function togglePublication(resource: Resource) {
    setBusyId(resource.id);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest("PATCH", {
        classId,
        resourceId: resource.id,
        isPublished: !resource.is_published,
      });

      setSuccess(
        result.message || "Publication status updated."
      );

      await loadResources();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update resource."
      );
    } finally {
      setBusyId("");
    }
  }

  async function deleteResource(resource: Resource) {
    const confirmed = window.confirm(
      `Permanently delete "${resource.title}" and its stored file?`
    );

    if (!confirmed) return;

    setBusyId(resource.id);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest("DELETE", {
        classId,
        resourceId: resource.id,
      });

      setSuccess(
        result.message || "Resource deleted successfully."
      );

      await loadResources();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete resource."
      );
    } finally {
      setBusyId("");
    }
  }

  const recordings = resources.filter(
    (item) => item.resource_type === "recording"
  );

  const materials = resources.filter(
    (item) => item.resource_type === "pdf"
  );

  const visibleResources = resources.filter((item) => {
    if (item.resource_type !== resourceType) {
      return false;
    }

    const pathParts = item.storage_path.split("/");
    const resourceFolder = pathParts.slice(2, -1).join("/");

    if (!selectedFolder) {
      return !resourceFolder;
    }

    return item.storage_path.startsWith(
      `${classId}/${folderCategory}/${selectedFolder}/`
    );
  });

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin/live-classes"
          className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Back to Live Classes
        </Link>

        <section className="mb-8 rounded-3xl bg-[#082C8B] p-7 text-white shadow-lg">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-teal-200">
                <BookOpen size={18} />
                MEDCRAFT ADMINISTRATION
              </div>

              <h1 className="text-3xl font-extrabold">
                Class Materials &amp; Resources
              </h1>

              <p className="mt-3 text-sm text-blue-100">
                {classTitle}
              </p>

              <p className="mt-2 text-sm text-blue-100">
                Manage folders, recordings and PDF materials.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadResources()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </section>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={19} className="shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              label: "Total Resources",
              value: resources.length,
              icon: FolderOpen,
            },
            {
              label: "Class Recordings",
              value: recordings.length,
              icon: Film,
            },
            {
              label: "PDF Materials",
              value: materials.length,
              icon: FileText,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  {item.label}
                </p>
                <item.icon
                  className="text-[#12B6AE]"
                  size={23}
                />
              </div>

              <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* FOLDER MANAGER */}

        <section className="mb-8 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                Folder Management
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Create and delete folders to organize class files.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowFolderForm((current) => !current)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-[#12B6AE]"
            >
              <FolderPlus size={18} />
              Create Folder
            </button>
          </div>

          <div className="mt-6">
            <label
              htmlFor="folder-category"
              className="mb-2 block text-sm font-bold"
            >
              Folder category
            </label>

            <select
              id="folder-category"
              value={folderType}
              onChange={(e) => {
                const nextFolderType = e.target.value as FolderType;

                setFolderType(nextFolderType);
                setResourceType(
                  nextFolderType === "recordings"
                    ? "recording"
                    : "pdf"
                );
                setSelectedFolder("");
                setFile(null);
                setError("");
                setSuccess("");

                const input = document.getElementById(
                  "resource-file"
                ) as HTMLInputElement | null;

                if (input) input.value = "";
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm md:max-w-sm"
            >
              <option value="pdfs">PDF Materials</option>
              <option value="recordings">Class Recordings</option>
            </select>
          </div>

          {showFolderForm && (
            <form
              onSubmit={createFolder}
              className="mt-5 flex flex-col gap-3 rounded-xl bg-blue-50 p-4 sm:flex-row"
            >
              <input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Enter folder name"
                maxLength={80}
                required
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm"
              />

              <button
                type="submit"
                disabled={folderBusy}
                className="rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {folderBusy ? "Creating..." : "Create"}
              </button>

              <button
                type="button"
                onClick={() => setShowFolderForm(false)}
                className="rounded-lg border bg-white px-4 py-3 text-sm font-bold"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => setSelectedFolder("")}
              className={`rounded-lg px-3 py-2 font-bold ${
                !selectedFolder
                  ? "bg-[#082C8B] text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              All files
            </button>

            {selectedFolder && (
              <>
                <ChevronRight size={16} />
                <span className="font-bold text-[#082C8B]">
                  {selectedFolder}
                </span>
              </>
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {folders.map((folder) => (
              <div
                key={folder}
                className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                  selectedFolder === folder
                    ? "border-[#12B6AE] bg-teal-50"
                    : "border-slate-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedFolder(folder)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Folder
                    className="shrink-0 text-[#12B6AE]"
                    size={26}
                  />

                  <span className="truncate text-sm font-bold text-slate-800">
                    {folder}
                  </span>
                </button>

                <button
                  type="button"
                  title="Delete folder"
                  disabled={folderBusy}
                  onClick={() => void deleteFolder(folder)}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}

            {folders.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed p-7 text-center text-sm text-slate-500">
                <FolderOpen
                  className="mx-auto mb-2 text-slate-300"
                  size={30}
                />
                No folders created in this category yet.
              </div>
            )}
          </div>
        </section>

        {/* UPLOAD FORM */}

        <section className="mb-9 rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
          <h2 className="mb-2 text-xl font-extrabold text-[#082C8B]">
            Upload New Resource
          </h2>

          <form onSubmit={uploadResource} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="resource-title"
                  className="mb-2 block text-sm font-bold"
                >
                  Resource Title
                </label>

                <input
                  id="resource-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={180}
                  required
                  placeholder="Enter resource title"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="resource-type"
                  className="mb-2 block text-sm font-bold"
                >
                  Resource Type
                </label>

                <select
                  id="resource-type"
                  value={resourceType}
                  onChange={(e) =>
                    changeResourceType(e.target.value as ResourceType)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
                >
                  <option value="pdf">PDF Material</option>
                  <option value="recording">Class Recording</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="upload-destination"
                className="mb-2 block text-sm font-bold"
              >
                Upload destination
              </label>

              <select
                id="upload-destination"
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
              >
                <option value="">Main folder</option>

                {folders.map((folder) => (
                  <option key={folder} value={folder}>
                    {folder}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="resource-description"
                className="mb-2 block text-sm font-bold"
              >
                Description (Optional)
              </label>

              <textarea
                id="resource-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                placeholder="Describe this resource..."
              />
            </div>

            <div>
              <label
                htmlFor="resource-file"
                className="mb-2 block text-sm font-bold"
              >
                Select File
              </label>

              <input
                id="resource-file"
                type="file"
                required
                accept={
                  resourceType === "pdf"
                    ? ".pdf,application/pdf"
                    : ".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                }
                onChange={(e) =>
                  setFile(e.target.files?.[0] || null)
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm"
              />

              <p className="mt-2 text-xs text-slate-500">
                {resourceType === "pdf"
                  ? "PDF files only. Maximum 1 GB."
                  : "MP4, WebM or MOV recordings. Maximum 1 GB."}
              </p>
            </div>

            {file && (
              <div className="rounded-xl bg-blue-50 p-4 text-sm text-[#082C8B]">
                <p className="break-all font-semibold">
                  Selected: {file.name}
                </p>
                <p className="mt-1">
                  File size: {formatSize(file.size)}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-4 text-sm font-extrabold text-white hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 size={19} className="animate-spin" />
              ) : (
                <Upload size={19} />
              )}

              {uploading
                ? "Uploading..."
                : "Upload & Publish Resource"}
            </button>
          </form>
        </section>

        {/* RESOURCE LIST */}

        <section className="rounded-2xl border bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
            <h2 className="text-xl font-extrabold text-[#082C8B]">
              {resourceType === "pdf"
                ? "PDF Materials"
                : "Class Recordings"}
              {selectedFolder ? ` — ${selectedFolder}` : ""}
            </h2>

            <select
              aria-label="Resource list type"
              value={resourceType}
              onChange={(e) =>
                changeResourceType(e.target.value as ResourceType)
              }
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="pdf">PDF Materials</option>
              <option value="recording">Class Recordings</option>
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center p-12">
              <Loader2
                className="animate-spin text-[#082C8B]"
                size={30}
              />
            </div>
          ) : visibleResources.length === 0 ? (
            <div className="p-12 text-center">
              <FolderOpen
                className="mx-auto mb-3 text-slate-300"
                size={40}
              />

              <p className="font-semibold text-slate-600">
                No files in this location.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleResources.map((resource) => {
                const busy = busyId === resource.id;

                return (
                  <article
                    key={resource.id}
                    className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                        {resource.resource_type === "recording" ? (
                          <Film size={23} />
                        ) : (
                          <FileText size={23} />
                        )}
                      </div>

                      <div className="min-w-0">
                        <h3 className="break-words font-bold">
                          {resource.title}
                        </h3>

                        {resource.description && (
                          <p className="mt-1 text-sm text-slate-500">
                            {resource.description}
                          </p>
                        )}

                        <p className="mt-2 break-all text-xs text-slate-400">
                          {resource.original_file_name} ·{" "}
                          {formatSize(resource.file_size_bytes)} ·{" "}
                          {formatDate(resource.created_at)}
                        </p>

                        <span
                          className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                            resource.is_published
                              ? "bg-green-50 text-green-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {resource.is_published
                            ? "Published"
                            : "Unpublished"}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void togglePublication(resource)
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-bold text-[#082C8B] hover:bg-blue-50 disabled:opacity-50"
                      >
                        {resource.is_published ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} />
                        )}

                        {resource.is_published
                          ? "Unpublish"
                          : "Publish"}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void deleteResource(resource)
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2
                            size={15}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={15} />
                        )}

                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
