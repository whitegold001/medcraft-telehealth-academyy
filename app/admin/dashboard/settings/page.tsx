"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Globe, Loader2, Save, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Settings = {
  id: number;
  contact_email: string;
  contact_phone: string;
  linkedin_url: string;
  instagram_url: string;
  instagram_secondary_url: string;
  tiktok_url: string;
  youtube_url: string;
};

const defaults: Settings = {
  id: 1,
  contact_email: "medcraft.telehealthacademy@gmail.com",
  contact_phone: "",
  linkedin_url: "https://ng.linkedin.com/in/medcrafttelehealth-academy",
  instagram_url: "https://www.instagram.com/medcraft_academy/",
  instagram_secondary_url: "https://www.instagram.com/medcraft_telehealth_academy/",
  tiktok_url: "https://www.tiktok.com/@medcraft_academy",
  youtube_url: "https://www.youtube.com/@MedCraftTelehealthAcademy",
};

const fields: Array<{ key: keyof Omit<Settings, "id">; label: string; hint: string; type?: string }> = [
  { key: "contact_email", label: "Public contact email", hint: "medcraft.telehealthacademy@gmail.com", type: "email" },
  { key: "contact_phone", label: "Public telephone / WhatsApp", hint: "+234 …" },
  { key: "linkedin_url", label: "LinkedIn profile URL", hint: "https://www.linkedin.com/company/…", type: "url" },
  { key: "instagram_url", label: "Instagram account 1", hint: "https://www.instagram.com/…", type: "url" },
  { key: "instagram_secondary_url", label: "Instagram account 2", hint: "https://www.instagram.com/…", type: "url" },
  { key: "tiktok_url", label: "TikTok profile", hint: "https://www.tiktok.com/@…", type: "url" },
  { key: "youtube_url", label: "YouTube channel", hint: "https://www.youtube.com/@…", type: "url" },
];

export default function AdminWebsiteSettingsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [form, setForm] = useState<Settings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { router.replace("/admin/login"); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || !["admin", "super_admin"].includes(String(profile.role).toLowerCase())) { router.replace("/admin/login"); return; }
      const { data, error: settingsError } = await (supabase as any).from("site_homepage_settings").select("id,contact_email,contact_phone,linkedin_url,instagram_url,instagram_secondary_url,tiktok_url,youtube_url").eq("id", 1).maybeSingle();
      if (settingsError) throw new Error(`Website settings could not be loaded: ${settingsError.message}. Run the Homepage Experience SQL migration first.`);
      setForm({ ...defaults, ...(data || {}) });
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load website settings."); }
    finally { setLoading(false); }
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      for (const field of fields) {
        const value = String(form[field.key] || "").trim();
        if (field.type === "url" && value) {
          const url = new URL(value);
          if (url.protocol !== "https:") throw new Error(`${field.label} must use an HTTPS URL.`);
        }
      }
      if (form.contact_email && !/^\S+@\S+\.\S+$/.test(form.contact_email)) throw new Error("Enter a valid contact email address.");
      const payload = { ...form, id: 1, updated_at: new Date().toISOString() };
      const { error: saveError } = await (supabase as any).from("site_homepage_settings").upsert(payload, { onConflict: "id" });
      if (saveError) throw saveError;
      setMessage("Website contact and social settings saved. The homepage will refresh these details automatically.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save website settings."); }
    finally { setSaving(false); }
  }

  return (
    <main className="min-h-screen bg-[#F5F8FC] px-4 py-8 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17}/> Back to Admin Dashboard</Link>
        <header className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C6474] p-7 text-white shadow-xl sm:p-9">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-teal-100"><Settings2 size={15}/> WEBSITE SETTINGS</div>
          <h1 className="mt-4 text-3xl font-black sm:text-4xl">Contact & Social Settings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Control the contact information and social destinations shown in the public MedCraft website footer.</p>
        </header>
        {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
        {message && <div role="status" className="mb-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={18} className="shrink-0"/>{message}</div>}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3"><div className="rounded-xl bg-teal-50 p-3 text-teal-700"><Globe size={22}/></div><div><h2 className="text-lg font-extrabold text-[#082C8B]">Public website details</h2><p className="text-sm text-slate-500">Enter the URLs visitors should use to contact and follow MedCraft.</p></div></div>
          {loading ? <div className="py-14 text-center"><Loader2 className="mx-auto animate-spin text-[#082C8B]"/></div> : <form onSubmit={save} className="grid gap-5 md:grid-cols-2">
            {fields.map((field) => <label key={field.key} className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">{field.label}</span><input type={field.type || "text"} value={form[field.key]} onChange={(event) => setForm((previous) => ({ ...previous, [field.key]: event.target.value }))} placeholder={field.hint} className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"/><span className="mt-1 block text-xs text-slate-400">{field.hint}</span></label>)}
            <div className="flex flex-wrap items-center gap-3 md:col-span-2"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3.5 text-sm font-extrabold text-white transition hover:bg-blue-900 disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin"/> : <Save size={17}/>} Save Website Settings</button><button type="button" onClick={() => void load()} disabled={saving} className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600 hover:bg-slate-50">Reload</button></div>
          </form>}
        </section>
        <p className="mt-5 text-xs leading-5 text-slate-400">Changes are stored in site_homepage_settings. The public homepage reads these fields when it loads and during its regular content refresh.</p>
      </div>
    </main>
  );
}
