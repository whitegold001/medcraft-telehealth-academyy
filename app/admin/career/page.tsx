"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle, ArrowLeft, BriefcaseBusiness, Building2, CheckCircle2,
  ExternalLink, Loader2, Plus, RefreshCw, Save, Search,
} from "lucide-react";

type Job = {
  id: string; title: string; company_name: string; category: string; location: string;
  work_mode: string; employment_type: string; salary_range: string | null;
  description: string; responsibilities: string | null; requirements: string;
  application_instructions: string | null; application_deadline: string | null;
  status: string; created_at: string;
};
type Applicant = {
  id: string; job_id: string; student_id: string; cover_note: string;
  resume_url: string | null; portfolio_url: string | null; status: string;
  admin_notes: string | null; created_at: string;
  job: Job | null;
  student: { full_name: string | null; email: string | null; phone?: string | null; programme?: string | null };
};
type ApiResult = { success?: boolean; error?: string; jobs?: Job[]; applications?: Applicant[]; statusCounts?: Record<string, number> };

const blankForm = {
  title: "", companyName: "", category: "Medical Virtual Assistant", location: "Remote",
  workMode: "Remote", employmentType: "Full-time", salaryRange: "", description: "",
  responsibilities: "", requirements: "", applicationInstructions: "", applicationDeadline: "", status: "draft",
};
const applicationStatuses = ["submitted", "reviewing", "shortlisted", "interview", "offered", "hired", "rejected", "withdrawn"];
const jobStatuses = ["draft", "published", "closed", "archived"];
function niceStatus(value: string) { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function badgeClass(status: string) {
  if (["published", "shortlisted", "interview", "offered", "hired"].includes(status)) return "bg-emerald-50 text-emerald-700";
  if (["closed", "archived", "rejected", "withdrawn"].includes(status)) return "bg-slate-100 text-slate-600";
  if (["reviewing"].includes(status)) return "bg-amber-50 text-amber-700";
  return "bg-blue-50 text-[#082C8B]";
}
function formatDate(value: string | null) {
  if (!value) return "No deadline";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(date);
}

export default function AdminCareerPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [tab, setTab] = useState<"jobs" | "applications">("jobs");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Applicant | null>(null);
  const [reviewStatus, setReviewStatus] = useState("reviewing");
  const [reviewNotes, setReviewNotes] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const loadData = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) { router.replace("/admin/login"); return; }
      const response = await fetch("/api/admin/career", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
      if (response.status === 401 || response.status === 403) { router.replace("/admin/login"); return; }
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to load Career Centre.");
      setJobs(result.jobs || []);
      setApplications(result.applications || []);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load Career Centre."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [router, supabase]);

  useEffect(() => { void loadData(true); }, [loadData]);

  const filteredJobs = useMemo(() => jobs.filter((job) => `${job.title} ${job.company_name} ${job.category}`.toLowerCase().includes(search.toLowerCase())), [jobs, search]);
  const filteredApplications = useMemo(() => applications.filter((item) => `${item.student?.full_name || ""} ${item.student?.email || ""} ${item.job?.title || ""} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [applications, search]);
  const pendingCount = applications.filter((item) => ["submitted", "reviewing"].includes(item.status)).length;
  const publishedCount = jobs.filter((job) => job.status === "published").length;

  async function tokenOrRedirect() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) { router.replace("/admin/login"); throw new Error("Your session has expired."); }
    return session.access_token;
  }

  async function createJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess(""); setSaving(true);
    try {
      const token = await tokenOrRedirect();
      const response = await fetch("/api/admin/career", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to create vacancy.");
      setSuccess("Career opportunity created successfully."); setForm(blankForm); setShowForm(false); await loadData(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create vacancy."); }
    finally { setSaving(false); }
  }

  async function changeJobStatus(job: Job, status: string) {
    setUpdatingId(job.id); setError(""); setSuccess("");
    try {
      const token = await tokenOrRedirect();
      const response = await fetch("/api/admin/career", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: "job_status", jobId: job.id, status }) });
      const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error || "Unable to update vacancy.");
      setSuccess(`Vacancy status changed to ${niceStatus(status)}.`); await loadData(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update vacancy."); }
    finally { setUpdatingId(""); }
  }

  function openReview(application: Applicant) { setSelected(application); setReviewStatus(application.status); setReviewNotes(application.admin_notes || ""); setError(""); setSuccess(""); }

  async function saveReview() {
    if (!selected) return;
    setUpdatingId(selected.id); setError(""); setSuccess("");
    try {
      const token = await tokenOrRedirect();
      const response = await fetch("/api/admin/career", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: "application_status", applicationId: selected.id, status: reviewStatus, adminNotes: reviewNotes }) });
      const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error || "Unable to update application.");
      setSelected(null); setSuccess("Applicant pipeline updated."); await loadData(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update applicant."); }
    finally { setUpdatingId(""); }
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]"><div className="text-center"><Loader2 size={40} className="mx-auto animate-spin text-[#082C8B]"/><p className="mt-4 text-sm font-semibold text-[#082C8B]">Loading Career Launch management...</p></div></main>;

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17}/> Admin Dashboard</Link>
        <header className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">MedCraft Telehealth Academy</p><h1 className="mt-2 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">Career Launch Management</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Publish opportunities for trained students and manage applications through your recruitment pipeline.</p></div><button type="button" onClick={() => { setRefreshing(true); void loadData(false); }} disabled={refreshing} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#082C8B]"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh data</button></header>
        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17}/>{success}</div>}

        <section className="mb-7 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total opportunities</p><p className="mt-2 text-3xl font-extrabold text-[#082C8B]">{jobs.length}</p></div><div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Published vacancies</p><p className="mt-2 text-3xl font-extrabold text-emerald-700">{publishedCount}</p></div><div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">New / reviewing applications</p><p className="mt-2 text-3xl font-extrabold text-amber-700">{pendingCount}</p></div></section>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"><button type="button" onClick={() => { setTab("jobs"); setSelected(null); }} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab === "jobs" ? "bg-[#082C8B] text-white" : "text-slate-600"}`}>Vacancies ({jobs.length})</button><button type="button" onClick={() => { setTab("applications"); setSelected(null); }} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab === "applications" ? "bg-[#082C8B] text-white" : "text-slate-600"}`}>Applications ({applications.length})</button></div>{tab === "jobs" && <button type="button" onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"><Plus size={17}/>{showForm ? "Close form" : "Create opportunity"}</button>}</div>

        {showForm && tab === "jobs" && <form onSubmit={createJob} className="mb-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><h2 className="text-xl font-extrabold text-[#082C8B]">Publish a career opportunity</h2><p className="mt-1 text-sm text-slate-500">Only publish genuine opportunities approved for sharing with students.</p><div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold">Job title *<input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]" placeholder="Medical Virtual Assistant"/></label>
          <label className="text-sm font-bold">Company / employer *<input required maxLength={160} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]" placeholder="Employer name"/></label>
          <label className="text-sm font-bold">Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]"/></label>
          <label className="text-sm font-bold">Location<input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]"/></label>
          <label className="text-sm font-bold">Work mode<select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal"><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label>
          <label className="text-sm font-bold">Employment type<select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal"><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option><option>Freelance</option></select></label>
          <label className="text-sm font-bold">Salary / compensation (optional)<input value={form.salaryRange} onChange={(e) => setForm({ ...form, salaryRange: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]" placeholder="e.g. To be discussed"/></label>
          <label className="text-sm font-bold">Application deadline<input type="date" value={form.applicationDeadline} onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label>
          <label className="text-sm font-bold md:col-span-2">Role description *<textarea required rows={4} maxLength={6000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]"/></label>
          <label className="text-sm font-bold md:col-span-2">Key responsibilities<textarea rows={3} maxLength={6000} value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]"/></label>
          <label className="text-sm font-bold md:col-span-2">Requirements / qualifications *<textarea required rows={4} maxLength={6000} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]"/></label>
          <label className="text-sm font-bold md:col-span-2">Application instructions<textarea rows={2} maxLength={3000} value={form.applicationInstructions} onChange={(e) => setForm({ ...form, applicationInstructions: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-[#12B6AE]" placeholder="Tell students what to include in their application."/></label>
          <label className="text-sm font-bold">Initial status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 font-normal"><option value="draft">Draft</option><option value="published">Publish immediately</option></select></label>
        </div><div className="mt-5 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => { setShowForm(false); setForm(blankForm); }} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-3 text-sm font-extrabold text-white disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin"/> : <Save size={17}/>} Save opportunity</button></div></form>}

        {tab === "jobs" && <><div className="mb-4 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search vacancies..." className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#12B6AE]"/></div><div className="space-y-3">{filteredJobs.length ? filteredJobs.map((job) => <article key={job.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold text-[#082C8B]">{job.title}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${badgeClass(job.status)}`}>{niceStatus(job.status)}</span></div><p className="mt-1 text-sm text-slate-500">{job.company_name} · {job.location} · {job.employment_type}</p><p className="mt-2 text-xs text-slate-400">{job.application_deadline ? `Deadline: ${formatDate(job.application_deadline)}` : "No application deadline"} · {applications.filter((item) => item.job_id === job.id).length} application(s)</p></div><div className="flex flex-wrap items-center gap-2"><select aria-label={`Change status for ${job.title}`} value={job.status} disabled={updatingId === job.id} onChange={(e) => void changeJobStatus(job, e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold">{jobStatuses.map((status) => <option key={status} value={status}>{niceStatus(status)}</option>)}</select></div></article>) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No opportunities match your search.</div>}</div></>}

        {tab === "applications" && !selected && <><div className="mb-4 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search applicants, email, vacancy or status..." className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#12B6AE]"/></div><div className="grid gap-3 lg:grid-cols-2">{filteredApplications.length ? filteredApplications.map((application) => <button key={application.id} type="button" onClick={() => setSelected(application)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#12B6AE] hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><h3 className="font-extrabold text-[#082C8B]">{application.student?.full_name || "Student applicant"}</h3><p className="mt-1 text-xs text-slate-500">{application.student?.email || "No email"}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${badgeClass(application.status)}`}>{niceStatus(application.status)}</span></div><p className="mt-3 text-sm font-semibold text-slate-700">{application.job?.title || "Opportunity"} · {application.job?.company_name || "Employer"}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{application.cover_note}</p><p className="mt-3 text-[11px] text-slate-400">Applied {new Date(application.created_at).toLocaleDateString("en-NG")}</p></button>) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 lg:col-span-2">No applications have been received yet.</div>}</div></>}

        {tab === "applications" && selected && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><button type="button" onClick={() => setSelected(null)} className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#082C8B]"><ArrowLeft size={14}/> Back to applications</button><div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row"><div><h2 className="text-2xl font-extrabold text-[#082C8B]">{selected.student?.full_name || "Student applicant"}</h2><p className="mt-1 text-sm text-slate-500">{selected.student?.email} · {selected.student?.phone || "No phone"}</p><p className="mt-1 text-xs text-slate-400">{selected.student?.programme || "Programme not listed"}</p><p className="mt-2 text-sm font-semibold text-slate-700">Applied for: {selected.job?.title || "Career opportunity"}</p></div><span className={`h-fit rounded-full px-3 py-2 text-xs font-extrabold ${badgeClass(selected.status)}`}>{niceStatus(selected.status)}</span></div><div className="mt-5 grid gap-4 md:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Resume</p>{selected.resume_url ? <a href={selected.resume_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 break-all text-sm font-bold text-[#082C8B]">Open resume <ExternalLink size={14}/></a> : <p className="mt-2 text-sm text-slate-500">Not provided</p>}</div><div className="rounded-xl bg-slate-50 p-4"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Portfolio / LinkedIn</p>{selected.portfolio_url ? <a href={selected.portfolio_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 break-all text-sm font-bold text-[#082C8B]">Open portfolio <ExternalLink size={14}/></a> : <p className="mt-2 text-sm text-slate-500">Not provided</p>}</div></div><div className="mt-5"><h3 className="font-extrabold text-[#082C8B]">Cover note</h3><p className="mt-2 whitespace-pre-line rounded-xl border border-slate-100 p-4 text-sm leading-7 text-slate-700">{selected.cover_note}</p></div><div className="mt-6 grid gap-4 md:grid-cols-2"><label className="text-sm font-bold">Application stage<select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm">{applicationStatuses.map((status) => <option key={status} value={status}>{niceStatus(status)}</option>)}</select></label><label className="text-sm font-bold">Feedback visible to the student<textarea rows={3} maxLength={4000} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Add feedback or next steps..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"/></label></div><div className="mt-5 flex justify-end"><button type="button" onClick={() => void saveReview()} disabled={updatingId === selected.id} className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3 text-sm font-extrabold text-white disabled:opacity-50">{updatingId === selected.id ? <Loader2 size={17} className="animate-spin"/> : <Save size={17}/>} Save application update</button></div></section>}

        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">MedCraft Telehealth Academy · Career Launch Management</footer>
      </div>
    </main>
  );
}
