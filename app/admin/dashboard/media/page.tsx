
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Upload,
  RefreshCw,
  Trash2,
  FileImage,
  FileText,
  FolderOpen,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

const BUCKET = "site-media";
const MAX_SIZE = 10 * 1024 * 1024;

const FOLDERS = [
  "website",
  "testimonials",
  "courses",
  "lessons",
  "students",
  "banners",
];

type MediaFile = {
  name: string;
  id: string | null;
  created_at?: string | null;
  metadata?: {
    mimetype?: string;
    size?: number;
  } | null;
};
export default function MediaLibraryPage() {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<MediaFile[]>([]);
  const [folder, setFolder] = useState("website");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      setError("Please sign in before managing media.");
      setLoading(false);
      return;
    }

    setUserId(data.user.id);
    await loadFiles();
  }

  async function loadFiles() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(folder, {
        limit: 100,
        offset: 0,
        sortBy: { column: "created_at", order: "desc" },
      });

    if (error) {
      setError("Unable to load media: " + error.message);
      setFiles([]);
    } else {
    const actualFiles = ((data || []) as {
  id: string | null;
  name: string;
}[]).filter((item) => item.id !== null);

      setFiles(actualFiles);
    }

    setLoading(false);
  }

  function openFilePicker() {
    if (uploading) return;

    fileInputRef.current?.click();
  }

  async function handleFileSelection(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    setMessage("");
    setError("");

    try {
      if (selectedFile.size > MAX_SIZE) {
        setError("File exceeds the maximum allowed size of 10MB.");
        return;
      }

      if (
        !selectedFile.type.startsWith("image/") &&
        selectedFile.type !== "application/pdf" &&
        selectedFile.type !== "application/msword" &&
        selectedFile.type !==
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        setError("Please select an image, PDF or Word document.");
        return;
      }

      if (!userId) {
        setError("Your session could not be verified. Please sign in again.");
        return;
      }

      setUploading(true);

      const extension =
        selectedFile.name.split(".").pop()?.toLowerCase() || "file";

      const safeName = selectedFile.name
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9-_]/g, "-")
        .slice(0, 70);

      const fileName =
        `${Date.now()}-${crypto.randomUUID()}-${safeName}.${extension}`;

      const storagePath = `${folder}/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, selectedFile, {
          contentType: selectedFile.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      if (!data) {
        throw new Error("Upload did not return a file record.");
      }

      setMessage("File uploaded successfully!");

      await loadFiles();
    } catch (err) {
      console.error("Media upload error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "An unexpected upload error occurred."
      );
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function deleteFile(fileName: string) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${fileName}?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error } = await supabase.storage
      .from(BUCKET)
      .remove([`${folder}/${fileName}`]);

    if (error) {
      setError("Unable to delete file: " + error.message);
      return;
    }

    setMessage("File deleted successfully.");
    await loadFiles();
  }

  function getFileUrl(fileName: string) {
    const { data } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(`${folder}/${fileName}`);

    return data.publicUrl;
  }

  function formatSize(bytes?: number) {
    if (!bytes) return "Size unavailable";

    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <a
          href="/admin/dashboard"
          className="mb-6 inline-block font-semibold text-[#082C8B] hover:underline"
        >
          ← Admin Dashboard
        </a>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Media Library
          </h1>

          <p className="mt-2 text-gray-600">
            Upload and manage website images, documents and resources.
          </p>
        </header>

        {message && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
            <CheckCircle size={19} />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <h2 className="mb-5 text-xl font-bold text-[#082C8B]">
            Upload New Media
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Maximum file size: 10MB. Supported formats: Images, PDF and Word documents.
          </p>

          <div className="mb-5">
            <label className="mb-2 block text-sm font-semibold">
              Select Destination Folder
            </label>

            <select
              value={folder}
              onChange={async (e) => {
                setFolder(e.target.value);
                setMessage("");
                setError("");
              }}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black sm:max-w-md"
            >
              {FOLDERS.map((item) => (
                <option key={item} value={item}>
                  {item.charAt(0).toUpperCase() + item.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx"
            onChange={handleFileSelection}
            className="hidden"
          />

          <button
            type="button"
            onClick={openFilePicker}
            disabled={uploading || !userId}
            className="flex items-center justify-center gap-3 rounded-lg bg-[#082C8B] px-7 py-4 font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload size={20} />

            {uploading ? "Uploading..." : "Choose File to Upload"}
          </button>

          {uploading && (
            <p className="mt-3 text-sm font-medium text-teal-700">
              Please wait while your file is being uploaded.
            </p>
          )}

        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                Uploaded Files
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {files.length} files available in {folder}.
              </p>
            </div>

            <button
              type="button"
              onClick={loadFiles}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw size={17} />
              Refresh
            </button>

          </div>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading files...
            </p>
          ) : files.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">

              <FolderOpen
                size={40}
                className="mx-auto mb-3 text-gray-400"
              />

              <p className="font-semibold text-gray-700">
                No media files found.
              </p>

              <p className="mt-2 text-sm text-gray-500">
                Upload your first file to get started.
              </p>

            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

              {files.map((file) => {
                const url = getFileUrl(file.name);

                const isImage =
                  file.metadata?.mimetype?.startsWith("image/") ||
                  /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(file.name);

                return (
                  <article
                    key={file.name}
                    className="overflow-hidden rounded-xl border border-gray-200"
                  >

                    <div className="flex h-44 items-center justify-center bg-gray-50">

                      {isImage ? (
                        <img
                          src={url}
                          alt={file.name}
                          className="h-full w-full object-contain"
                        />
                      ) : file.name.toLowerCase().endsWith(".pdf") ? (
                        <FileText size={55} className="text-red-500" />
                      ) : (
                        <FileImage size={55} className="text-[#12B6AE]" />
                      )}

                    </div>

                    <div className="p-4">

                      <p className="break-all text-sm font-semibold text-gray-800">
                        {file.name}
                      </p>

                      <p className="mt-2 text-xs text-gray-500">
                        {formatSize(file.metadata?.size)}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">

                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(url);
                            setMessage("File URL copied.");
                          }}
                          className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800"
                        >
                          Copy URL
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteFile(file.name)}
                          className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>

                      </div>
                    </div>

                  </article>
                );
              })}

            </div>
          )}

        </section>

        <footer className="mt-8 text-center text-sm text-gray-500">
          MedCraft Telehealth Academy · Media Management
        </footer>

      </div>
    </main>
  );
}

