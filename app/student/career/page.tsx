"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft, ArrowUpRight, BriefcaseBusiness, Building2, CalendarDays,
  CheckCircle2, Loader2, MapPin, RefreshCw, Search, Send, Sparkles,
} from "lucide-react";

type Job = {
  id: string; title: string; company_name: string; category: string;
  location: string; work_mode: string; employment_type: string;
  salary_range: string | null; description: string; responsibilities: string | null;
  requirements: string; application_instructions: string | null;
  application_deadline: string | null; created_at: string;
};
type Application = {
  id: string; job_id: string; status: string; cover_note: string; job?: { title: string; company_name: string; status: string } | null;
  resume_url: string | null; portfolio_url: string | null; created_at: string;
  updated_at: string; admin_notes: string | null;
};
type ApiData = { success?: boolean; error?: string; jobs?: Job[]; applications?: Application[] };

const statusLabels: Record<string, string> = {
  submitted: "Submitted", reviewing: "Under review", shortlisted: "Shortlisted",
  interview: "Interview", offered: "Offer received", hired: "Hired",
  rejected: "Not selected", withdrawn: "Withdrawn",
};
function statusClass(status: string) {
  if (["shortlisted", "interview", "offered", "hired"].includes(status)) return "bg-emerald-50 text-emerald-700";
  if (status === "rejected" || status === "withdrawn") return "bg-slate-100 text-slate-500";
  if (status === "reviewing") return "bg-amber-50 text-amber-700";
  return "bg-blue-50 text-[#082C8B]";
}
function prettyDate(value: string | null) {
  if (!value) return "No deadline stated";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(date);
}

export default function StudentCareerPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [workMode, setWorkMode] = useState("All work modes");
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [coverNote, setCoverNote] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tab, setTab] = useState<"opportunities" | "applications">("opportunities");

  const loadData = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) { router.replace("/student/login"); return; }
      const response = await fetch("/api/student/career", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (response.status === 401) { router.replace("/student/login"); return; }
      const result = (await response.json()) as ApiData;
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to load career opportunities.");
      setJobs(result.jobs || []);
      setApplications(result.applications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Career Launch.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [router, supabase]);

  useEffect(() => { void loadData(true); }, [loadData]);

  const categories = useMemo(() => ["All categories", ...new Set(jobs.map((job) => job.category).filter(Boolean))], [jobs]);
  const filteredJobs = useMemo(() => jobs.filter((job) => {
    const text = `${job.title} ${job.company_name} ${job.category} ${job.description} ${job.location}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (category === "All categories" || job.category === category) && (workMode === "All work modes" || job.work_mode === workMode);
  }), [jobs, query, category, workMode]);
  const applicationByJob = useMemo(() => new Map(applications.map((application) => [application.job_id, application])), [applications]);

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeJob) return;
    setError(""); setSuccess("");
    if (coverNote.trim().length < 40) { setError("Your cover note must contain at least 40 characters."); return; }
    setSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) { router.replace("/student/login"); return; }
      const response = await fetch("/api/student/career", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ jobId: activeJob.id, coverNote, resumeUrl: resumeUrl || null, portfolioUrl: portfolioUrl || null }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to submit application.");
      setSuccess("Your application has been submitted successfully.");
      setActiveJob(null); setCoverNote(""); setResumeUrl(""); setPortfolioUrl("");
      setTab("applications"); await loadData(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit application.");
    } finally { setSubmitting(false); }
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]"><div className="text-center"><Loader2 className="mx-auto animate-spin text-[#082C8B]" size={40}/><p className="mt-4 text-sm font-semibold text-[#082C8B]">Loading Career Launch...</p></div></main>;

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/student/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17}/> Student Dashboard</Link>

        <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#082C8B] shadow-xl">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#12B6AE]/20 blur-3xl"/>
          <div className="relative flex flex-col justify-between gap-7 p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-extrabold tracking-wider text-teal-100"><Sparkles size={15}/> MEDCRAFT CAREER LAUNCH</div>
              <h1 className="text-3xl font-extrabold text-white sm:text-4xl">Turn your skills into opportunities.</h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100">Explore opportunities shared by the academy, present your experience and track every application from your student portal.</p>
            </div>
            <div className="grid w-full max-w-xs grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">Open opportunities</p><p className="mt-1 text-3xl font-extrabold">{jobs.length}</p></div>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">My applications</p><p className="mt-1 text-3xl font-extrabold">{applications.length}</p></div>
            </div>
          </div>
        </section>

        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={18}/>{success}</div>}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button type="button" onClick={() => { setTab("opportunities"); setActiveJob(null); }} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab === "opportunities" ? "bg-[#082C8B] text-white" : "text-slate-600 hover:bg-slate-50"}`}>Opportunities</button>
            <button type="button" onClick={() => { setTab("applications"); setActiveJob(null); }} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab === "applications" ? "bg-[#082C8B] text-white" : "text-slate-600 hover:bg-slate-50"}`}>My applications ({applications.length})</button>
          </div>
          <button type="button" onClick={() => { setRefreshing(true); void loadData(false); }} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#082C8B] disabled:opacity-50"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh</button>
        </div>

        {tab === "opportunities" && !activeJob && (
          <>
            <section className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_210px_190px]">
              <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search roles, companies or skills..." className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#12B6AE]"/></div>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700">{categories.map((item) => <option key={item}>{item}</option>)}</select>
              <select value={workMode} onChange={(event) => setWorkMode(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700"><option>All work modes</option><option>Remote</option><option>Hybrid</option><option>On-site</option></select>
            </section>
            {filteredJobs.length ? <div className="grid gap-5 lg:grid-cols-2">
              {filteredJobs.map((job) => {
                const existing = applicationByJob.get(job.id);
                return <article key={job.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6">
                  <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#082C8B]"><Building2 size={23}/></div><div className="min-w-0"><h2 className="text-lg font-extrabold text-[#082C8B]">{job.title}</h2><p className="mt-0.5 text-sm text-slate-500">{job.company_name}</p></div></div><span className="shrink-0 rounded-full bg-teal-50 px-3 py-1 text-[10px] font-extrabold text-teal-800">{job.work_mode}</span></div>
                  <p className="mt-4 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">{job.description}</p>
                  <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-500"><span className="rounded-lg bg-slate-50 px-3 py-2">{job.category}</span><span className="rounded-lg bg-slate-50 px-3 py-2">{job.employment_type}</span><span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-3 py-2"><MapPin size={13}/>{job.location}</span></div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><div className="text-xs text-slate-500">{job.salary_range ? <span className="font-bold text-slate-700">{job.salary_range}</span> : "Compensation not specified"}<p className="mt-1 inline-flex items-center gap-1"><CalendarDays size={13}/> Deadline: {prettyDate(job.application_deadline)}</p></div>{existing ? <span className={`rounded-full px-3 py-2 text-xs font-extrabold ${statusClass(existing.status)}`}>{statusLabels[existing.status] || existing.status}</span> : <button type="button" onClick={() => { setActiveJob(job); setCoverNote(""); setResumeUrl(""); setPortfolioUrl(""); }} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white hover:bg-blue-900">View & apply <ArrowUpRight size={16}/></button>}</div>
                </article>;
              })}
            </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><BriefcaseBusiness size={38} className="mx-auto text-slate-300"/><h3 className="mt-4 font-bold text-slate-700">No matching opportunities</h3><p className="mt-2 text-sm text-slate-500">Try another search, or check again when the academy publishes new vacancies.</p></div>}
          </>
        )}

        {activeJob && tab === "opportunities" && (
          <section className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <button type="button" onClick={() => setActiveJob(null)} className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#082C8B]"><ArrowLeft size={14}/> Back to opportunities</button>
              <div className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]"><Building2 size={24}/></div><div><h2 className="text-2xl font-extrabold text-[#082C8B]">{activeJob.title}</h2><p className="mt-1 text-sm text-slate-500">{activeJob.company_name}</p></div></div>
              <div className="mt-5 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-teal-50 px-3 py-1.5 font-bold text-teal-800">{activeJob.work_mode}</span><span className="rounded-full bg-slate-100 px-3 py-1.5 font-bold text-slate-600">{activeJob.employment_type}</span><span className="rounded-full bg-slate-100 px-3 py-1.5 font-bold text-slate-600">{activeJob.location}</span></div>
              <div className="mt-6 space-y-5"><div><h3 className="font-extrabold text-[#082C8B]">About the opportunity</h3><p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{activeJob.description}</p></div>{activeJob.responsibilities && <div><h3 className="font-extrabold text-[#082C8B]">Responsibilities</h3><p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{activeJob.responsibilities}</p></div>}<div><h3 className="font-extrabold text-[#082C8B]">Requirements</h3><p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{activeJob.requirements}</p></div>{activeJob.application_instructions && <div className="rounded-xl bg-blue-50 p-4"><h3 className="font-bold text-[#082C8B]">Application instructions</h3><p className="mt-1 whitespace-pre-line text-sm leading-6 text-blue-900">{activeJob.application_instructions}</p></div>}</div>
            </article>
            <form onSubmit={submitApplication} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h3 className="text-xl font-extrabold text-[#082C8B]">Apply for this opportunity</h3><p className="mt-1 text-sm text-slate-500">Submit your interest to the academy's recruitment contact.</p>
              <label className="mt-5 block text-sm font-bold text-slate-700">Cover note <span className="text-red-500">*</span><textarea required minLength={40} maxLength={4000} rows={7} value={coverNote} onChange={(event) => setCoverNote(event.target.value)} placeholder="Introduce yourself, explain your relevant skills and why this role interests you..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#12B6AE]"/><span className="mt-1 block text-right text-[11px] text-slate-400">{coverNote.length}/4000 characters</span></label>
              <label className="mt-4 block text-sm font-bold text-slate-700">Resume link (HTTPS)<input type="url" value={resumeUrl} onChange={(event) => setResumeUrl(event.target.value)} placeholder="https://..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#12B6AE]"/></label>
              <label className="mt-4 block text-sm font-bold text-slate-700">Portfolio or LinkedIn link (optional)<input type="url" value={portfolioUrl} onChange={(event) => setPortfolioUrl(event.target.value)} placeholder="https://..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#12B6AE]"/></label>
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Only share professional information you are comfortable providing to the academy's authorised recruitment team. Do not include patient information.</p>
              <button type="submit" disabled={submitting} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3.5 text-sm font-extrabold text-white hover:bg-teal-700 disabled:opacity-50">{submitting ? <Loader2 size={17} className="animate-spin"/> : <Send size={17}/>} Submit application</button>
            </form>
          </section>
        )}

        {tab === "applications" && (
          <section className="space-y-3">{applications.length ? applications.map((application) => {
            const job = jobs.find((item) => item.id === application.job_id);
            return <article key={application.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div><h3 className="font-extrabold text-[#082C8B]">{application.job?.title || "Career opportunity"}</h3><p className="mt-1 text-sm text-slate-500">{application.job?.company_name || "Company"} · Submitted {prettyDate(application.created_at)}</p>{application.admin_notes && <p className="mt-2 max-w-2xl rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">Academy feedback: {application.admin_notes}</p>}</div><span className={`rounded-full px-3 py-2 text-xs font-extrabold ${statusClass(application.status)}`}>{statusLabels[application.status] || application.status}</span></article>;
          }) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><BriefcaseBusiness size={36} className="mx-auto text-slate-300"/><h3 className="mt-3 font-bold text-slate-700">No applications yet</h3><p className="mt-2 text-sm text-slate-500">When you apply for an opportunity, you can track its progress here.</p><button type="button" onClick={() => setTab("opportunities")} className="mt-5 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white">Explore opportunities</button></div>}</section>
        )}

        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">MedCraft Telehealth Academy · Bridging Skills to Virtual Healthcare</footer>
      </div>
    </main>
  );
}
