
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Globe,
  ImagePlus,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Upload,
  Users,
} from "lucide-react";


type Tab = "updates" | "homepage" | "coaches";
type UpdateItem = {
  id: string;
  title: string | null;
  content: string | null;
  category: string | null;
  status: string | null;
  media_url: string | null;
  created_at: string;
};
type HomepageSettings = {
  id: number;
  hero_kicker: string;
  hero_title: string;
  hero_description: string;
  video_title: string;
  video_description: string;
  video_url: string | null;
};
type Coach = {
  id: string;
  full_name: string;
  role_title: string;
  biography: string | null;
  photo_url: string | null;
  display_order: number;
  is_published: boolean;
};

const emptyUpdate = { title: "", content: "", category: "Announcement", status: "draft", media_url: "" };
const emptyCoach = { id: "", full_name: "", role_title: "Lead Coach", biography: "", photo_url: "", display_order: "0", is_published: true };
const defaultHomepage: HomepageSettings = {
  id: 1,
  hero_kicker: "MEDCRAFT TELEHEALTH ACADEMY",
  hero_title: "Become a Certified Medical Virtual Assistant From Anywhere in the World.",
  hero_description: "Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.",
  video_title: "Discover MedCraft Telehealth Academy",
  video_description: "Meet the academy, explore the learning experience and see how our training prepares students for virtual healthcare support.",
  video_url: null,
};

function isValidHttpsUrl(value: string) {
  if (!value.trim()) return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export default function WebsiteUpdatesPage() {
  const supabase = useMemo(() => createClient(), []);
  // The new homepage tables are introduced by the included SQL migration;
  // this cast avoids requiring regenerated Supabase Database types to build.
  const db = supabase as any;
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("updates");
  const [updates, setUpdates] = useState<UpdateItem[]>([]);
  const [homepage, setHomepage] = useState<HomepageSettings>(defaultHomepage);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [editingUpdateId, setEditingUpdateId] = useState<string | null>(null);
  const [updateForm, setUpdateForm] = useState(emptyUpdate);
  const [coachForm, setCoachForm] = useState(emptyCoach);
  const [showCoachForm, setShowCoachForm] = useState(false);

  const showMessage = (text: string) => { setMessage(text); setError(""); };
  const showError = (text: string) => { setError(text); setMessage(""); };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { router.replace("/admin/login"); return; }
      const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || !["admin", "super_admin"].includes(String(profile.role).toLowerCase())) {
        showError("Administrator access is required to manage public website content.");
        return;
      }

      const [updatesResult, homepageResult, coachesResult] = await Promise.all([
        db.from("site_updates").select("id,title,content,category,status,media_url,created_at").order("created_at", { ascending: false }),
        db.from("site_homepage_settings").select("id,hero_kicker,hero_title,hero_description,video_title,video_description,video_url").eq("id", 1).maybeSingle(),
        db.from("site_coaches").select("id,full_name,role_title,biography,photo_url,display_order,is_published").order("display_order", { ascending: true }),
      ]);
      if (updatesResult.error) throw new Error(`Website updates: ${updatesResult.error.message}`);
      if (homepageResult.error) throw new Error(`Homepage settings: ${homepageResult.error.message}`);
      if (coachesResult.error) throw new Error(`Coach profiles: ${coachesResult.error.message}`);

      setUpdates((updatesResult.data || []) as UpdateItem[]);
      setHomepage({ ...defaultHomepage, ...(homepageResult.data || {}) });
      setCoaches((coachesResult.data || []) as Coach[]);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Unable to load website content. Run the Homepage Content SQL migration if the new tables do not exist.");
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function uploadPublicMedia(file: File, folder: "homepage" | "coaches") {
    if (!file) return null;
    const allowed = folder === "coaches"
      ? ["image/jpeg", "image/png", "image/webp", "image/avif"]
      : ["video/mp4", "video/webm", "video/quicktime"];
    const maxBytes = folder === "coaches" ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    if (!allowed.includes(file.type)) throw new Error(folder === "coaches" ? "Use a JPG, PNG, WebP or AVIF image." : "Use an MP4, WebM or MOV video file.");
    if (file.size > maxBytes) throw new Error(folder === "coaches" ? "Coach images must be 10 MB or smaller." : "The video must be 50 MB or smaller.");
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
    const objectPath = `${folder}/${Date.now()}-${safeName}`;
 const { error: uploadError } = await supabase.storage
  .from("site-media")
  .upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: "3600",
  });
    if (uploadError) throw uploadError;
  const { data } = supabase.storage.from("site-media").getPublicUrl(objectPath);
    if (!data.publicUrl) throw new Error("The media uploaded but a public URL could not be created.");
    return data.publicUrl;
  }

  function startNewUpdate() {
    setEditingUpdateId(null);
    setUpdateForm(emptyUpdate);
    setShowUpdateForm(true);
    setMessage(""); setError("");
  }

  function startEditUpdate(item: UpdateItem) {
    setEditingUpdateId(item.id);
    setUpdateForm({ title: item.title || "", content: item.content || "", category: item.category || "Announcement", status: item.status || "draft", media_url: item.media_url || "" });
    setShowUpdateForm(true);
    setMessage(""); setError("");
  }

  async function saveUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!updateForm.title.trim() || !updateForm.content.trim()) return showError("Provide both an update title and content.");
    if (!isValidHttpsUrl(updateForm.media_url)) return showError("The attachment URL must begin with https://.");
    setSaving(true); setError(""); setMessage("");
    try {
      const payload = { title: updateForm.title.trim(), content: updateForm.content.trim(), category: updateForm.category, status: updateForm.status, media_url: updateForm.media_url.trim() || null };
      const result = editingUpdateId
        ? await db.from("site_updates").update(payload).eq("id", editingUpdateId)
        : await db.from("site_updates").insert(payload);
      if (result.error) throw result.error;
      setShowUpdateForm(false); setEditingUpdateId(null); setUpdateForm(emptyUpdate);
      await loadData();
      showMessage(updateForm.status === "published" ? "Update saved and published. It is now available on the public homepage." : "Update saved as a draft. It is not visible publicly yet.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to save this update."); }
    finally { setSaving(false); }
  }

  async function toggleUpdateStatus(item: UpdateItem) {
    const nextStatus = item.status === "published" ? "draft" : "published";
    setSaving(true);
    try {
      const { error: updateError } = await db.from("site_updates").update({ status: nextStatus }).eq("id", item.id);
      if (updateError) throw updateError;
      await loadData();
      showMessage(nextStatus === "published" ? "Update published. Refresh the public homepage to see it." : "Update moved back to drafts.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to change update status."); }
    finally { setSaving(false); }
  }

  async function deleteUpdate(id: string) {
    if (!window.confirm("Delete this website update? This cannot be undone.")) return;
    try {
      const { error: deleteError } = await db.from("site_updates").delete().eq("id", id);
      if (deleteError) throw deleteError;
      await loadData(); showMessage("Website update deleted.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to delete update."); }
  }

  async function saveHomepage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!homepage.hero_title.trim() || !homepage.hero_description.trim()) return showError("The homepage headline and description cannot be empty.");
    if (!isValidHttpsUrl(homepage.video_url || "")) return showError("Video URL must use HTTPS.");
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: saveError } = await db.from("site_homepage_settings").upsert({ ...homepage, id: 1, updated_at: new Date().toISOString() }, { onConflict: "id" });
      if (saveError) throw saveError;
      showMessage("Homepage settings saved. The public homepage will use the new text and video on its next load.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to save homepage settings."); }
    finally { setSaving(false); }
  }

  async function handleVideoUpload(file?: File) {
    if (!file) return;
    setUploading(true); setError(""); setMessage("");
    try {
      const url = await uploadPublicMedia(file, "homepage");
      if (url) setHomepage((previous) => ({ ...previous, video_url: url }));
      showMessage("Video uploaded. Click Save Homepage Settings to publish it on the public website.");
    } catch (err) { showError(err instanceof Error ? err.message : "Video upload failed."); }
    finally { setUploading(false); }
  }

  function startNewCoach() {
    setCoachForm(emptyCoach); setShowCoachForm(true); setError(""); setMessage("");
  }

  function startEditCoach(coach: Coach) {
    setCoachForm({ id: coach.id, full_name: coach.full_name, role_title: coach.role_title, biography: coach.biography || "", photo_url: coach.photo_url || "", display_order: String(coach.display_order), is_published: coach.is_published });
    setShowCoachForm(true); setError(""); setMessage("");
  }

  async function handleCoachPhoto(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try {
      const url = await uploadPublicMedia(file, "coaches");
      if (url) setCoachForm((previous) => ({ ...previous, photo_url: url }));
      showMessage("Coach photo uploaded. Save the coach profile to make it public.");
    } catch (err) { showError(err instanceof Error ? err.message : "Coach photo upload failed."); }
    finally { setUploading(false); }
  }

  async function saveCoach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!coachForm.full_name.trim() || !coachForm.role_title.trim()) return showError("Enter the coach's name and role title.");
    if (!isValidHttpsUrl(coachForm.photo_url)) return showError("Coach photo URL must use HTTPS.");
    setSaving(true); setError(""); setMessage("");
    try {
      const payload = { full_name: coachForm.full_name.trim(), role_title: coachForm.role_title.trim(), biography: coachForm.biography.trim() || null, photo_url: coachForm.photo_url.trim() || null, display_order: Math.max(0, Number(coachForm.display_order) || 0), is_published: coachForm.is_published, updated_at: new Date().toISOString() };
      const result = coachForm.id
        ? await db.from("site_coaches").update(payload).eq("id", coachForm.id)
        : await db.from("site_coaches").insert(payload);
      if (result.error) throw result.error;
      setShowCoachForm(false); setCoachForm(emptyCoach); await loadData();
      showMessage("Coach profile saved. If published, it will appear on the homepage.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to save coach profile."); }
    finally { setSaving(false); }
  }

  async function deleteCoach(id: string) {
    if (!window.confirm("Delete this coach profile from the homepage?")) return;
    try {
      const { error: deleteError } = await db.from("site_coaches").delete().eq("id", id);
      if (deleteError) throw deleteError;
      await loadData(); showMessage("Coach profile deleted.");
    } catch (err) { showError(err instanceof Error ? err.message : "Unable to delete coach profile."); }
  }

  const publishedCount = updates.filter((item) => item.status === "published").length;
  const draftCount = updates.filter((item) => item.status !== "published").length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#082C8B] hover:border-[#12B6AE] hover:bg-teal-50"><ArrowLeft size={17} /> Back to Dashboard</Link>
        <header className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">Website Management</p><h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">Homepage & Website Content</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Manage public announcements, homepage text, lead coach profiles, photos and the introduction video.</p></div><button type="button" onClick={() => void loadData()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#082C8B] disabled:opacity-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh content</button></header>

        {message && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={18} className="mt-0.5 shrink-0" />{message}</div>}
        {error && <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}

        <div className="mb-6 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Total updates</p><p className="mt-2 text-3xl font-extrabold text-[#082C8B]">{updates.length}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Published updates</p><p className="mt-2 text-3xl font-extrabold text-emerald-700">{publishedCount}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Lead coach profiles</p><p className="mt-2 text-3xl font-extrabold text-[#12B6AE]">{coaches.length}</p></div></div>

        <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
          {([ ["updates", "Announcements & Updates"], ["homepage", "Homepage Content"], ["coaches", "Lead Coaches"] ] as [Tab, string][]).map(([tab, label]) => <button type="button" key={tab} onClick={() => { setActiveTab(tab); setError(""); setMessage(""); }} className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${activeTab === tab ? "bg-[#082C8B] text-white" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>)}
        </div>

        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-[#082C8B]"><Loader2 size={28} className="mx-auto animate-spin"/><p className="mt-3 text-sm">Loading website content…</p></div> : null}

        {!loading && activeTab === "updates" && <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center"><div><h2 className="text-lg font-extrabold text-[#082C8B]">Published announcements and news</h2><p className="mt-1 text-sm text-slate-500">Published updates automatically appear in the homepage Latest from MedCraft section.</p></div><button type="button" onClick={() => { setEditingUpdateId(null); setUpdateForm(emptyUpdate); setShowUpdateForm((v) => !v); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"><Plus size={17}/>{showUpdateForm ? "Close form" : "Create update"}</button></div>
          {showUpdateForm && <form onSubmit={saveUpdate} className="grid gap-4 border-b border-slate-100 bg-slate-50/70 p-5 md:grid-cols-2"><div><label className="mb-1.5 block text-sm font-bold">Title *</label><input required maxLength={180} value={updateForm.title} onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"/></div><div><label className="mb-1.5 block text-sm font-bold">Category</label><select value={updateForm.category} onChange={(e) => setUpdateForm({ ...updateForm, category: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"><option>Announcement</option><option>Cohort</option><option>News</option><option>Promotion</option><option>Event</option></select></div><div className="md:col-span-2"><label className="mb-1.5 block text-sm font-bold">Content *</label><textarea required rows={5} maxLength={8000} value={updateForm.content} onChange={(e) => setUpdateForm({ ...updateForm, content: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"/></div><div><label className="mb-1.5 block text-sm font-bold">Optional attachment URL</label><input type="url" value={updateForm.media_url} onChange={(e) => setUpdateForm({ ...updateForm, media_url: e.target.value })} placeholder="https://…" className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"/></div><div><label className="mb-1.5 block text-sm font-bold">Publication status</label><select value={updateForm.status} onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900"><option value="draft">Save as draft</option><option value="published">Publish immediately</option></select></div><div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? <Loader2 size={16} className="animate-spin"/> : <Send size={16}/>} {editingUpdateId ? "Save changes" : "Save update"}</button><button type="button" onClick={() => setShowUpdateForm(false)} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600">Cancel</button></div></form>}
          <div className="divide-y divide-slate-100">{updates.length === 0 ? <div className="p-10 text-center"><Megaphone size={35} className="mx-auto text-slate-300"/><p className="mt-3 font-bold text-slate-700">No website updates yet</p><p className="mt-1 text-sm text-slate-500">Create and publish an announcement to show it on the public homepage.</p></div> : updates.map((item) => <article key={item.id} className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap gap-2"><span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#082C8B]">{item.category || "Announcement"}</span><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${item.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{item.status === "published" ? "Published" : "Draft"}</span></div><h3 className="font-extrabold text-slate-800">{item.title || "Untitled update"}</h3><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm leading-6 text-slate-500">{item.content}</p><p className="mt-2 text-xs text-slate-400">Created {new Date(item.created_at).toLocaleString("en-NG")}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => startEditUpdate(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"><Edit3 size={14}/> Edit</button><button type="button" disabled={saving} onClick={() => void toggleUpdateStatus(item)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 disabled:opacity-50"><Globe size={14}/>{item.status === "published" ? "Unpublish" : "Publish"}</button><button type="button" onClick={() => void deleteUpdate(item.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700"><Trash2 size={14}/> Delete</button></div></article>)}</div>
        </section>}

        {!loading && activeTab === "homepage" && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-6"><h2 className="text-xl font-extrabold text-[#082C8B]">Homepage headline and introduction video</h2><p className="mt-1 text-sm text-slate-500">Changes here are read directly by the public homepage.</p></div><form onSubmit={saveHomepage} className="space-y-5"><div><label className="mb-1.5 block text-sm font-bold">Hero kicker</label><input value={homepage.hero_kicker} onChange={(e) => setHomepage({ ...homepage, hero_kicker: e.target.value })} maxLength={100} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Main homepage headline *</label><textarea required rows={2} maxLength={240} value={homepage.hero_title} onChange={(e) => setHomepage({ ...homepage, hero_title: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Homepage introduction *</label><textarea required rows={4} maxLength={1200} value={homepage.hero_description} onChange={(e) => setHomepage({ ...homepage, hero_description: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div><div className="grid gap-4 md:grid-cols-2"><div><label className="mb-1.5 block text-sm font-bold">Video section heading</label><input value={homepage.video_title} onChange={(e) => setHomepage({ ...homepage, video_title: e.target.value })} maxLength={150} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Video section description</label><textarea rows={3} value={homepage.video_description} onChange={(e) => setHomepage({ ...homepage, video_description: e.target.value })} maxLength={600} className="w-full rounded-xl border border-slate-200 p-3 text-sm"/></div></div><div className="rounded-2xl border border-dashed border-slate-300 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-extrabold text-[#082C8B]">Introduction video</h3><p className="mt-1 text-xs text-slate-500">Upload MP4, WebM or MOV (maximum 50 MB), or paste a public HTTPS video link.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50"><Upload size={16}/>{uploading ? "Uploading…" : "Upload video"}<input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" disabled={uploading} onChange={(e) => { void handleVideoUpload(e.target.files?.[0]); e.currentTarget.value = ""; }}/></label></div><label className="mt-4 block text-sm font-bold">Video URL<input type="url" value={homepage.video_url || ""} onChange={(e) => setHomepage({ ...homepage, video_url: e.target.value || null })} placeholder="https://…" className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"/></label>{homepage.video_url && <p className="mt-2 break-all text-xs text-emerald-700">Video URL ready: {homepage.video_url}</p>}</div><button type="submit" disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3.5 text-sm font-extrabold text-white disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin"/> : <Save size={17}/>} Save Homepage Settings</button></form></section>}

        {!loading && activeTab === "coaches" && <section className="rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center"><div><h2 className="text-xl font-extrabold text-[#082C8B]">Lead coach profiles</h2><p className="mt-1 text-sm text-slate-500">Add the real lead coaches and upload their photographs for the public homepage.</p></div><button type="button" onClick={startNewCoach} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"><Plus size={17}/> Add coach</button></div>
          {showCoachForm && <form onSubmit={saveCoach} className="grid gap-4 border-b border-slate-100 bg-slate-50/70 p-5 md:grid-cols-2"><div><label className="mb-1.5 block text-sm font-bold">Coach full name *</label><input required value={coachForm.full_name} onChange={(e) => setCoachForm({ ...coachForm, full_name: e.target.value })} maxLength={120} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Role / title *</label><input required value={coachForm.role_title} onChange={(e) => setCoachForm({ ...coachForm, role_title: e.target.value })} maxLength={120} placeholder="Lead Coach" className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/></div><div className="md:col-span-2"><label className="mb-1.5 block text-sm font-bold">Short biography</label><textarea rows={3} maxLength={800} value={coachForm.biography} onChange={(e) => setCoachForm({ ...coachForm, biography: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Display order</label><input type="number" min="0" max="99" value={coachForm.display_order} onChange={(e) => setCoachForm({ ...coachForm, display_order: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/></div><div><label className="mb-1.5 block text-sm font-bold">Coach photo</label><label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-sm font-bold text-[#082C8B]"><ImagePlus size={17}/>{uploading ? "Uploading photo…" : "Choose photo"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" disabled={uploading} onChange={(e) => { void handleCoachPhoto(e.target.files?.[0]); e.currentTarget.value = ""; }}/></label></div>{coachForm.photo_url && <div className="flex items-center gap-3 md:col-span-2"><img src={coachForm.photo_url} alt="Coach preview" className="h-20 w-20 rounded-xl object-cover"/><span className="break-all text-xs text-emerald-700">Photo uploaded and ready.</span></div>}<label className="flex items-center gap-2 text-sm font-semibold md:col-span-2"><input type="checkbox" checked={coachForm.is_published} onChange={(e) => setCoachForm({ ...coachForm, is_published: e.target.checked })} className="h-4 w-4 accent-[#12B6AE]"/> Publish this coach on the public homepage</label><div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/> Save coach</button><button type="button" onClick={() => { setShowCoachForm(false); setCoachForm(emptyCoach); }} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600">Cancel</button></div></form>}
          {coaches.length === 0 ? <div className="p-10 text-center"><Users size={36} className="mx-auto text-slate-300"/><h3 className="mt-3 font-bold text-slate-700">No coach profiles yet</h3><p className="mt-1 text-sm text-slate-500">Add each lead coach and upload their actual photograph.</p></div> : <div className="divide-y divide-slate-100">{coaches.map((coach) => <article key={coach.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"><div className="flex min-w-0 items-center gap-4">{coach.photo_url ? <img src={coach.photo_url} alt={coach.full_name} className="h-16 w-16 rounded-xl object-cover"/> : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-teal-50 text-[#12B6AE]"><Users size={25}/></div>}<div className="min-w-0"><h3 className="font-extrabold text-[#082C8B]">{coach.full_name}</h3><p className="text-sm text-slate-500">{coach.role_title}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${coach.is_published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{coach.is_published ? "Published" : "Draft"}</span></div></div><div className="flex gap-2"><button type="button" onClick={() => startEditCoach(coach)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"><Edit3 size={14} className="mr-1 inline"/>Edit</button><button type="button" onClick={() => void deleteCoach(coach.id)} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700"><Trash2 size={14} className="mr-1 inline"/>Delete</button></div></article>)}</div>}
        </section>}

        <div className="mt-7 rounded-2xl bg-[#082C8B] p-5 text-white"><div className="flex items-center gap-3"><Megaphone className="text-[#12B6AE]" size={23}/><h3 className="font-bold">How publishing works</h3></div><p className="mt-2 text-sm leading-6 text-blue-100">Published announcements, homepage settings and coach profiles are read directly from Supabase by the public homepage. Draft updates and unpublished coaches stay private. After saving, refresh the public homepage to see the latest version.</p></div>
      </div>
    </main>
  );
}
