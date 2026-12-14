"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import * as tus from "tus-js-client";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Film,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  Video,
  Eye,
  EyeOff,
} from "lucide-react";

type LiveClassInfo = {
  id: string;
  title: string;
  description: string | null;
  cohort_id: string;
  status: string;
  start_time: string | null;
  scheduled_at: string | null;
  duration_minutes: number | null;
};

type ClassResource = {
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

const BUCKET = "class-resources";
const ACCEPTED_VIDEO = ["video/mp4", "video/webm", "video/quicktime"];
const ACCEPTED_PDF = ["application/pdf"];

function formatFileSize(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Unknown size";
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function safeObjectName(fileName: string) {
  return fileName.split(/[\\/]/).pop()!.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 150);
}

function AdminClassResourcesContent() {
  const params = useParams<{ classId: string }>();
  const classId = String(params.classId || "");
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const uploadRef = useRef<tus.Upload | null>(null);

  const [liveClass, setLiveClass] = useState<LiveClassInfo | null>(null);
  const [resources, setResources] = useState<ClassResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        router.replace("/admin/login");
        return;
      }
      const response = await fetch(`/api/admin/live-class-resources?classId=${encodeURIComponent(classId)}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to load class resources.");
      setLiveClass(result.liveClass as LiveClassInfo);
      setResources((result.resources || []) as ClassResource[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load class resources.");
    } finally {
      setLoading(false);
    }
  }, [classId, router, supabase]);

  useEffect(() => { void loadResources(); }, [loadResources]);

  function handleFileChange(file?: File) {
    setError("");
    setSuccess("");
    setSelectedFile(file || null);
    if (!file) return;
    const allowed = [...ACCEPTED_VIDEO, ...ACCEPTED_PDF];
    if (!allowed.includes(file.type)) {
      setSelectedFile(null);
      setError("Choose an MP4, WebM, MOV recording or a PDF file.");
      return;
    }
    if (file.size === 0) {
      setSelectedFile(null);
      setError("The selected file is empty.");
      return;
    }
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    }
  }

  async function uploadWithTus(file: File, objectPath: string, accessToken: string) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const apiKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !apiKey) {
      throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or Supabase public key. Check your .env.local file.");
    }

    const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
    if (!projectRef) throw new Error("Could not determine your Supabase project reference.");
    const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;

    await new Promise<void>((resolve, reject) => {
      const upload = new tus.Upload(file, {
        endpoint,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        chunkSize: 6 * 1024 * 1024,
        headers: {
          authorization: `Bearer ${accessToken}`,
          apikey: apiKey,
        },
        metadata: {
          bucketName: BUCKET,
          objectName: objectPath,
          contentType: file.type,
          cacheControl: "3600",
        },
        onError: (uploadError) => reject(uploadError),
        onProgress: (bytesUploaded, bytesTotal) => {
          setUploadProgress(Math.round((bytesUploaded / bytesTotal) * 100));
        },
        onSuccess: () => resolve(),
      });
      uploadRef.current = upload;
      upload.start();
    });
  }

  async function submitUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!selectedFile || !title.trim()) {
      setError("Enter a resource title and choose a video or PDF file.");
      return;
    }

    const resourceType: "recording" | "pdf" = ACCEPTED_PDF.includes(selectedFile.type) ? "pdf" : "recording";
    const objectFolder = resourceType === "recording" ? "recordings" : "pdfs";
    const objectPath = `${classId}/${objectFolder}/${Date.now()}-${crypto.randomUUID()}-${safeObjectName(selectedFile.name)}`;
    setUploading(true);
    setUploadProgress(0);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        router.replace("/admin/login");
        return;
      }

      await uploadWithTus(selectedFile, objectPath, session.access_token);

      const response = await fetch("/api/admin/live-class-resources", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          classId,
          title: title.trim(),
          description: description.trim(),
          resourceType,
          storagePath: objectPath,
          originalFileName: selectedFile.name,
          mimeType: selectedFile.type,
          fileSizeBytes: selectedFile.size,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        await supabase.storage.from(BUCKET).remove([objectPath]);
        throw new Error(result.error || "File uploaded but its resource record could not be saved.");
      }

      setTitle("");
      setDescription("");
      setSelectedFile(null);
      setUploadProgress(100);
      setSuccess(
        result.notificationCount > 0
          ? `Uploaded and published successfully. ${result.notificationCount} eligible student(s) in this cohort have been notified.`
          : "Uploaded and published successfully. Students in this cohort can now see the resource in their portal."
      );
      await loadResources();
      if (result.notificationWarning) {
        setError(`The resource is published and visible in the portal, but the notification system reported: ${result.notificationWarning}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload class resource.");
    } finally {
      setUploading(false);
      uploadRef.current = null;
    }
  }

  async function updatePublication(resource: ClassResource) {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) { router.replace("/admin/login"); return; }
      const response = await fetch("/api/admin/live-class-resources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ classId, resourceId: resource.id, isPublished: !resource.is_published }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to update resource publication.");
      setSuccess(resource.is_published ? "Resource unpublished." : "Resource published to the assigned cohort.");
      await loadResources();
      if (result.notificationWarning) {
        setError(`Resource was published, but student notification delivery needs attention: ${result.notificationWarning}`);
      } else if (!resource.is_published && result.notificationCount === 0) {
        setError("Resource was published, but no active paid students were found to notify in this cohort. Check course_enrollments.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update resource.");
    } finally { setSaving(false); }
  }

  async function deleteResource(resource: ClassResource) {
    if (!window.confirm(`Delete "${resource.title}" and its stored file?`)) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) { router.replace("/admin/login"); return; }
      const response = await fetch("/api/admin/live-class-resources", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ classId, resourceId: resource.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to delete resource.");
      setSuccess("Class resource deleted.");
      await loadResources();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete resource.");
    } finally { setSaving(false); }
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]"><div className="text-center"><Loader2 size={38} className="mx-auto animate-spin text-[#082C8B]"/><p className="mt-3 text-sm font-semibold text-[#082C8B]">Loading class resources...</p></div></main>;
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/live-classes" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17}/> Back to Live Classes</Link>

        <header className="mb-8 rounded-3xl bg-[#082C8B] p-6 text-white shadow-lg sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-teal-100"><Video size={15}/> CLASS RESOURCE LIBRARY</div>
          <h1 className="mt-4 text-2xl font-extrabold sm:text-3xl">{liveClass?.title || "Class Resources"}</h1>
          <p className="mt-2 text-sm text-blue-100">Upload the class recording or PDF notes. Each successful upload is published automatically to eligible students in this class cohort.</p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold text-blue-100"><span className="rounded-full bg-white/10 px-3 py-1.5">Status: {liveClass?.status || "—"}</span><span className="rounded-full bg-white/10 px-3 py-1.5">Cohort-specific access</span></div>
        </header>

        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="mb-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={18} className="shrink-0"/>{success}</div>}

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5"><h2 className="text-xl font-extrabold text-[#082C8B]">Upload recording or PDF notes</h2><p className="mt-1 text-sm leading-6 text-slate-500">Large videos use resumable uploads. Keep this page open until the upload finishes. Once saved, the resource is published automatically to the class cohort.</p></div>
          <form onSubmit={submitUpload} className="space-y-4">
            <div><label htmlFor="resource-title" className="mb-1.5 block text-sm font-bold text-slate-700">Resource title *</label><input id="resource-title" required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Week 2 — EHR Documentation Class Recording" className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#12B6AE]"/></div>
            <div><label htmlFor="resource-description" className="mb-1.5 block text-sm font-bold text-slate-700">Description (optional)</label><textarea id="resource-description" rows={2} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Briefly describe what students will find in this file." className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#12B6AE]"/></div>
            <div><label htmlFor="resource-file" className="mb-1.5 block text-sm font-bold text-slate-700">Choose file *</label><input id="resource-file" type="file" required accept="video/mp4,video/webm,video/quicktime,application/pdf,.mp4,.webm,.mov,.pdf" disabled={uploading} onChange={(event) => handleFileChange(event.target.files?.[0])} className="block w-full rounded-xl border border-slate-200 p-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-bold file:text-[#082C8B]"/><p className="mt-1 text-xs text-slate-400">Accepted: MP4, WebM, MOV and PDF. Maximum size is determined by your Supabase project storage limit.</p></div>
            {selectedFile && <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><div className="rounded-lg bg-white p-2 text-[#082C8B]">{selectedFile.type === "application/pdf" ? <FileText size={20}/> : <Film size={20}/>}</div><div className="min-w-0 flex-1"><p className="break-all text-sm font-bold text-slate-700">{selectedFile.name}</p><p className="text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p></div></div>}
            {uploading && <div className="rounded-xl bg-blue-50 p-4"><div className="mb-2 flex items-center justify-between text-xs font-bold text-[#082C8B]"><span>Uploading to private storage…</span><span>{uploadProgress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-blue-100"><div className="h-full rounded-full bg-[#12B6AE] transition-all" style={{ width: `${uploadProgress}%` }}/></div><p className="mt-2 text-xs text-slate-500">Resumable upload is active. Keep this browser tab open.</p></div>}
            <button type="submit" disabled={uploading || saving || !selectedFile || !title.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3.5 text-sm font-extrabold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{uploading ? <Loader2 size={17} className="animate-spin"/> : <UploadCloud size={17}/>} {uploading ? `Uploading ${uploadProgress}%` : "Upload Resource"}</button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><div><h2 className="text-xl font-extrabold text-[#082C8B]">Resources for this class</h2><p className="mt-1 text-sm text-slate-500">Draft resources are visible only to administrators.</p></div><button type="button" onClick={() => void loadResources()} disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#082C8B] disabled:opacity-50"><RefreshCw size={15}/> Refresh</button></div>
          {resources.length === 0 ? <div className="p-10 text-center"><FileText size={36} className="mx-auto text-slate-300"/><p className="mt-3 font-bold text-slate-700">No resources uploaded yet</p><p className="mt-1 text-sm text-slate-500">Add the recording and course notes used in this session.</p></div> : <div className="divide-y divide-slate-100">{resources.map((resource) => <article key={resource.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"><div className="flex min-w-0 items-start gap-3"><div className={`rounded-xl p-3 ${resource.resource_type === "recording" ? "bg-blue-50 text-[#082C8B]" : "bg-rose-50 text-rose-700"}`}>{resource.resource_type === "recording" ? <Film size={22}/> : <FileText size={22}/>}</div><div className="min-w-0"><h3 className="font-extrabold text-[#082C8B]">{resource.title}</h3><p className="mt-1 break-all text-xs text-slate-500">{resource.original_file_name} · {formatFileSize(resource.file_size_bytes)}</p>{resource.description && <p className="mt-1 text-xs text-slate-500">{resource.description}</p>}<span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold ${resource.is_published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{resource.is_published ? "PUBLISHED TO STUDENTS" : "DRAFT — ADMIN ONLY"}</span></div></div><div className="flex flex-wrap gap-2"><button type="button" disabled={saving || uploading} onClick={() => void updatePublication(resource)} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${resource.is_published ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>{resource.is_published ? <EyeOff size={14}/> : <Eye size={14}/>} {resource.is_published ? "Unpublish" : "Publish"}</button><button type="button" disabled={saving || uploading} onClick={() => void deleteResource(resource)} className="inline-flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50"><Trash2 size={14}/> Delete</button></div></article>)}</div>}
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-slate-400">MedCraft class resources are stored privately. Published items are made available only to signed-in students assigned to this class&apos;s cohort.</p>
      </div>
    </main>
  );
}
export default function AdminClassResourcesPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="text-center">
            <Loader2
              size={38}
              className="mx-auto animate-spin text-[#082C8B]"
            />
            <p className="mt-3 text-sm font-semibold text-[#082C8B]">
              Loading class resources...
            </p>
          </div>
        </main>
      }
    >
      <AdminClassResourcesContent />
    </Suspense>
  );
}