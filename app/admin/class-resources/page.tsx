"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Loader2,
  RefreshCw,
  Search,
  Video,
} from "lucide-react";

type LiveClass = {
  id: string;
  title: string;
  description: string | null;
  cohort_id: string | null;
  status: string;
  start_time?: string | null;
  scheduled_at?: string | null;
  duration_minutes?: number | null;
};

type Cohort = { id: string; name: string };

function formatDate(value?: string | null) {
  if (!value) return "Date not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
}

export default function AdminClassResourcesCentrePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        router.replace("/admin/login");
        return;
      }

      const [classResponse, cohortResult] = await Promise.all([
        fetch("/api/admin/live-classes", { cache: "no-store" }),
        supabase.from("cohorts").select("id, name").order("name"),
      ]);

      if (classResponse.status === 401 || classResponse.status === 403) {
        router.replace("/admin/login");
        return;
      }

      const result = await classResponse.json().catch(() => ({}));
      if (!classResponse.ok || !result.success) {
        throw new Error(result.error || "Unable to load live classes.");
      }
      if (cohortResult.error) throw cohortResult.error;

      setClasses(Array.isArray(result.liveClasses) ? result.liveClasses : []);
      setCohorts((cohortResult.data || []) as Cohort[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the class resource centre.");
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  const cohortNames = useMemo(() => new Map(cohorts.map((item) => [item.id, item.name])), [cohorts]);
  const filteredClasses = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...classes]
      .filter((item) => !["cancelled", "archived"].includes(String(item.status).toLowerCase()))
      .filter((item) => !term || `${item.title} ${cohortNames.get(String(item.cohort_id)) || ""}`.toLowerCase().includes(term))
      .sort((a, b) => String(b.start_time || b.scheduled_at || "").localeCompare(String(a.start_time || a.scheduled_at || "")));
  }, [classes, cohortNames, search]);

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-7 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/admin/live-classes" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]">
          <ArrowLeft size={17}/> Back to Live Classes
        </Link>

        <header className="mb-7 rounded-3xl bg-[#082C8B] p-6 text-white shadow-lg sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-teal-100"><BookOpen size={15}/> MEDCRAFT RESOURCE CENTRE</div>
          <h1 className="mt-4 text-3xl font-extrabold">Class Recordings & Materials</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Choose a completed or scheduled class to upload its Zoom recording and PDF notes. New uploads publish automatically to active, paid students in that class cohort.</p>
        </header>

        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search class or cohort" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"/>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-[#082C8B] disabled:opacity-50">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""}/> Refresh
          </button>
        </div>

        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center"><Loader2 size={32} className="mx-auto animate-spin text-[#082C8B]"/><p className="mt-3 text-sm font-semibold text-slate-600">Loading classes...</p></div>
        ) : filteredClasses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><Video size={36} className="mx-auto text-slate-300"/><h2 className="mt-3 font-bold text-slate-700">No matching classes</h2><p className="mt-1 text-sm text-slate-500">Create or schedule a live class first.</p></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredClasses.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#082C8B]">{item.status}</span>
                    <h2 className="mt-3 break-words text-lg font-extrabold text-[#082C8B]">{item.title}</h2>
                    <p className="mt-1 text-sm font-semibold text-teal-700">{cohortNames.get(String(item.cohort_id)) || "Cohort not resolved"}</p>
                  </div>
                  <div className="rounded-xl bg-teal-50 p-3 text-[#12B6AE]"><Video size={23}/></div>
                </div>
                {item.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-500">{item.description}</p>}
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><CalendarDays size={15}/>{formatDate(item.start_time || item.scheduled_at)}</div>
                <Link href={`/admin/live-classes/${item.id}/resources`} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-blue-900"><BookOpen size={17}/> Manage Class Resources</Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
