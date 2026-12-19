
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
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
  storage_path: string;
  file_type: string | null;
  file_size: number;
};

export default function StudentResourcesPage() {
  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentName, setStudentName] = useState("Student");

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
        .select("full_name, role, cohort_id")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile || profile.role !== "student") {
        throw new Error("Student account access is required.");
      }

      setStudentName(profile.full_name || "Student");

      const [folderResult, fileResult] = await Promise.all([
        supabase
          .from("learning_resource_folders")
          .select("id, name, parent_id, cohort_id")
          .order("name"),

        supabase
          .from("learning_resource_files")
          .select(
            "id, name, description, folder_id, cohort_id, storage_path, file_type, file_size"
          )
          .order("created_at", { ascending: false }),
      ]);

      if (folderResult.error) throw folderResult.error;
      if (fileResult.error) throw fileResult.error;

      setFolders(folderResult.data || []);
      setFiles(fileResult.data || []);
    } catch (err: unknown) {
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

  const visibleFolders = folders.filter(
    (folder) => folder.parent_id === currentFolder
  );

  const visibleFiles = files.filter(
    (file) => file.folder_id === currentFolder
  );

  const breadcrumbs: ResourceFolder[] = [];
  let parentId = currentFolder;

  while (parentId) {
    const folder = folders.find((item) => item.id === parentId);
    if (!folder) break;
    breadcrumbs.unshift(folder);
    parentId = folder.parent_id;
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024)
      return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (type: string | null) => {
    if (type?.startsWith("video/")) return <Video size={24} />;
    if (type?.startsWith("image/")) return <ImageIcon size={24} />;
    if (type?.includes("presentation")) return <Presentation size={24} />;
    if (type?.includes("pdf")) return <FileText size={24} />;
    return <File size={24} />;
  };

  const downloadFile = async (file: ResourceFile) => {
    try {
      setError("");

      const { data, error: downloadError } = await supabase.storage
        .from("class-resources")
        .createSignedUrl(file.storage_path, 60);

      if (downloadError || !data?.signedUrl) {
        throw new Error(
          downloadError?.message || "Unable to download this file."
        );
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Download failed."
      );
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-3">
        <Loader2 className="animate-spin text-blue-700" size={30} />
        <span className="text-slate-600">Loading learning materials...</span>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">

        <header className="rounded-2xl bg-blue-900 p-6 text-white md:p-8">
          <p className="text-sm text-blue-200">Student Learning Centre</p>
          <h1 className="mt-2 text-2xl font-bold md:text-3xl">
            Learning Resources
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Welcome, {studentName}. Access your course materials, study notes
            and class recordings here.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              onClick={() => setCurrentFolder(null)}
              className="flex items-center gap-2 font-semibold text-blue-700"
            >
              <Home size={17} />
              Resources
            </button>

            {breadcrumbs.map((folder) => (
              <span
                key={folder.id}
                className="flex items-center gap-2"
              >
                <ChevronRight size={15} className="text-slate-400" />
                <button
                  onClick={() => setCurrentFolder(folder.id)}
                  className="text-slate-700 hover:text-blue-700"
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </div>

          <button
            onClick={() => void loadResources()}
            className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="border-b p-5">
            <h2 className="font-bold text-slate-900">
              {breadcrumbs.length
                ? breadcrumbs[breadcrumbs.length - 1].name
                : "Your Learning Materials"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {visibleFolders.length} folders · {visibleFiles.length} files
            </p>
          </div>

          {visibleFolders.length === 0 && visibleFiles.length === 0 ? (
            <div className="p-12 text-center">
              <Folder size={48} className="mx-auto text-slate-300" />
              <h3 className="mt-4 font-semibold text-slate-800">
                No resources available yet
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Your administrator has not uploaded materials for this section
                or your cohort yet.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {visibleFolders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => setCurrentFolder(folder.id)}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3">
                    <Folder size={27} className="text-amber-500" />
                    <span className="font-semibold text-slate-800">
                      {folder.name}
                    </span>
                  </span>
                  <ChevronRight size={19} className="text-slate-400" />
                </button>
              ))}

              {visibleFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-blue-700">
                      {getFileIcon(file.file_type)}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-slate-800">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatSize(file.file_size)}
                      </p>
                      {file.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          {file.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => void downloadFile(file)}
                    className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    <Download size={17} />
                    Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="text-center text-xs text-slate-400">
          MedCraft Telehealth Academy · Student Learning Centre
        </p>
      </div>
    </main>
  );
}