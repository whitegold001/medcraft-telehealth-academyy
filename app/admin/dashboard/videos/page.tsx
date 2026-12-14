"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Film, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type VideoItem = { id: string; title: string; description: string | null; video_url: string; display_order: number; is_published: boolean };
type VideoForm = { title: string; description: string; video_url: string; display_order: string; is_published: boolean };
const emptyForm: VideoForm = { title: "", description: "", video_url: "", display_order: "0", is_published: true };

export default function AdminHomepageVideosPage() {
  const supabase = useMemo(() => createClient(), []); const router = useRouter();
  const [items, setItems] = useState<VideoItem[]>([]); const [form, setForm] = useState<VideoForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null); const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const db = supabase as any;

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { router.replace("/admin/login"); return; }
      const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || !["admin", "super_admin"].includes(String(profile.role).toLowerCase())) { router.replace("/admin/login"); return; }
      const { data, error: queryError } = await db.from("site_homepage_videos").select("id,title,description,video_url,display_order,is_published").order("display_order", { ascending: true });
      if (queryError) throw new Error(`Video gallery table unavailable: ${queryError.message}. Run the Homepage Experience SQL migration.`);
      setItems((data || []) as VideoItem[]);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load homepage videos."); }
    finally { setLoading(false); }
  }, [db, router, supabase]);
  useEffect(() => { void load(); }, [load]);

  function edit(item: VideoItem) { setEditingId(item.id); setForm({ title: item.title, description: item.description || "", video_url: item.video_url, display_order: String(item.display_order), is_published: item.is_published }); setShowForm(true); setError(""); setMessage(""); }
  function createNew() { setEditingId(null); setForm(emptyForm); setShowForm(true); setError(""); setMessage(""); }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const url = new URL(form.video_url.trim());
      if (url.protocol !== "https:") throw new Error("Video URLs must use HTTPS.");
      if (!form.title.trim()) throw new Error("Enter a video title.");
      if (form.is_published) {
        const publishedOtherVideos = items.filter((item) => item.is_published && item.id !== editingId).length;
        if (publishedOtherVideos >= 4) throw new Error("The homepage displays up to four published videos. Unpublish or remove a video before publishing another.");
      }
      const payload = { title: form.title.trim(), description: form.description.trim() || null, video_url: url.toString(), display_order: Math.max(0, Number(form.display_order) || 0), is_published: form.is_published, updated_at: new Date().toISOString() };
      const result = editingId ? await db.from("site_homepage_videos").update(payload).eq("id", editingId) : await db.from("site_homepage_videos").insert(payload);
      if (result.error) throw result.error;
      setShowForm(false); setEditingId(null); setForm(emptyForm); await load(); setMessage(form.is_published ? "Video saved. It is published on the homepage." : "Video saved as a draft.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save this video."); }
    finally { setSaving(false); }
  }

  async function toggle(item: VideoItem) {
    const { error: updateError } = await db.from("site_homepage_videos").update({ is_published: !item.is_published, updated_at: new Date().toISOString() }).eq("id", item.id);
    if (updateError) setError(updateError.message); else { await load(); setMessage(item.is_published ? "Video moved to drafts." : "Video published on the homepage."); }
  }
  async function remove(item: VideoItem) {
    if (!window.confirm(`Delete homepage video “${item.title}”?`)) return;
    const { error: deleteError } = await db.from("site_homepage_videos").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message); else { await load(); setMessage("Video deleted."); }
  }

  return <main className="min-h-screen bg-[#F5F8FC] p-4 text-slate-800 sm:p-8"><div className="mx-auto max-w-6xl"><Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B]"><ArrowLeft size={17}/> Back to dashboard</Link><header className="mb-7 flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#061B50] to-[#087A82] p-7 text-white sm:flex-row sm:items-end"><div><span className="text-xs font-extrabold uppercase tracking-[.2em] text-teal-200">Public website</span><h1 className="mt-3 text-3xl font-black">Homepage Video Gallery</h1><p className="mt-2 max-w-xl text-sm text-blue-100">Add YouTube, Vimeo or public MP4 links. Publish up to four videos for the homepage gallery.</p></div><button onClick={createNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-extrabold text-[#062D4C]"><Plus size={17}/> Add video</button></header>
    {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}{message && <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17}/>{message}</div>}
    {showForm && <form onSubmit={save} className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2"><label className="text-sm font-bold">Video title<input required maxLength={150} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="text-sm font-bold">Video URL<input required type="url" value={form.video_url} onChange={e=>setForm({...form,video_url:e.target.value})} placeholder="https://youtu.be/..." className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="text-sm font-bold md:col-span-2">Description<textarea rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="text-sm font-bold">Display order<input type="number" min="0" value={form.display_order} onChange={e=>setForm({...form,display_order:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label><label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})} className="h-4 w-4 accent-[#12B6AE]"/> Publish on homepage</label><div className="flex gap-2 md:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?<Loader2 size={16} className="animate-spin"/>:<Save size={16}/>} Save video</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold">Cancel</button></div></form>}
    {loading ? <div className="p-12 text-center"><Loader2 className="mx-auto animate-spin text-[#082C8B]"/></div> : items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><Film size={34} className="mx-auto text-slate-300"/><h2 className="mt-3 font-bold">No homepage videos yet</h2><p className="mt-1 text-sm text-slate-500">Add a YouTube, Vimeo or public video URL to begin.</p></div> : <div className="grid gap-4 md:grid-cols-2">{items.map(item=><article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold text-[#082C8B]">{item.title}</h2><p className="mt-1 break-all text-xs text-slate-400">{item.video_url}</p><span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${item.is_published?"bg-emerald-50 text-emerald-700":"bg-amber-50 text-amber-800"}`}>{item.is_published?"Published":"Draft"}</span></div></div><div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>edit(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"><Pencil size={14}/> Edit</button><button onClick={()=>void toggle(item)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800">{item.is_published?<EyeOff size={14}/>:<Eye size={14}/>}{item.is_published?"Unpublish":"Publish"}</button><button onClick={()=>void remove(item)} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"><Trash2 size={14}/> Delete</button></div></article>)}</div>}
  </div></main>;
}
