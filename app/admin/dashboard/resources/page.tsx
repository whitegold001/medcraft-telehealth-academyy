"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
type ResourceFolder = {
  id: string;
  name: string;
  parent_id: string | null;
  cohort_id: string | null;
  created_at: string;
};

type ResourceFile = {
  id: string;
  folder_id: string | null;
  cohort_id: string | null;
  name: string;
  storage_path: string;
  file_type: string;
  file_size: number;
  created_at: string;
  updated_at?: string;
};

type Cohort = {
  id: string;
  name: string;
};

export default function AdminResourcesPage() {
  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderCohort, setNewFolderCohort] = useState("");

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        window.location.href = "/login";
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      if (
        profileError ||
        !profile ||
        !["admin", "super_admin"].includes(profile.role)
      ) {
        setAuthorized(false);
        setError("You do not have permission to manage resources.");
        setLoading(false);
        return;
      }

      setAuthorized(true);

      const [folderResult, fileResult, cohortResult] = await Promise.all([
        supabase
          .from("learning_resource_folders")
          .select("*")
          .order("name"),

        supabase
          .from("learning_resource_files")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("cohorts")
          .select("id, name")
          .order("name"),
      ]);

      if (folderResult.error) throw folderResult.error;
      if (fileResult.error) throw fileResult.error;

      setFolders(folderResult.data || []);
      setFiles(fileResult.data || []);
      setCohorts(cohortResult.data || []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to load resources."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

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
    const folder = folders.find((item) => item.id === parentId);
    if (!folder) break;
    breadcrumbs.unshift(folder);
    parentId = folder.parent_id;
  }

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
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) throw new Error("Please sign in again.");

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
      setMessage("Folder created successfully.");
      await loadResources();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Folder creation failed.");
    } finally {
      setSaving(false);
    }
  };

  const renameFolder = async (folder: ResourceFolder) => {
    const name = window.prompt("Enter the new folder name:", folder.name);

    if (!name?.trim() || name.trim() === folder.name) return;

    const { error: updateError } = await supabase
      .from("learning_resource_folders")
      .update({ name: name.trim(), updated_at: new Date().toISOString() })
      .eq("id", folder.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage("Folder renamed successfully.");
    await loadResources();
  };

  const deleteFolder = async (folder: ResourceFolder) => {
    const hasChildren = folders.some((item) => item.parent_id === folder.id);
    const hasFiles = files.some((item) => item.folder_id === folder.id);

    if (hasChildren || hasFiles) {
      setError(
        "This folder is not empty. Move or delete its contents and subfolders first."
      );
      return;
    }

    if (!window.confirm(`Delete the folder "${folder.name}"?`)) return;

    const { error: deleteError } = await supabase
      .from("learning_resource_folders")
      .delete()
      .eq("id", folder.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Folder deleted.");
    await loadResources();
  };

  const uploadFiles = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(event.target.files || []);

    if (!selectedFiles.length) return;

    if (!currentFolder) {
      setError("Please open a folder before uploading files.");
      event.target.value = "";
      return;
    }

    const folder = folders.find((item) => item.id === currentFolder);

    if (!folder) {
      setError("Selected folder could not be found.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) throw new Error("Please sign in again.");

      let successful = 0;

      for (const file of selectedFiles) {
        const safeName = file.name
          .replace(/[^\w.-]/g, "_")
          .slice(0, 150);

        const storagePath = `${folder.id}/${crypto.randomUUID()}-${safeName}`;

        const { error: storageError } = await supabase.storage
          .from("class-resources")
          .upload(storagePath, file, {
            contentType: file.type || "application/octet-stream",
            upsert: false,
          });

        if (storageError) {
          throw new Error(`Upload failed for ${file.name}: ${storageError.message}`);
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
            uploaded_by: authData.user.id,
          });

        if (databaseError) {
          await supabase.storage
            .from("class-resources")
            .remove([storagePath]);

          throw databaseError;
        }

        successful++;
      }

      setMessage(`${successful} file(s) uploaded successfully.`);
      await loadResources();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "File upload failed.");
      await loadResources();
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const renameFile = async (file: ResourceFile) => {
    const name = window.prompt("Enter the new file name:", file.name);

    if (!name?.trim() || name.trim() === file.name) return;

    const { error: updateError } = await supabase
      .from("learning_resource_files")
      .update({ name: name.trim(), updated_at: new Date().toISOString() })
      .eq("id", file.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage("File renamed successfully.");
    await loadResources();
  };

  const deleteFile = async (file: ResourceFile) => {
    if (!window.confirm(`Delete "${file.name}" permanently?`)) return;

    const { error: storageError } = await supabase.storage
      .from("class-resources")
      .remove([file.storage_path]);

    if (storageError) {
      setError(storageError.message);
      return;
    }

    const { error: databaseError } = await supabase
      .from("learning_resource_files")
      .delete()
      .eq("id", file.id);

    if (databaseError) {
      setError(databaseError.message);
      return;
    }

    setMessage("File deleted successfully.");
    await loadResources();
  };

  const downloadFile = async (file: ResourceFile) => {
    const { data, error: downloadError } = await supabase.storage
      .from("class-resources")
      .createSignedUrl(file.storage_path, 60);

    if (downloadError || !data?.signedUrl) {
      setError(downloadError?.message || "Unable to generate download link.");
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const moveFile = async (file: ResourceFile) => {
    const choices = folders
      .filter((folder) => folder.id !== file.folder_id)
      .map((folder) => `${folder.id}|${folder.name}`);

    if (!choices.length) {
      setError("There are no other folders available.");
      return;
    }

    const selected = window.prompt(
      "Enter the destination folder ID:\n" +
        choices.map((item) => item.replace("|", " â€” ")).join("\n")
    );

    if (!selected) return;

    const destination = folders.find((folder) => folder.id === selected.trim());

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

    setMessage("File moved successfully.");
    await loadResources();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const fileIcon = (type: string | null) => {
    if (type?.startsWith("video/")) return <Video size={21} />;
    if (type?.startsWith("image/")) return <ImageIcon size={21} />;
    if (type?.includes("presentation")) return <Presentation size={21} />;
    if (type?.includes("pdf")) return <FileText size={21} />;
    return <File size={21} />;
  };

  const cohortName = (id: string | null) =>
    cohorts.find((cohort) => cohort.id === id)?.name || "All cohorts";

  const filteredFolders = visibleFolders.filter((folder) =>
    folder.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredFiles = visibleFiles.filter((file) =>
    file.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="animate-spin text-blue-700" size={32} />
        <span className="ml-3 text-gray-600">Loading resources...</span>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="p-8 text-center text-red-600">
        {error || "Access denied."}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Learning Resources
            </h1><Link
  href="/admin/dashboard"
  className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
>
  â† Back to Dashboard
</Link>
            
            <p className="mt-1 text-sm text-slate-500">
              Create folders, upload materials and manage cohort resources.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowCreateFolder(true)}
              className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <FolderPlus size={18} />
              New Folder
            </button>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700">
              <Upload size={18} />
              {uploading ? "Uploading..." : "Upload Files"}
              <input
                type="file"
                multiple
                className="hidden"
                disabled={uploading || !currentFolder}
                onChange={uploadFiles}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Total Folders</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {folders.length}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Uploaded Files</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {files.length}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border bg-white p-4 shadow-sm md:col-span-1">
            <p className="text-sm text-slate-500">Cohorts</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {cohorts.length}
            </p>
          </div>
        </div>

        {message && (
          <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            {message}
            <button onClick={() => setMessage("")}><X size={17} /></button>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
            <button onClick={() => setError("")}><X size={17} /></button>
          </div>
        )}

        {showCreateFolder && (
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Create New Folder</h2>
              <button onClick={() => setShowCreateFolder(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Enter folder name"
                className="rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
              />

              <select
                value={newFolderCohort}
                onChange={(e) => setNewFolderCohort(e.target.value)}
                className="rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">All cohorts</option>
                {cohorts.map((cohort) => (
                  <option key={cohort.id} value={cohort.id}>
                    {cohort.name}
                  </option>
                ))}
              </select>

              <button
                onClick={createFolder}
                disabled={saving}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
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

        <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              onClick={() => setCurrentFolder(null)}
              className="flex items-center gap-1 font-semibold text-blue-700"
            >
              <Home size={17} />
              Root
            </button>

            {breadcrumbs.map((folder) => (
              <span key={folder.id} className="flex items-center gap-2">
                <ChevronRight size={15} className="text-slate-400" />
                <button
                  onClick={() => setCurrentFolder(folder.id)}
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
              <Search className="absolute left-3 top-2.5 text-slate-400" size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search folders and files..."
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
            </div>

            <button
              onClick={() => void loadResources()}
              className="rounded-lg border p-2 text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={19} />
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <h2 className="font-bold text-slate-900">
              {currentFolderData?.name || "All Resources"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredFolders.length} folders Â· {filteredFiles.length} files
            </p>
          </div>

          {filteredFolders.length === 0 && filteredFiles.length === 0 ? (
            <div className="p-12 text-center">
              <Folder size={45} className="mx-auto text-slate-300" />
              <p className="mt-3 font-semibold text-slate-700">
                This folder is empty
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Create a subfolder or upload learning materials.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {filteredFolders.map((folder) => (
                <div
                  key={folder.id}
                  className="flex items-center justify-between gap-3 px-4 py-4 hover:bg-slate-50"
                >
                  <button
                    onClick={() => {
                      setCurrentFolder(folder.id);
                      setSearch("");
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder className="shrink-0 text-amber-500" size={26} />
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
                      onClick={() => void renameFolder(folder)}
                      title="Rename folder"
                      className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      onClick={() => void deleteFolder(folder)}
                      title="Delete folder"
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={17} />
                    </button>
                    <ChevronRight size={18} className="text-slate-400" />
                  </div>
                </div>
              ))}

              {filteredFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex flex-col justify-between gap-3 px-4 py-4 hover:bg-slate-50 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-blue-700">
                      {fileIcon(file.file_type)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatSize(file.file_size)} Â· {cohortName(file.cohort_id)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      onClick={() => void downloadFile(file)}
                      title="Download"
                      className="rounded-lg p-2 text-blue-700 hover:bg-blue-50"
                    >
                      <Download size={18} />
                    </button>
                    <button
                      onClick={() => void renameFile(file)}
                      title="Rename file"
                      className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      onClick={() => void moveFile(file)}
                      title="Move file"
                      className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Folder size={18} />
                    </button>
                    <button
                      onClick={() => void deleteFile(file)}
                      title="Delete file"
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Storage: Supabase class-resources Â· Private bucket Â· Cohort-based access
        </p>
      </div>
    </div>
  );
}
