"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";

type ReviewAnswer = {
  id: string;
  attempt_id: string;
  question_id: string;
  answer_text: string;
  awarded_points: number | null;
  instructor_feedback: string | null;
  question: {
    question_text: string;
    question_type: string;
    max_points: number;
    rubric: string | null;
    explanation: string | null;
  } | null;
};

type ReviewAttempt = {
  id: string;
  student_id: string;
  scenario_id: string;
  status: string;
  score: number;
  max_score: number;
  pass_mark: number;
  is_late: boolean;
  started_at: string;
  submitted_at: string | null;
  student: { full_name: string | null; email: string | null; programme?: string | null };
  scenario: { title: string; category: string };
  answers: ReviewAnswer[];
};

type ApiResponse = {
  success?: boolean;
  error?: string;
  reviewQueue?: ReviewAttempt[];
  pendingCount?: number;
  gradedCount?: number;
  message?: string;
  score?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean;
};

type MarkInput = { awardedPoints: string; feedback: string };

function formatDate(value: string | null) {
  if (!value) return "Not submitted";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(date);
}

export default function AdminSkillsLabPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [queue, setQueue] = useState<ReviewAttempt[]>([]);
  const [selected, setSelected] = useState<ReviewAttempt | null>(null);
  const [marks, setMarks] = useState<Record<string, MarkInput>>({});
  const [overallFeedback, setOverallFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadQueue = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        router.replace("/admin/login");
        return;
      }
      const response = await fetch("/api/admin/skills-lab", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }
      const data = (await response.json()) as ApiResponse;
      if (!response.ok || !data.success) throw new Error(data.error || "Unable to load practical assessment reviews.");
      setQueue(data.reviewQueue || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load review queue.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => { void loadQueue(true); }, [loadQueue]);

  function selectAttempt(attempt: ReviewAttempt) {
    setSelected(attempt);
    setOverallFeedback("");
    const initial: Record<string, MarkInput> = {};
    for (const answer of attempt.answers) {
      if (answer.question?.question_type !== "multiple_choice") {
        initial[answer.id] = {
          awardedPoints: answer.awarded_points == null ? "" : String(answer.awarded_points),
          feedback: answer.instructor_feedback || "",
        };
      }
    }
    setMarks(initial);
    setError("");
    setSuccess("");
  }

  async function submitReview() {
    if (!selected) return;
    const written = selected.answers.filter((answer) => answer.question?.question_type !== "multiple_choice");
    const incomplete = written.find((answer) => {
      const value = marks[answer.id]?.awardedPoints;
      return value === undefined || value.trim() === "";
    });
    if (incomplete) {
      setError("Enter a mark for every written response before finalising the review.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        router.replace("/admin/login");
        return;
      }
      const response = await fetch("/api/admin/skills-lab", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          attemptId: selected.id,
          overallFeedback,
          marks: written.map((answer) => ({
            answerId: answer.id,
            awardedPoints: Number(marks[answer.id]?.awardedPoints),
            feedback: marks[answer.id]?.feedback || "",
          })),
        }),
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to save assessment review.");
      setSuccess(`Review saved. Final score: ${result.score}/${result.maxScore} (${result.percentage}%). ${result.passed ? "Passed." : "Not passed."}`);
      setSelected(null);
      await loadQueue(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save review.");
    } finally {
      setSaving(false);
    }
  }

  const pending = queue.filter((attempt) => attempt.status === "pending_review");
  const graded = queue.filter((attempt) => attempt.status === "graded");

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]"><div className="text-center"><Loader2 size={40} className="mx-auto animate-spin text-[#082C8B]"/><p className="mt-4 text-sm font-semibold text-[#082C8B]">Loading instructor review queue...</p></div></main>;
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17}/> Admin Dashboard</Link>
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#12B6AE]">Instructor workspace</p><h1 className="mt-2 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">Skills Lab Reviews</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Review written patient-intake and documentation tasks, provide feedback and finalise practical assessment scores.</p></div>
          <button type="button" onClick={() => { setRefreshing(true); void loadQueue(false); }} disabled={refreshing} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#082C8B] hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh queue</button>
        </header>

        {error && <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18}/>{error}</div>}
        {success && <div role="status" className="mb-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={18}/>{success}</div>}

        <div className="mb-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-100 bg-white p-5"><p className="text-sm text-slate-500">Awaiting review</p><p className="mt-2 text-3xl font-extrabold text-amber-700">{pending.length}</p></div>
          <div className="rounded-2xl border border-emerald-100 bg-white p-5"><p className="text-sm text-slate-500">Recently graded</p><p className="mt-2 text-3xl font-extrabold text-emerald-700">{graded.length}</p></div>
          <div className="rounded-2xl border border-blue-100 bg-white p-5"><p className="text-sm text-slate-500">Review records loaded</p><p className="mt-2 text-3xl font-extrabold text-[#082C8B]">{queue.length}</p></div>
        </div>

        {selected ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 p-5 sm:p-6">
              <div><button type="button" onClick={() => setSelected(null)} className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#082C8B]"><ArrowLeft size={14}/> Back to review queue</button><h2 className="text-xl font-extrabold text-[#082C8B]">{selected.scenario.title}</h2><p className="mt-1 text-sm text-slate-500">{selected.student.full_name || "Student"} · {selected.student.email || "No email"}</p><p className="mt-1 text-xs text-slate-400">Submitted {formatDate(selected.submitted_at)}{selected.is_late ? " · Submitted after time limit" : ""}</p></div>
              <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-800">PENDING REVIEW</span>
            </div>
            <div className="space-y-5 p-5 sm:p-6">
              {selected.answers.map((answer, index) => {
                const manual = answer.question?.question_type !== "multiple_choice";
                return (
                  <article key={answer.id} className="rounded-xl border border-slate-200 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#12B6AE]">Response {index + 1} · {answer.question?.question_type?.replaceAll("_", " ")}</p><span className="text-xs font-bold text-slate-400">{answer.question?.max_points ?? 0} maximum points</span></div>
                    <h3 className="mt-2 text-sm font-extrabold leading-6 text-slate-800">{answer.question?.question_text || "Question unavailable"}</h3>
                    <div className="mt-3 rounded-lg bg-slate-50 p-4"><p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Student response</p><p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{answer.answer_text || "No response provided."}</p></div>
                    {manual ? (
                      <div className="mt-4 grid gap-4 md:grid-cols-[140px_1fr]">
                        <div><label htmlFor={`score-${answer.id}`} className="mb-2 block text-xs font-bold text-slate-700">Awarded points</label><input id={`score-${answer.id}`} type="number" min={0} max={answer.question?.max_points ?? 0} step={1} value={marks[answer.id]?.awardedPoints ?? ""} onChange={(event) => setMarks((previous) => ({ ...previous, [answer.id]: { awardedPoints: event.target.value, feedback: previous[answer.id]?.feedback || "" } }))} className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"/></div>
                        <div><label htmlFor={`feedback-${answer.id}`} className="mb-2 block text-xs font-bold text-slate-700">Feedback for student</label><textarea id={`feedback-${answer.id}`} rows={3} maxLength={2000} value={marks[answer.id]?.feedback || ""} onChange={(event) => setMarks((previous) => ({ ...previous, [answer.id]: { awardedPoints: previous[answer.id]?.awardedPoints ?? "", feedback: event.target.value } }))} placeholder="Comment on accuracy, completeness and professional documentation..." className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"/></div>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs font-semibold text-slate-500">Automatically scored: {answer.awarded_points ?? 0}/{answer.question?.max_points ?? 0} points.</p>
                    )}
                    {manual && answer.question?.rubric && <details className="mt-3"><summary className="cursor-pointer text-xs font-bold text-[#082C8B]">View marking rubric</summary><p className="mt-2 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">{answer.question.rubric}</p></details>}
                  </article>
                );
              })}
              <div><label htmlFor="overall-feedback" className="mb-2 block text-sm font-bold text-slate-700">Overall instructor feedback (optional)</label><textarea id="overall-feedback" rows={3} maxLength={3000} value={overallFeedback} onChange={(event) => setOverallFeedback(event.target.value)} placeholder="Summarise strengths and areas for improvement..." className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"/></div>
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><button type="button" onClick={() => setSelected(null)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">Cancel</button><button type="button" onClick={() => void submitReview()} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3 text-sm font-extrabold text-white hover:bg-blue-900 disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin"/> : <Save size={17}/>} Finalise assessment review</button></div>
            </div>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><div className="rounded-xl bg-amber-50 p-3 text-amber-700"><Clock3 size={21}/></div><div><h2 className="text-lg font-extrabold text-[#082C8B]">Pending instructor review</h2><p className="text-xs text-slate-500">Written and documentation responses</p></div></div>
              {pending.length ? <div className="space-y-3">{pending.map((attempt) => <button key={attempt.id} type="button" onClick={() => selectAttempt(attempt)} className="w-full rounded-xl border border-slate-200 p-4 text-left transition hover:border-[#12B6AE] hover:bg-teal-50/40"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-extrabold text-[#082C8B]">{attempt.scenario.title}</span><span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">REVIEW</span></div><p className="mt-2 text-xs text-slate-600">{attempt.student.full_name || "Student"} · {attempt.student.email || "No email"}</p><p className="mt-1 text-[11px] text-slate-400">Submitted {formatDate(attempt.submitted_at)}</p></button>)}</div> : <div className="rounded-xl bg-slate-50 p-8 text-center"><CheckCircle2 size={30} className="mx-auto text-emerald-500"/><p className="mt-3 text-sm font-bold text-slate-700">No practical submissions awaiting review.</p><p className="mt-1 text-xs text-slate-500">New written responses will appear here.</p></div>}
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><div className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><ClipboardCheck size={21}/></div><div><h2 className="text-lg font-extrabold text-[#082C8B]">Recently graded</h2><p className="text-xs text-slate-500">Latest finalised practical assessments</p></div></div>
              {graded.length ? <div className="space-y-3">{graded.slice(0, 12).map((attempt) => <div key={attempt.id} className="rounded-xl border border-slate-100 p-4"><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold text-slate-800">{attempt.scenario.title}</p><p className="mt-1 text-xs text-slate-500">{attempt.student.full_name || "Student"}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${attempt.status === "graded" && attempt.score / Math.max(1, attempt.max_score) * 100 >= attempt.pass_mark ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{Math.round(attempt.score / Math.max(1, attempt.max_score) * 100)}%</span></div><p className="mt-2 text-[11px] text-slate-400">Graded {formatDate(attempt.submitted_at)}</p></div>)}</div> : <p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">No graded records loaded yet.</p>}
            </section>
          </div>
        )}

        <section className="mt-6 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-5 text-blue-900"><ShieldCheck size={17} className="mt-0.5 shrink-0"/><p>Use the marking rubric consistently. The scenarios are fictional administrative workflow exercises, not clinical assessments. Do not use this score alone to determine clinical competence or automatically issue a certificate.</p></section>
        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">MedCraft Telehealth Academy · Bridging Skills to Virtual Healthcare</footer>
      </div>
    </main>
  );
}
