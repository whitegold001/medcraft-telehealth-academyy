
"use client";

import { useCallback, useEffect, useState } from "react";

import type { ChangeEvent } from "react";
import Link from "next/link";

import { supabase } from "@/lib/supabase/client";

import {
  Folder,
  FolderPlus,
  Upload,
  FileText,
  Download,
  Trash2,
  Pencil,
  Search,
  RefreshCw,
  ChevronRight,
  Home,
  File,
  Video,
  Image as ImageIcon,
  Presentation,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
  MoveRight,
} from "lucide-react";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type ResourceFolder = {
  id: string;
  name: string;
  parent_id: string | null;
  cohort_id: string | null;
  created_at: string;
};

interface ResourceFile {
  id: string;
  name: string;
  folder_id: string;
  cohort_id: string | null;
  storage_path: string;
  file_type: string | null;
  file_size: number;
  uploaded_by: string;
  resource_provider: "supabase" | "r2";
  created_at?: string;
  updated_at?: string;
}
type Cohort = {
  id: string;
  name: string;
};

type MuxUploadResponse = {
  success?: boolean;
  resourceId?: string;
  uploadId?: string;
  uploadUrl?: string;
  error?: string;
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function isVideoFile(file: File): boolean {
  const extension =
    file.name.split(".").pop()?.toLowerCase() || "";

  return (
    file.type.startsWith("video/") ||
    [
      "mp4",
      "mov",
      "m4v",
      "webm",
      "mkv",
      "avi",
    ].includes(extension)
  );
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "Unknown size";
  }

  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function isR2Resource(file: ResourceFile): boolean {
  return file.resource_provider === "r2";
}
// --------------------------------------------------
// MAIN COMPONENT

async function deleteResource(resource: ResourceFile) {
  const confirmed = window.confirm(
    `Permanently delete "${resource.name}"? This action cannot be undone.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      "/api/admin/resources/delete",
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: resource.id,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.error || "Unable to delete resource."
      );
    }

    alert(`${resource.name} deleted successfully.`);

    window.location.reload();

  } catch (error) {
    console.error("Resource deletion failed:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Resource deletion failed."
    );
  }
}


<button
  type="button"
  onClick={() => void deleteResource(resource)}
  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
>
  Delete Permanently
</button>

export default function ResourcesPage() {
// --------------------------------------------------


  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [currentFolder, setCurrentFolder] =
    useState<string | null>(null);

  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderCohort, setNewFolderCohort] = useState("");

  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [uploadProgress, setUploadProgress] = useState(0);
  const [activeUploadName, setActiveUploadName] = useState("");

  const [authorized, setAuthorized] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // ------------------------------------------------
  // LOAD RESOURCES
  // ------------------------------------------------

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        window.location.href = "/login";
        return;
      }

      const {
        data: profile,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      const role = String(profile?.role || "")
        .trim()
        .toLowerCase();

      if (
        profileError ||
        !profile ||
        !["admin", "super_admin"].includes(role)
      ) {
        setAuthorized(false);
        setError(
          "You do not have permission to manage resources."
        );
        return;
      }

      setAuthorized(true);

      const [
        folderResult,
        fileResult,
        cohortResult,
      ] = await Promise.all([
        supabase
          .from("learning_resource_folders")
          .select("*")
          .order("name"),

        supabase
          .from("learning_resource_files")
          .select("*")
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("cohorts")
          .select("id, name")
          .order("name"),
      ]);

      if (folderResult.error) {
        throw folderResult.error;
      }

      if (fileResult.error) {
        throw fileResult.error;
      }

      if (cohortResult.error) {
        throw cohortResult.error;
      }

      setFolders(folderResult.data || []);
      setFiles(fileResult.data || []);
      setCohorts(cohortResult.data || []);

    } catch (err: unknown) {
      console.error("Resource loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load resources."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  // ------------------------------------------------
  // FOLDER NAVIGATION
  // ------------------------------------------------

  const visibleFolders = folders.filter(
    (folder) => folder.parent_id === currentFolder
  );

  const visibleFiles = files.filter(
    (file) => file.folder_id === currentFolder
  );

  const currentFolderData = folders.find(
    (folder) => folder.id === currentFolder
  );

  const breadcrumbs: ResourceFolder[] = [];

  let parentId = currentFolder;

  while (parentId) {
    const folder = folders.find(
      (item) => item.id === parentId
    );

    if (!folder) break;

    breadcrumbs.unshift(folder);
    parentId = folder.parent_id;
  }

  const filteredFolders = visibleFolders.filter(
    (folder) =>
      folder.name.toLowerCase().includes(
        search.toLowerCase()
      )
  );

  const filteredFiles = visibleFiles.filter(
    (file) =>
      file.name.toLowerCase().includes(
        search.toLowerCase()
      )
  );

  const cohortName = (id: string | null) =>
    cohorts.find((cohort) => cohort.id === id)?.name ||
    "All cohorts";

  // ------------------------------------------------
  // CREATE FOLDER
  // ------------------------------------------------

  const createFolder = async () => {
    const name = newFolderName.trim();

    if (!name) {
      setError("Please enter a folder name.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Please sign in again.");
      }

      const { error: insertError } = await supabase
        .from("learning_resource_folders")
        .insert({
          name,
          parent_id: currentFolder,
          cohort_id: newFolderCohort || null,
          created_by: authData.user.id,
        });

      if (insertError) throw insertError;

      setNewFolderName("");
      setNewFolderCohort("");
      setShowCreateFolder(false);

      await loadResources();

      setMessage("Folder created successfully.");

    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Folder creation failed."
      );
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------
  // RENAME FOLDER
  // ------------------------------------------------

  const renameFolder = async (
    folder: ResourceFolder
  ) => {
    const name = window.prompt(
      "Enter the new folder name:",
      folder.name
    );

    if (
      !name?.trim() ||
      name.trim() === folder.name
    ) {
      return;
    }

    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("learning_resource_folders")
      .update({
        name: name.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", folder.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await loadResources();

    setMessage("Folder renamed successfully.");
  };

  // ------------------------------------------------
  // DELETE FOLDER
  // ------------------------------------------------

  const deleteFolder = async (
    folder: ResourceFolder
  ) => {
    const hasChildren = folders.some(
      (item) => item.parent_id === folder.id
    );

    const hasFiles = files.some(
      (item) => item.folder_id === folder.id
    );

    if (hasChildren || hasFiles) {
      setError(
        "This folder is not empty. Move or delete its contents and subfolders first."
      );
      return;
    }

    if (
      !window.confirm(
        `Delete the folder "${folder.name}"?`
      )
    ) {
      return;
    }

    const { error: deleteError } = await supabase
      .from("learning_resource_folders")
      .delete()
      .eq("id", folder.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Folder deleted successfully.");

    await loadResources();
  };

  // ------------------------------------------------
  // UPLOAD RESOURCE FILES
  // ------------------------------------------------





const uploadFiles = async (
  event: ChangeEvent<HTMLInputElement>
) => {
  const input = event.currentTarget;
  const selectedFiles = Array.from(input.files || []);

  if (!selectedFiles.length) return;

  if (!currentFolder) {
    setError("Please open a folder before uploading.");
    input.value = "";
    return;
  }

  const folder = folders.find(
    (item) => item.id === currentFolder
  );

  if (!folder) {
    setError("Selected folder could not be found.");
    input.value = "";
    return;
  }

  setUploading(true);
  setUploadProgress(0);
  setError("");
  setMessage("");

  let successful = 0;

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Please sign in again.");
    }

    for (const file of selectedFiles) {
      setActiveUploadName(file.name);
      setUploadProgress(0);

      if (isVideoFile(file)) {
        const contentType = file.type || "video/mp4";

        setMessage(`Preparing ${file.name} for Cloudflare R2...`);

        // CREATE MULTIPART UPLOAD
        const createResponse = await fetch(
          "/api/admin/r2/multipart",
          {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              action: "create",
              folderId: folder.id,
              fileName: file.name,
              fileType: contentType,
              fileSize: file.size,
            }),
          }
        );

        const createResult = await createResponse.json();

        if (!createResponse.ok || !createResult.success) {
          throw new Error(
            createResult.error || "Unable to initialize R2 upload."
          );
        }

        const { resourceId, key, uploadId } = createResult;

        if (!resourceId || !key || !uploadId) {
          throw new Error("Cloudflare upload information is incomplete.");
        }

        const parts: {
          PartNumber: number;
          ETag: string;
        }[] = [];

        const CHUNK_SIZE = 8 * 1024 * 1024;
        const totalParts = Math.ceil(file.size / CHUNK_SIZE);

        try {
          // UPLOAD EACH PART DIRECTLY TO CLOUDFLARE
          for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
            const start = (partNumber - 1) * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, file.size);
            const chunk = file.slice(start, end);

            setMessage(
              `Uploading ${file.name}: part ${partNumber} of ${totalParts}`
            );

            // REQUEST SIGNED PART URL
            const signResponse = await fetch(
              "/api/admin/r2/multipart",
              {
                method: "POST",
                credentials: "include",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  action: "sign",
                  key,
                  uploadId,
                  partNumber,
                }),
              }
            );

            const signResult = await signResponse.json();

            if (!signResponse.ok || !signResult.success || !signResult.url) {
              throw new Error(
                signResult.error || `Unable to sign part ${partNumber}.`
              );
            }

            // UPLOAD CHUNK TO R2
            const uploadResponse = await fetch(signResult.url, {
              method: "PUT",
              body: chunk,
            });

            if (!uploadResponse.ok) {
              throw new Error(
                `Cloudflare upload failed on part ${partNumber}: HTTP ${uploadResponse.status}`
              );
            }

            const etag = uploadResponse.headers.get("ETag");

            if (!etag) {
              throw new Error(
                "R2 did not return an ETag. Check your bucket CORS configuration."
              );
            }

            parts.push({
              PartNumber: partNumber,
              ETag: etag,
            });

            setUploadProgress(
              Math.round((end / file.size) * 100)
            );
          }

          // COMPLETE MULTIPART UPLOAD
          const completeResponse = await fetch(
            "/api/admin/r2/multipart",
            {
              method: "POST",
              credentials: "include",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                action: "complete",
                key,
                uploadId,
                parts,
              }),
            }
          );

          const completeResult = await completeResponse.json();

          if (!completeResponse.ok || !completeResult.success) {
            throw new Error(
              completeResult.error || "Unable to complete R2 upload."
            );
          }

          successful++;

          setMessage(`${file.name} uploaded successfully to Cloudflare R2.`);
          setUploadProgress(100);

        } catch (uploadError) {
          // ABORT INCOMPLETE MULTIPART UPLOAD
          await fetch("/api/admin/r2/multipart", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              action: "abort",
              key,
              uploadId,
            }),
          }).catch(() => undefined);

          throw uploadError;
        }

      } else {
        // DOCUMENTS, IMAGES AND OTHER FILES: SUPABASE STORAGE

        setMessage(`Uploading document: ${file.name}`);

        const safeName = file.name
          .replace(/[^\w.-]/g, "_")
          .slice(0, 150);

        const storagePath =
          `${folder.id}/${crypto.randomUUID()}-${safeName}`;

        const { error: storageError } = await supabase.storage
          .from("class-resources")
          .upload(storagePath, file, {
            contentType: file.type || "application/octet-stream",
            upsert: false,
          });

        if (storageError) {
          throw new Error(storageError.message);
        }

        const { error: databaseError } = await supabase
          .from("learning_resource_files")
          .insert({
            name: file.name,
            folder_id: folder.id,
            cohort_id: folder.cohort_id,
            storage_path: storagePath,
            file_type: file.type || "application/octet-stream",
            file_size: file.size,
            uploaded_by: user.id,
            resource_provider: "supabase",
          });

        if (databaseError) {
          await supabase.storage
            .from("class-resources")
            .remove([storagePath]);

          throw new Error(databaseError.message);
        }

        successful++;
        setUploadProgress(100);
      }
    }

    await loadResources();

    setMessage(
      `${successful} of ${selectedFiles.length} files uploaded successfully.`
    );

  } catch (err: unknown) {
    console.error("Resource upload error:", err);

    setError(
      err instanceof Error
        ? err.message
        : "Unable to upload files."
    );

    await loadResources();

  } finally {
    setUploading(false);
    setUploadProgress(0);
    setActiveUploadName("");
    input.value = "";
  }
};
  // RENAME FILE
  // ------------------------------------------------

  const renameFile = async (
    file: ResourceFile
  ) => {
    const name = window.prompt(
      "Enter the new file name:",
      file.name
    );

    if (
      !name?.trim() ||
      name.trim() === file.name
    ) {
      return;
    }

    const { error: updateError } = await supabase
      .from("learning_resource_files")
      .update({
        name: name.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", file.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await loadResources();

    setMessage("File renamed successfully.");
  };

  // ------------------------------------------------
  // DELETE FILE
  // ------------------------------------------------

  const deleteFile = async (
    file: ResourceFile
  ) => {
    if (
      !window.confirm(
        `Delete "${file.name}" permanently?`
      )
    ) {
      return;
    }

    // Never delete a Mux database record without first
    // deleting the corresponding Mux asset.
  if (isR2Resource(file)) {
  setError(
    "This file is stored in Cloudflare R2. R2 deletion must be handled through the secure R2 deletion API. No changes were made."
  );
  return;
}

    if (file.storage_path) {
      const { error: storageError } =
        await supabase.storage
          .from("class-resources")
          .remove([file.storage_path]);

      if (storageError) {
        setError(storageError.message);
        return;
      }
    }

    const { error: databaseError } = await supabase
      .from("learning_resource_files")
      .delete()
      .eq("id", file.id);

    if (databaseError) {
      setError(databaseError.message);
      return;
    }

    await loadResources();

    setMessage("File deleted successfully.");
  };

  // ------------------------------------------------
  // DOWNLOAD FILE
  // ------------------------------------------------

  const downloadFile = async (
    file: ResourceFile
  ) => {
  if (isR2Resource(file)) {
  setError(
    "This file is stored in Cloudflare R2. Use the secure R2 download endpoint."
  );
  return;
}

    if (!file.storage_path) {
      setError("File storage path is missing.");
      return;
    }

    const {
      data,
      error: downloadError,
    } = await supabase.storage
      .from("class-resources")
      .createSignedUrl(file.storage_path, 60);

    if (
      downloadError ||
      !data?.signedUrl
    ) {
      setError(
        downloadError?.message ||
          "Unable to generate download link."
      );
      return;
    }

    window.open(
      data.signedUrl,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // ------------------------------------------------
  // MOVE FILE
  // ------------------------------------------------

  const moveFile = async (
    file: ResourceFile
  ) => {
    const choices = folders
      .filter(
        (folder) => folder.id !== file.folder_id
      )
      .map(
        (folder) => `${folder.id}|${folder.name}`
      );

    if (!choices.length) {
      setError(
        "There are no other folders available."
      );
      return;
    }

    const selected = window.prompt(
      "Enter the destination folder ID:\n\n" +
        choices
          .map((item) =>
            item.replace("|", " — ")
          )
          .join("\n")
    );

    if (!selected) return;

    const destination = folders.find(
      (folder) => folder.id === selected.trim()
    );

    if (!destination) {
      setError("Invalid destination folder ID.");
      return;
    }

    const { error: updateError } = await supabase
      .from("learning_resource_files")
      .update({
        folder_id: destination.id,
        cohort_id: destination.cohort_id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", file.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await loadResources();

    setMessage(
      `File moved to "${destination.name}" successfully.`
    );
  };

  // ------------------------------------------------
  // FILE ICON
  // ------------------------------------------------

  const fileIcon = (type: string | null) => {
    if (type?.startsWith("video/")) {
      return <Video size={21} />;
    }

    if (type?.startsWith("image/")) {
      return <ImageIcon size={21} />;
    }

    if (type?.includes("presentation")) {
      return <Presentation size={21} />;
    }

    if (type?.includes("pdf")) {
      return <FileText size={21} />;
    }

    return <File size={21} />;
  };

  // ------------------------------------------------
  // VIDEO STATUS BADGE
  // ------------------------------------------------

  const videoStatusBadge = (file: ResourceFile) => {
  if (
    file.resource_provider !== "r2" ||
    !file.file_type?.startsWith("video/")
  ) {
    return null;
  }

  return (
    <span className="inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
      Cloudflare R2
    </span>
  );
};
  // ------------------------------------------------
  // LOADING SCREEN
  // ------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2
          className="animate-spin text-blue-700"
          size={32}
        />

        <span className="ml-3 text-gray-600">
          Loading resources...
        </span>
      </div>
    );
  }

  // ------------------------------------------------
  // ACCESS DENIED
  // ------------------------------------------------

  if (!authorized) {
    return (
      <div className="p-8 text-center text-red-600">
        {error || "Access denied."}
      </div>
    );
  }

  // ------------------------------------------------
  // MAIN INTERFACE
  // ------------------------------------------------

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Learning Resources
            </h1>

            <Link
              href="/admin/dashboard"
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
            >
              <ChevronRight
                size={15}
                className="rotate-180"
              />
              Back to Dashboard
            </Link>

            <p className="mt-3 text-sm text-slate-500">
              Create folders, upload materials and manage cohort resources.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError("");
                setMessage("");
                setShowCreateFolder(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <FolderPlus size={18} />
              New Folder
            </button>

            <label
              className={`flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white ${
                uploading || !currentFolder
                  ? "cursor-not-allowed opacity-50"
                  : "cursor-pointer hover:bg-teal-700"
              }`}
            >
              {uploading ? (
                <Loader2
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <Upload size={18} />
              )}

              {uploading ? "Uploading..." : "Upload Files"}

              <input
                type="file"
                multiple
                accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.zip,.txt"
                className="hidden"
                disabled={uploading || !currentFolder}
                onChange={uploadFiles}
              />
            </label>
          </div>
        </div>

        {!currentFolder && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
           Open a folder before uploading files. Documents will be stored in Supabase Storage, while videos will be uploaded securely to Cloudflare R2.
          </div>
        )}

        {/* STATISTICS */}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">
              Total Folders
            </p>

            <p className="mt-1 text-2xl font-bold text-slate-900">
              {folders.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">
              Uploaded Files
            </p>

            <p className="mt-1 text-2xl font-bold text-slate-900">
              {files.length}
            </p>
          </div>

          <div className="col-span-2 rounded-xl border bg-white p-4 shadow-sm md:col-span-1">
            <p className="text-sm text-slate-500">
              Cohorts
            </p>

            <p className="mt-1 text-2xl font-bold text-slate-900">
              {cohorts.length}
            </p>
          </div>
        </div>

        {/* UPLOAD PROGRESS */}

        {uploading && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-blue-900">
                {activeUploadName}
              </span>

              <span className="text-sm font-bold text-blue-900">
                {uploadProgress}%
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-300"
                style={{
                  width: `${uploadProgress}%`,
                }}
              />
            </div>

            <p className="mt-2 text-xs text-blue-700">
              Please keep this page open until the upload finishes.
            </p>
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {message && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2
                size={18}
                className="shrink-0"
              />

              {message}
            </div>

            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Dismiss success message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                size={18}
                className="shrink-0"
              />

              {error}
            </div>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* CREATE FOLDER FORM */}

        {showCreateFolder && (
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                Create New Folder
              </h2>

              <button
                type="button"
                onClick={() => setShowCreateFolder(false)}
                aria-label="Close folder form"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <input
                value={newFolderName}
                onChange={(event) =>
                  setNewFolderName(event.target.value)
                }
                placeholder="Enter folder name"
                maxLength={150}
                className="rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              />

              <select
                value={newFolderCohort}
                onChange={(event) =>
                  setNewFolderCohort(event.target.value)
                }
                className="rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">All cohorts</option>

                {cohorts.map((cohort) => (
                  <option
                    key={cohort.id}
                    value={cohort.id}
                  >
                    {cohort.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={createFolder}
                disabled={saving || !newFolderName.trim()}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Folder"}
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              {currentFolder
                ? `This will create a subfolder inside "${currentFolderData?.name}".`
                : "This will create a main folder."}
            </p>
          </div>
        )}

        {/* BREADCRUMBS AND SEARCH */}

        <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setCurrentFolder(null);
                setSearch("");
              }}
              className="flex items-center gap-1 font-semibold text-blue-700"
            >
              <Home size={17} />
              Root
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
                    setSearch("");
                  }}
                  className={
                    folder.id === currentFolder
                      ? "font-semibold text-slate-900"
                      : "text-slate-500 hover:text-blue-700"
                  }
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1 md:w-64">
              <Search
                className="absolute left-3 top-2.5 text-slate-400"
                size={17}
              />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search folders and files..."
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadResources()}
              disabled={uploading}
              className="rounded-lg border p-2 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              title="Refresh resources"
              aria-label="Refresh resources"
            >
              <RefreshCw
                size={19}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>
        </div>

        {/* RESOURCE LIST */}

        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <h2 className="font-bold text-slate-900">
              {currentFolderData?.name || "All Resources"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {filteredFolders.length} folders ·{" "}
              {filteredFiles.length} files
            </p>
          </div>

          {filteredFolders.length === 0 &&
          filteredFiles.length === 0 ? (
            <div className="p-12 text-center">
              <Folder
                size={45}
                className="mx-auto text-slate-300"
              />

              <p className="mt-3 font-semibold text-slate-700">
                This folder is empty
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Create a subfolder or upload learning materials.
              </p>

              {currentFolder && (
                <button
                  type="button"
                  onClick={() => setShowCreateFolder(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <FolderPlus size={17} />
                  Create Subfolder
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y">

              {/* FOLDERS */}

              {filteredFolders.map((folder) => (
                <div
                  key={folder.id}
                  className="flex items-center justify-between gap-3 px-4 py-4 transition hover:bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFolder(folder.id);
                      setSearch("");
                      setError("");
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder
                      className="shrink-0 text-amber-500"
                      size={26}
                    />

                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-800">
                        {folder.name}
                      </span>

                      <span className="block text-xs text-slate-500">
                        {cohortName(folder.cohort_id)}
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void renameFolder(folder)}
                      title="Rename folder"
                      aria-label={`Rename ${folder.name}`}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteFolder(folder)}
                      title="Delete folder"
                      aria-label={`Delete ${folder.name}`}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={17} />
                    </button>

                    <ChevronRight
                      size={18}
                      className="text-slate-400"
                    />
                  </div>
                </div>
              ))}

              {/* FILES */}

              {filteredFiles.map((file) => {
          const r2File = isR2Resource(file);

                return (
                  <div
                    key={file.id}
                    className="flex flex-col justify-between gap-3 px-4 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={
                          r2File
                            ? "text-teal-600"
                            : "text-blue-700"
                        }
                      >
                        {fileIcon(file.file_type)}
                      </span>

                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">
                          {file.name}
                        </p>

                        <p className="text-xs text-slate-500">
                          {formatSize(file.file_size)} ·{" "}
                          {cohortName(file.cohort_id)}
                        </p>

                        {r2File && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {videoStatusBadge(file)}

                          <span className="text-xs text-slate-400">
  Cloudflare R2 Video
</span>
                          </div>
                        )}

                        {!r2File && (
                          <span className="mt-1 inline-block text-xs text-slate-400">
                            Supabase Storage
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">

                      {/* DOCUMENT DOWNLOAD */}

                      {!r2File ? (
                        <button
                          type="button"
                          onClick={() => void downloadFile(file)}
                          title="Download file"
                          aria-label={`Download ${file.name}`}
                          className="rounded-lg p-2 text-blue-700 transition hover:bg-blue-50"
                        >
                          <Download size={18} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                     title="Open this video through the secure Cloudflare R2 player."
                          aria-label="Video playback not yet enabled"
                          className="rounded-lg p-2 text-teal-600 opacity-60"
                        >
                          <PlayCircle size={19} />
                        </button>
                      )}

                      {/* RENAME */}

                      <button
                        type="button"
                        onClick={() => void renameFile(file)}
                        title="Rename file"
                        aria-label={`Rename ${file.name}`}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"
                      >
                        <Pencil size={17} />
                      </button>

                      {/* MOVE */}

                      <button
                        type="button"
                        onClick={() => void moveFile(file)}
                        title="Move file"
                        aria-label={`Move ${file.name}`}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"
                      >
                        <MoveRight size={18} />
                      </button>

                      {/* DELETE */}

                      <button
                        type="button"
                        onClick={() => void deleteFile(file)}
                        title={
                          r2File
                            ? "Cloudflare R2 deletion"
                            : "Delete file"
                        }
                        aria-label={`Delete ${file.name}`}
                        className="rounded-lg p-2 text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* STORAGE INFORMATION */}

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs leading-6 text-slate-500">
          Documents, PDFs, images and presentations: Supabase Storage
            <br />
        Recorded videos: Cloudflare R2 multipart uploads
            <br />
           Resource database: Supabase learning_resource_files
            <br />
          Video delivery: Secure Cloudflare R2 signed URLs
          </p>
        </div>
      </div>
    </main>
  );
}




