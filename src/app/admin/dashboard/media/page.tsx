
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  UploadCloud, Image as ImageIcon, Video,
  FileText, Trash2, Loader2, ShieldCheck,
  FolderOpen, RefreshCw
} from "lucide-react";

type MediaAsset = {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
  bucket_name: string;
  file_type: string | null;
  file_size: number | null;
  visibility: string;
  created_at: string;
};

export default function MediaUploadPage() {
  const router = useRouter();
  const supabase = createClient();

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [title, setTitle] = useState("");
  const [bucket, setBucket] = useState("site-media");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isAdmin = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/admin/login");
      return false;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const allowed = [
      "super_admin",
      "content_manager",
      "course_manager",
      "student_manager"
    ];

    if (!profile || !allowed.includes(profile.role)) {
      router.replace("/admin/login");
      return false;
    }

    return true;
  };

  const loadAssets = async () => {
    const { data, error } = await supabase
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
      return;
    }

    setAssets((data || []) as MediaAsset[]);
  };

  useEffect(() => {
    let active = true;

    async function initialise() {
      const allowed = await isAdmin();

      if (allowed && active) {
        await loadAssets();
      }

      if (active) setChecking(false);
    }

    initialise();

    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    if (file.size > 45 * 1024 * 1024) {
      setError("The maximum upload size for this form is 45 MB.");
      return;
    }

    if (
      bucket === "site-media" &&
      !file.type.startsWith("image/")
    ) {
      setError("Website media accepts image files only.");
      return;
    }

    if (
      bucket === "course-videos" &&
      !file.type.startsWith("video/")
    ) {
      setError("Please select a video file.");
      return;
    }

    if (
      bucket === "learning-resources" &&
      !(
        file.type === "application/pdf" ||
        file.type.startsWith("text/") ||
        file.type.includes("word") ||
        file.type.includes("officedocument")
      )
    ) {
      setError("Please select a PDF, Word document or text file.");
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/admin/login");
        return;
      }

      const allowed = await isAdmin();

      if (!allowed) return;

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${user.id}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type
        });

      if (uploadError) throw uploadError;

      const { error: databaseError } = await supabase
        .from("media_assets")
        .insert({
          title: title.trim() || file.name,
          file_name: file.name,
          file_path: filePath,
          bucket_name: bucket,
          file_type: file.type,
          file_size: file.size,
          visibility: bucket === "site-media" ? "public" : "private",
          uploaded_by: user.id
        });

      if (databaseError) {
        await supabase.storage.from(bucket).remove([filePath]);
        throw databaseError;
      }

      setMessage("Your file was uploaded successfully!");
      setTitle("");
      setFile(null);

      const input = document.getElementById(
        "media-file"
      ) as HTMLInputElement | null;

      if (input) input.value = "";

      await loadAssets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function deleteAsset(asset: MediaAsset) {
    if (!window.confirm(`Delete ${asset.file_name}?`)) return;

    setError("");
    setMessage("");

    const { error: storageError } = await supabase.storage
      .from(asset.bucket_name)
      .remove([asset.file_path]);

    if (storageError) {
      setError(storageError.message);
      return;
    }

    const { error: databaseError } = await supabase
      .from("media_assets")
      .delete()
      .eq("id", asset.id);

    if (databaseError) {
      setError(databaseError.message);
      return;
    }

    setMessage("File deleted successfully.");
    await loadAssets();
  }

  function formatSize(bytes: number | null) {
    if (!bytes) return "Unknown size";
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  if (checking) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-[#12B6AE]" size={35} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-5 md:p-10">
      <div className="max-w-7xl mx-auto">

        <header className="flex flex-wrap justify-between gap-4 items-center mb-9">
          <div>
            <p className="text-[#12B6AE] text-xs font-bold tracking-widest uppercase">
              Academy Administration
            </p>
            <h1 className="text-3xl font-extrabold text-[#082C8B] mt-2">
              Media Upload Centre
            </h1>
            <p className="text-slate-500 mt-2">
              Upload and manage MedCraft website content.
            </p>
          </div>

          <button
            onClick={() => router.push("/admin/dashboard")}
            className="bg-[#082C8B] text-white px-5 py-3 rounded-lg font-semibold"
          >
            Back to Dashboard
          </button>
        </header>

        <div className="grid lg:grid-cols-3 gap-7">

          <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 md:p-8">
            <div className="flex items-center gap-3 mb-7">
              <div className="bg-teal-50 text-[#12B6AE] p-3 rounded-xl">
                <UploadCloud size={26} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Upload New File
                </h2>
                <p className="text-sm text-slate-500">
                  Select a file and its destination.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpload} className="space-y-6">

              <div>
                <label className="block text-sm font-semibold mb-2">
                  File Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. December Cohort Flyer"
                  className="w-full border border-slate-200 rounded-lg p-3 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Upload Category
                </label>
                <select
                  value={bucket}
                  onChange={(e) => {
                    setBucket(e.target.value);
                    setFile(null);
                  }}
                  className="w-full border border-slate-200 rounded-lg p-3 bg-white outline-none"
                >
                  <option value="site-media">
                    Website Images and Flyers
                  </option>
                  <option value="course-videos">
                    Training Videos
                  </option>
                  <option value="learning-resources">
                    PDF and Learning Documents
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Choose File
                </label>

                <label
                  htmlFor="media-file"
                  className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-10 cursor-pointer hover:border-[#12B6AE] hover:bg-teal-50/30 transition"
                >
                  <UploadCloud size={38} className="text-[#12B6AE] mb-3" />
                  <span className="font-semibold text-[#082C8B]">
                    {file ? file.name : "Click to select a file"}
                  </span>
                  <span className="text-xs text-slate-400 mt-2">
                    Maximum file size: 45 MB
                  </span>
                </label>

                <input
                  id="media-file"
                  type="file"
                  className="hidden"
                  accept={
                    bucket === "site-media"
                      ? "image/*"
                      : bucket === "course-videos"
                      ? "video/*"
                      : ".pdf,.doc,.docx,.txt"
                  }
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>

              {message && (
                <p className="bg-green-50 text-green-700 p-3 rounded-lg text-sm">
                  {message}
                </p>
              )}

              {error && (
                <p className="bg-red-50 text-red-700 p-3 rounded-lg text-sm">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#082C8B] text-white p-4 rounded-lg font-bold flex justify-center items-center gap-3 hover:bg-[#12B6AE] hover:text-[#062D4C] transition disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={20} />
                    Uploading...
                  </>
                ) : (
                  <>
                    <UploadCloud size={20} />
                    Upload to MedCraft
                  </>
                )}
              </button>
            </form>
          </section>

          <aside className="bg-[#082C8B] rounded-2xl p-7 text-white">
            <ShieldCheck size={35} className="text-[#12B6AE] mb-5" />
            <h2 className="text-xl font-bold mb-4">
              Secure Media Storage
            </h2>
            <p className="text-blue-100 text-sm leading-7 mb-7">
              Your uploads are stored in your MedCraft Supabase project.
              Private learning resources and training videos are not
              publicly accessible.
            </p>

            <div className="space-y-5">
              <div className="flex gap-3">
                <ImageIcon className="text-[#12B6AE]" />
                <div>
                  <p className="font-semibold">Website Media</p>
                  <p className="text-xs text-blue-200">Public images and flyers</p>
                </div>
              </div>

              <div className="flex gap-3">
                <Video className="text-[#12B6AE]" />
                <div>
                  <p className="font-semibold">Course Videos</p>
                  <p className="text-xs text-blue-200">Private training content</p>
                </div>
              </div>

              <div className="flex gap-3">
                <FileText className="text-[#12B6AE]" />
                <div>
                  <p className="font-semibold">Learning Resources</p>
                  <p className="text-xs text-blue-200">Protected documents</p>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <section className="mt-10 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                Uploaded Media
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {assets.length} files in your media library
              </p>
            </div>

            <button
              onClick={loadAssets}
              className="flex items-center gap-2 text-[#082C8B] font-semibold"
            >
              <RefreshCw size={17} /> Refresh
            </button>
          </div>

          {assets.length === 0 ? (
            <div className="text-center py-14 text-slate-400">
              <FolderOpen size={42} className="mx-auto mb-3" />
              No files uploaded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="p-3">File</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Size</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset) => (
                    <tr key={asset.id} className="border-b last:border-0">
                      <td className="p-3 font-semibold text-[#082C8B]">
                        {asset.title}
                        <p className="text-xs text-slate-400 font-normal">
                          {asset.file_name}
                        </p>
                      </td>
                      <td className="p-3">
                        {asset.bucket_name}
                      </td>
                      <td className="p-3">
                        {formatSize(asset.file_size)}
                      </td>
                      <td className="p-3">
                        {new Date(asset.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => deleteAsset(asset)}
                          className="text-red-500 hover:text-red-700"
                          aria-label={`Delete ${asset.file_name}`}
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
