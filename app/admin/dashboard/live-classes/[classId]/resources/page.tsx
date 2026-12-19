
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
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type ResourceType = "recording" | "pdf";

type Resource = {
  id: string;
  title?: string;
  file_name?: string;
  filename?: string;
  resource_type?: ResourceType;
  type?: ResourceType;
  storage_path?: string;
  file_path?: string;
  file_url?: string;
  public_url?: string;
  is_published?: boolean;
  published?: boolean;
  created_at?: string;
  [key: string]: unknown;
};

type FolderItem = {
  name: string;
  path: string;
  resourceType: ResourceType;
};

const BUCKET = "class-resources";

function safeFileName(name: string) {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 140);
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function resourcePath(resource: Resource) {
  return String(resource.storage_path || resource.file_path || "");
}

function getResourceType(resource: Resource): ResourceType {
  return resource.resource_type === "recording" ||
    resource.type === "recording"
    ? "recording"
    : "pdf";
}

function resourcePublished(resource: Resource) {
  return Boolean(resource.is_published ?? resource.published);
}

function LiveClassResourcesContent() {
  const params = useParams<{ classId: string }>();
  const router = useRouter();
  const classId = params.classId;

  const [resources, setResources] = useState<Resource[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [resourceType, setResourceType] = useState<ResourceType>("pdf");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const supabase = useMemo(() => createClient(), []);

  const getToken = useCallback(async () => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;
    if (!session?.access_token) {
      router.replace("/login");
      throw new Error("Your session has expired. Please sign in again.");
    }

    return session.access_token;
  }, [router, supabase]);

  const apiRequest = useCallback(
    async (
      endpoint: string,
      method: string,
      body?: unknown
    ) => {
      const token = await getToken();

      const response = await fetch(endpoint, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
        },
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "The request could not be completed."
        );
      }

      return result;
    },
    [getToken]
  );

  const loadData = useCallback(async () => {
    if (!classId) return;

    setLoading(true);
    setError("");

    try {
      const [resourceResult, folderResult] = await Promise.all([
        apiRequest(
          `/api/admin/live-class-resources?classId=${encodeURIComponent(classId)}`,
          "GET"
        ),
        apiRequest(
          `/api/admin/live-class-resources/folders?classId=${encodeURIComponent(classId)}`,
          "GET"
        ),
      ]);

      setResources(
        Array.isArray(resourceResult.resources)
          ? resourceResult.resources
          : Array.isArray(resourceResult.data)
            ? resourceResult.data
            : []
      );

      const receivedFolders: FolderItem[] = [];

      const addFolders = (
        items: unknown,
        type: ResourceType
      ) => {
        if (!Array.isArray(items)) return;

        items.forEach((item) => {
          if (typeof item === "string") {
            receivedFolders.push({
              name: item.split("/").filter(Boolean).pop() || item,
              path: item,
              resourceType: type,
            });
          } else if (item && typeof item === "object") {
            const folder = item as Record<string, unknown>;
            const path = String(folder.path || folder.folderPath || "");
            const name = String(
              folder.name || path.split("/").filter(Boolean).pop() || ""
            );

            if (path && name) {
              receivedFolders.push({
                name,
                path,
                resourceType: type,
              });
            }
          }
        });
      };

      addFolders(folderResult.recordingFolders, "recording");
      addFolders(folderResult.pdfFolders, "pdf");
      addFolders(folderResult.folders, "pdf");

      setFolders(receivedFolders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load class resources."
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest, classId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentFolders = folders.filter(
    (folder) => folder.resourceType === resourceType
  );

  const currentResources = resources.filter((resource) => {
  const path = resourcePath(resource);
  const type = getResourceType(resource);

  if (type !== resourceType) return false;

  if (!selectedFolder) {
    const root = `${classId}/${resourceType === "pdf" ? "pdfs" : "recordings"}/`;

    const remainder = path.startsWith(root)
      ? path.slice(root.length)
      : path;

    return remainder.length > 0 && !remainder.includes("/");
  }

  return path.startsWith(`${selectedFolder}/`);
});

  const createFolder = async () => {
    const name = newFolderName.trim();

    if (!name) {
      setError("Enter a folder name.");
      return;
    }

    if (
      name.length > 60 ||
      name.includes("/") ||
      name.includes("\\") ||
      name.includes("..")
    ) {
      setError("Use a folder name of 60 characters or fewer. Slashes are not allowed.");
      return;
    }

    setCreatingFolder(true);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        "/api/admin/live-class-resources/folders",
        "POST",
        {
          classId,
          resourceType,
          folderName: name,
          parentPath: selectedFolder || undefined,
        }
      );

      setNewFolderName("");
      setShowNewFolder(false);
      setSuccess(result.message || "Folder created successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create folder."
      );
    } finally {
      setCreatingFolder(false);
    }
  };

  const deleteFolder = async (folder: FolderItem) => {
    const confirmed = window.confirm(
      `Delete the folder "${folder.name}" and all resources inside it? This action cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(folder.path);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        "/api/admin/live-class-resources/folders",
        "DELETE",
        {
          classId,
          resourceType: folder.resourceType,
          folderPath: folder.path,
        }
      );

      if (selectedFolder === folder.path) setSelectedFolder("");
      setSuccess(result.message || "Folder deleted successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete folder."
      );
    } finally {
      setBusyId("");
    }
  };

  const uploadResources = async () => {
    if (!files || files.length === 0) {
      setError("Choose at least one file to upload.");
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const token = await getToken();
      let uploaded = 0;

      for (const file of Array.from(files)) {
        const cleanedName = safeFileName(file.name);

        if (!cleanedName) {
          throw new Error(`Invalid file name: ${file.name}`);
        }

        const folderRoot = resourceType === "pdf" ? "pdfs" : "recordings";
        const nestedFolder = selectedFolder
          ? `${selectedFolder}/`
          : `${classId}/${folderRoot}/`;

        const storagePath = `${nestedFolder}${crypto.randomUUID()}-${cleanedName}`;

        const { error: storageError } = await supabase.storage
          .from(BUCKET)
          .upload(storagePath, file, {
            contentType: file.type || "application/octet-stream",
            upsert: false,
          });

        if (storageError) throw storageError;

        const response = await fetch("/api/admin/live-class-resources", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            classId,
            title: uploadTitle.trim() || file.name,
            resourceType,
            storagePath,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
          }),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          await supabase.storage.from(BUCKET).remove([storagePath]);
          throw new Error(
            result.error || result.message || `Failed to save ${file.name}.`
          );
        }

        uploaded += 1;
      }

      setFiles(null);
      setUploadTitle("");
      const fileInput = document.getElementById(
        "resource-files"
      ) as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";

      setSuccess(`${uploaded} resource(s) uploaded successfully.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to upload resources."
      );
    } finally {
      setUploading(false);
    }
  };

  const deleteResource = async (resource: Resource) => {
    const id = String(resource.id || "");
    const title = String(
      resource.title || resource.file_name || resource.filename || "this resource"
    );

    if (!id) {
      setError("This resource has no valid record ID.");
      return;
    }

    if (!window.confirm(`Delete "${title}" permanently?`)) return;

    setBusyId(id);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        "/api/admin/live-class-resources",
        "DELETE",
        { id, classId }
      );

      setSuccess(result.message || "Resource deleted successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete resource."
      );
    } finally {
      setBusyId("");
    }
  };

  const togglePublication = async (resource: Resource) => {
    const id = String(resource.id || "");
    if (!id) return;

    const nextPublished = !resourcePublished(resource);

    setBusyId(id);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest(
        "/api/admin/live-class-resources",
        "PATCH",
        {
          id,
          classId,
          isPublished: nextPublished,
          published: nextPublished,
        }
      );

      setSuccess(
        result.message ||
          (nextPublished
            ? "Resource published."
            : "Resource unpublished.")
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update publication."
      );
    } finally {
      setBusyId("");
    }
  };

  const getResourceName = (resource: Resource) => {
    return String(
      resource.title ||
        resource.file_name ||
        resource.filename ||
        resourcePath(resource).split("/").pop() ||
        "Untitled resource"
    );
  };

  const getResourceSize = (resource: Resource) => {
    const size = Number(resource.file_size || resource.fileSize || 0);
    return formatBytes(size);
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/admin/dashboard/live-classes"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#082C8B]"
        >
          <ArrowLeft size={17} />
          Back to Live Classes
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#12B6AE]">
              <BookOpen size={17} />
              LIVE CLASS MANAGEMENT
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Class Materials & Resources
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Organise recordings and PDF materials into folders, upload files,
              and control student access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-auto"
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="ml-auto"
              aria-label="Dismiss message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Resources</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {resources.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Published</p>
            <p className="mt-2 text-3xl font-bold text-emerald-600">
              {resources.filter(resourcePublished).length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Folders</p>
            <p className="mt-2 text-3xl font-bold text-[#082C8B]">
              {folders.length}
            </p>
          </div>
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Organise Materials
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a material category and manage its folders.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowNewFolder((value) => !value)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06236f]"
            >
              <FolderPlus size={17} />
              Create Folder
            </button>
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setResourceType("pdf");
                setSelectedFolder("");
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                resourceType === "pdf"
                  ? "bg-[#082C8B] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <FileText size={17} />
              PDF Materials
            </button>

            <button
              type="button"
              onClick={() => {
                setResourceType("recording");
                setSelectedFolder("");
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                resourceType === "recording"
                  ? "bg-[#082C8B] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Film size={17} />
              Class Recordings
            </button>
          </div>

          {showNewFolder && (
            <div className="mb-5 rounded-xl border border-[#12B6AE]/30 bg-[#12B6AE]/5 p-4">
              <label
                htmlFor="new-folder-name"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                New folder name
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="new-folder-name"
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void createFolder();
                  }}
                  placeholder="e.g. Week 1, Lecture Notes, Bonus Materials"
                  maxLength={60}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
                />
                <button
                  type="button"
                  onClick={() => void createFolder()}
                  disabled={creatingFolder}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-semibold text-white hover:bg-teal-600 disabled:opacity-50"
                >
                  {creatingFolder ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <FolderPlus size={17} />
                  )}
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewFolder(false);
                    setNewFolderName("");
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => setSelectedFolder("")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 font-semibold ${
                !selectedFolder
                  ? "bg-blue-50 text-[#082C8B]"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <FolderOpen size={16} />
              All {resourceType === "pdf" ? "PDFs" : "Recordings"}
            </button>

            {selectedFolder && (
              <>
                <ChevronRight size={15} className="text-slate-400" />
                <span className="font-semibold text-slate-700">
                  {selectedFolder.split("/").filter(Boolean).pop()}
                </span>
              </>
            )}
          </div>

          {currentFolders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center">
              <FolderOpen className="mx-auto mb-2 text-slate-300" size={30} />
              <p className="text-sm font-semibold text-slate-600">
                No folders in this category yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Create a folder to organise your class materials.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {currentFolders.map((folder) => (
                <div
                  key={folder.path}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                    selectedFolder === folder.path
                      ? "border-[#12B6AE] bg-teal-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(folder.path)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder className="shrink-0 text-[#12B6AE]" size={23} />
                    <span className="truncate text-sm font-semibold text-slate-700">
                      {folder.name}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteFolder(folder)}
                    disabled={busyId === folder.path}
                    title="Delete folder and its contents"
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    {busyId === folder.path ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Trash2 size={17} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-1 text-lg font-bold text-slate-900">
            Upload Resources
          </h2>
          <p className="mb-5 text-sm text-slate-500">
            Upload files to the selected category and folder.
          </p>

          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="resource-title"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Resource title (optional)
              </label>
              <input
                id="resource-title"
                value={uploadTitle}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="Enter a title for this resource"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
              />
            </div>

            <div>
              <label
                htmlFor="resource-files"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Select files
              </label>
              <input
                id="resource-files"
                type="file"
                multiple
                accept={
                  resourceType === "pdf"
                    ? ".pdf,application/pdf"
                    : "video/*,.mp4,.mov,.webm,.mkv"
                }
                onChange={(event) => setFiles(event.target.files)}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#082C8B]"
              />
            </div>
          </div>

          {files && files.length > 0 && (
            <div className="mb-4 rounded-xl bg-slate-50 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Selected files
              </p>
              {Array.from(files).map((file) => (
                <div
                  key={`${file.name}-${file.size}`}
                  className="flex justify-between gap-3 py-1 text-sm text-slate-700"
                >
                  <span className="truncate">{file.name}</span>
                  <span className="shrink-0 text-slate-400">
                    {formatBytes(file.size)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void uploadResources()}
            disabled={uploading || !files || files.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {uploading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Upload size={18} />
            )}
            {uploading ? "Uploading..." : "Upload Resources"}
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-slate-900">
                {selectedFolder
                  ? selectedFolder.split("/").filter(Boolean).pop()
                  : resourceType === "pdf"
                    ? "PDF Materials"
                    : "Class Recordings"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {currentResources.length} resource(s)
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#082C8B]">
              {resourceType === "pdf" ? "PDF DOCUMENTS" : "VIDEO RECORDINGS"}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
              <Loader2 size={20} className="animate-spin text-[#12B6AE]" />
              Loading resources...
            </div>
          ) : currentResources.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <FolderOpen
                size={38}
                className="mx-auto mb-3 text-slate-300"
              />
              <p className="font-semibold text-slate-700">
                No resources found
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Upload a file to add it to this section.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {currentResources.map((resource) => {
                const id = String(resource.id || "");
                const published = resourcePublished(resource);

                return (
                  <div
                    key={id || resourcePath(resource)}
                    className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                        {resourceType === "pdf" ? (
                          <FileText size={22} />
                        ) : (
                          <Film size={22} />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {getResourceName(resource)}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-400">
                          {getResourceSize(resource)}{" "}
                          {resource.created_at
                            ? `· ${new Date(
                                resource.created_at
                              ).toLocaleDateString("en-GB")}`
                            : ""}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-slate-400">
                          {resourcePath(resource)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          published
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {published ? "Published" : "Unpublished"}
                      </span>

                      <button
                        type="button"
                        onClick={() => void togglePublication(resource)}
                        disabled={busyId === id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        {busyId === id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : published ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} />
                        )}
                        {published ? "Unpublish" : "Publish"}
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteResource(resource)}
                        disabled={busyId === id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        {busyId === id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Trash2 size={15} />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default function LiveClassResourcesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="flex items-center gap-3 rounded-xl bg-white px-6 py-5 shadow-sm">
            <Loader2
              size={22}
              className="animate-spin text-[#12B6AE]"
            />
            <span className="text-sm font-medium text-slate-600">
              Loading class resources...
            </span>
          </div>
        </div>
      }
    >
      <LiveClassResourcesContent />
    </Suspense>
  );
}