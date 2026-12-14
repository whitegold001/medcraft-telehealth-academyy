"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Timer,
  Trophy,
} from "lucide-react";

type Scenario = {
  id: string;
  slug: string;
  title: string;
  category: string;
  level: string;
  description: string;
  time_limit_minutes: number;
  pass_mark: number;
  attemptCount: number;
  latestAttempt: {
    id: string;
    status: string;
    score: number;
    max_score: number;
    passed: boolean | null;
    submitted_at: string | null;
  } | null;
};

type SkillQuestion = {
  id: string;
  question_order: number;
  question_type: "multiple_choice" | "short_text" | "documentation";
  question_text: string;
  options: string[];
  max_points: number;
};

type SkillAttempt = {
  id: string;
  started_at: string;
  status: string;
  max_score: number;
};

type ApiResult = {
  success?: boolean;
  error?: string;
  message?: string;
  scenarios?: Scenario[];
  summary?: {
    attempts: number;
    gradedAttempts: number;
    passedAttempts: number;
    pendingReview: number;
    averageScore: number | null;
  };
  scenario?: {
    id: string;
    title: string;
    category: string;
    level: string;
    description: string;
    instructions: string;
    patient_case: Record<string, unknown>;
    time_limit_minutes: number;
    pass_mark: number;
  };
  questions?: SkillQuestion[];
  attempts?: any[];
  attempt?: SkillAttempt;
  status?: string;
  objectiveScore?: number;
  maxScore?: number;
  passed?: boolean | null;
  isLate?: boolean;
  manualReviewRequired?: boolean;
  resultReview?: { questionId: string; correctAnswer: string; explanation: string | null }[];
};

function formatDate(value: string | null | undefined) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function formatCountdown(seconds: number) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60).toString().padStart(2, "0");
  const remaining = (safe % 60).toString().padStart(2, "0");
  return `${minutes}:${remaining}`;
}

function getCaseValue(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "Not provided");
}

export default function StudentSkillsLabPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [summary, setSummary] = useState<ApiResult["summary"]>(undefined);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [activeScenario, setActiveScenario] = useState<ApiResult["scenario"]>(undefined);
  const [questions, setQuestions] = useState<SkillQuestion[]>([]);
  const [attempt, setAttempt] = useState<SkillAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<ApiResult | null>(null);

  const loadScenarios = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        router.replace("/student/login");
        return;
      }
      const response = await fetch("/api/student/skills-lab", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) {
        router.replace("/student/login");
        return;
      }
      const data = (await response.json()) as ApiResult;
      if (!response.ok || !data.success) throw new Error(data.error || "Unable to load skills scenarios.");
      setScenarios(data.scenarios || []);
      setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load skills scenarios.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => { void loadScenarios(true); }, [loadScenarios]);

  useEffect(() => {
    if (!attempt || result) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [attempt, result]);

  const remainingSeconds = useMemo(() => {
    if (!attempt || !activeScenario) return 0;
    const limit = Number(activeScenario.time_limit_minutes) * 60;
    const elapsed = Math.floor((now - new Date(attempt.started_at).getTime()) / 1000);
    return Math.max(0, limit - elapsed);
  }, [attempt, activeScenario, now]);

  async function accessToken() {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.access_token) throw new Error("Your session has expired. Please sign in again.");
    return session.access_token;
  }

  async function startScenario(scenario: Scenario) {
    setStarting(true);
    setError("");
    setResult(null);
    try {
      const token = await accessToken();
      const startResponse = await fetch("/api/student/skills-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "start", scenarioId: scenario.id }),
      });
      const started = (await startResponse.json()) as ApiResult;
      if (!startResponse.ok || !started.success || !started.attempt) throw new Error(started.error || "Unable to start scenario.");

      const detailResponse = await fetch(`/api/student/skills-lab?scenarioId=${encodeURIComponent(scenario.id)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const detail = (await detailResponse.json()) as ApiResult;
      if (!detailResponse.ok || !detail.success || !detail.scenario) throw new Error(detail.error || "Unable to load case details.");

      setActiveScenario(detail.scenario);
      setQuestions(detail.questions || []);
      setAttempt(started.attempt);
      setAnswers({});
      setNow(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start scenario.");
    } finally {
      setStarting(false);
    }
  }

  async function submitScenario() {
    if (!attempt) return;
    const unanswered = questions.filter((question) => !String(answers[question.id] || "").trim());
    if (unanswered.length > 0) {
      const confirmed = window.confirm(`You have ${unanswered.length} unanswered item(s). Submit anyway?`);
      if (!confirmed) return;
    }
    if (!window.confirm("Submit this skills assessment? You cannot change your answers afterwards.")) return;

    setSubmitting(true);
    setError("");
    try {
      const token = await accessToken();
      const response = await fetch("/api/student/skills-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "submit", attemptId: attempt.id, answers }),
      });
      const submitted = (await response.json()) as ApiResult;
      if (!response.ok || !submitted.success) throw new Error(submitted.error || "Unable to submit assessment.");
      setResult(submitted);
      setAttempt(null);
      await loadScenarios(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit assessment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function closeScenario() {
    if (attempt && !result && !window.confirm("Close this attempt? Your answers will not be submitted.")) return;
    if (attempt && !result) {
      try {
        const token = await accessToken();
        await fetch("/api/student/skills-lab", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: "abandon", attemptId: attempt.id }),
        });
      } catch (err) {
        console.error("Unable to mark skills attempt as abandoned:", err);
      }
    }
    setActiveScenario(undefined);
    setQuestions([]);
    setAttempt(null);
    setAnswers({});
    setResult(null);
    await loadScenarios(false);
  }

  async function refresh() {
    setRefreshing(true);
    await loadScenarios(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center"><Loader2 size={40} className="mx-auto animate-spin text-[#082C8B]" /><p className="mt-4 text-sm font-semibold text-[#082C8B]">Preparing your medical skills lab...</p></div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/student/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"><ArrowLeft size={17} /> Student Dashboard</Link>

        <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#082C8B] shadow-xl">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#12B6AE]/20 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-6 p-7 sm:p-9 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-extrabold tracking-wider text-teal-100"><Stethoscope size={15} /> MEDCRAFT PRACTICAL LEARNING</div>
              <h1 className="text-3xl font-extrabold text-white sm:text-4xl">Medical Skills Lab</h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100">Practise patient intake, EHR documentation and telehealth support through realistic fictional cases. Build confidence before working with real workflows.</p>
              <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-teal-100"><ShieldCheck size={16} /> Training simulations only â€” never enter real patient information.</p>
            </div>
            <div className="grid w-full max-w-sm grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">Attempts</p><p className="mt-1 text-3xl font-extrabold">{summary?.attempts ?? 0}</p></div>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">Passed</p><p className="mt-1 text-3xl font-extrabold">{summary?.passedAttempts ?? 0}</p></div>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">Average score</p><p className="mt-1 text-3xl font-extrabold">{summary?.averageScore == null ? "â€”" : `${summary.averageScore}%`}</p></div>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-white"><p className="text-xs text-blue-100">Awaiting review</p><p className="mt-1 text-3xl font-extrabold">{summary?.pendingReview ?? 0}</p></div>
            </div>
          </div>
        </section>

        {error && <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}</div>}

        {!activeScenario && (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-extrabold uppercase tracking-wider text-[#12B6AE]">Practical training scenarios</p><h2 className="mt-1 text-2xl font-extrabold text-[#082C8B]">Choose a skills challenge</h2><p className="mt-1 text-sm text-slate-500">Complete the timed questions and submit written work for instructor review.</p></div>
              <button type="button" onClick={() => void refresh()} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh</button>
            </div>

            {scenarios.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><BookOpen size={36} className="mx-auto text-slate-300" /><h3 className="mt-4 font-bold text-slate-700">No published skills scenarios</h3><p className="mt-2 text-sm text-slate-500">Your academy will publish practical exercises here.</p></div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
                {scenarios.map((scenario) => {
                  const latest = scenario.latestAttempt;
                  return (
                    <article key={scenario.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-800">{scenario.category}</span><span className="text-xs font-bold text-slate-400">{scenario.level}</span></div>
                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="text-lg font-extrabold leading-snug text-[#082C8B]">{scenario.title}</h3>
                        <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{scenario.description}</p>
                        <div className="mt-5 grid grid-cols-2 gap-3 text-xs text-slate-500"><span className="flex items-center gap-2"><Timer size={15} className="text-[#12B6AE]" /> {scenario.time_limit_minutes} minutes</span><span className="flex items-center gap-2"><Trophy size={15} className="text-amber-500" /> Pass mark {scenario.pass_mark}%</span></div>
                        {latest && <div className="mt-4 rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Latest attempt</p><div className="mt-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-600">{latest.status === "pending_review" ? "Awaiting instructor review" : latest.status === "graded" ? (latest.passed ? "Passed" : "Needs more practice") : "Attempt in progress"}</span>{latest.status === "graded" && <span className="text-sm font-extrabold text-[#082C8B]">{latest.max_score ? Math.round((latest.score / latest.max_score) * 100) : 0}%</span>}</div></div>}
                        <button type="button" onClick={() => void startScenario(scenario)} disabled={starting} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3.5 text-sm font-extrabold text-white transition hover:bg-blue-900 disabled:opacity-50"><Play size={17} /> {starting ? "Preparing scenario..." : "Start skills challenge"} <ArrowRight size={16} /></button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-start gap-3"><ShieldCheck size={21} className="mt-0.5 shrink-0 text-amber-700" /><div><h3 className="font-extrabold text-amber-900">Professional practice reminder</h3><p className="mt-1 text-sm leading-6 text-amber-900">These exercises teach administrative and communication workflows. They do not provide clinical training, diagnosis or treatment guidance. Always follow your employerâ€™s policies and refer clinical decisions to licensed professionals.</p></div></div></section>
          </>
        )}

        {activeScenario && !result && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-slate-50 p-5 sm:p-6">
              <div><button type="button" onClick={closeScenario} className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#082C8B]"><ArrowLeft size={14} /> Back to scenarios</button><p className="text-xs font-extrabold uppercase tracking-wider text-[#12B6AE]">{activeScenario.category} Â· {activeScenario.level}</p><h2 className="mt-1 text-2xl font-extrabold text-[#082C8B]">{activeScenario.title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{activeScenario.instructions}</p></div>
              <div className={`rounded-xl border px-4 py-3 ${remainingSeconds <= 60 ? "border-red-200 bg-red-50 text-red-700" : "border-blue-100 bg-blue-50 text-[#082C8B]"}`}><p className="text-[10px] font-extrabold uppercase tracking-wider">Time remaining</p><p className="mt-1 flex items-center gap-2 text-2xl font-extrabold tabular-nums"><Clock3 size={19} /> {formatCountdown(remainingSeconds)}</p></div>
            </div>

            <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[0.85fr_1.15fr]">
              <aside className="space-y-4">
                <div className="rounded-2xl border border-teal-100 bg-teal-50 p-5"><div className="flex items-center gap-2 text-sm font-extrabold text-teal-900"><FileText size={18} /> Fictional patient case</div><div className="mt-4 space-y-3">{Object.entries(activeScenario.patient_case || {}).map(([key, value]) => <div key={key} className="border-b border-teal-100 pb-3 last:border-0 last:pb-0"><p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">{key.replaceAll("_", " ")}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-teal-950">{getCaseValue(value)}</p></div>)}</div></div>
                <div className="rounded-2xl border border-slate-200 p-4"><p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Assessment guide</p><div className="mt-3 space-y-2 text-xs text-slate-600"><p className="flex items-center justify-between"><span>Questions</span><strong>{questions.length}</strong></p><p className="flex items-center justify-between"><span>Pass mark</span><strong>{activeScenario.pass_mark}%</strong></p><p className="flex items-center justify-between"><span>Time limit</span><strong>{activeScenario.time_limit_minutes} minutes</strong></p><p className="flex items-center justify-between"><span>Attempt status</span><strong className="text-emerald-700">In progress</strong></p></div></div>
              </aside>

              <div className="space-y-5">
                {questions.map((question, index) => (
                  <div key={question.id} className="rounded-2xl border border-slate-200 p-5">
                    <div className="mb-3 flex items-center justify-between gap-3"><span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#082C8B]">Question {index + 1} of {questions.length}</span><span className="text-xs font-bold text-slate-400">{question.max_points} points</span></div>
                    <h3 className="text-sm font-extrabold leading-6 text-slate-800">{question.question_text}</h3>
                    {question.question_type === "multiple_choice" ? (
                      <div className="mt-4 space-y-2">{(question.options || []).map((option) => <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${answers[question.id] === option ? "border-[#12B6AE] bg-teal-50 text-teal-950" : "border-slate-200 hover:border-teal-200 hover:bg-slate-50"}`}><input type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: option }))} className="mt-0.5 h-4 w-4 accent-[#12B6AE]" /><span>{option}</span></label>)}</div>
                    ) : (
                      <div className="mt-4"><p className="mb-2 text-xs font-semibold text-slate-500">{question.question_type === "documentation" ? "Documentation task â€” reviewed by your instructor" : "Written response â€” reviewed by your instructor"}</p><textarea rows={5} maxLength={5000} value={answers[question.id] || ""} onChange={(event) => setAnswers((previous) => ({ ...previous, [question.id]: event.target.value }))} placeholder="Write your response using only the facts provided in the case..." className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-800 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100" /></div>
                    )}
                  </div>
                ))}
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><button type="button" onClick={closeScenario} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Save nothing & exit</button><button type="button" onClick={() => void submitScenario()} disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-3.5 text-sm font-extrabold text-white hover:bg-teal-700 disabled:opacity-50">{submitting ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} Submit skills assessment</button></div>
              </div>
            </div>
          </section>
        )}

        {result && (
          <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
            <div className="text-center">{result.manualReviewRequired ? <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Clock3 size={32} /></div> : result.passed ? <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Trophy size={32} /></div> : <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#082C8B]"><BookOpen size={32} /></div>}
              <h2 className="mt-5 text-2xl font-extrabold text-[#082C8B]">{result.manualReviewRequired ? "Submitted for instructor review" : result.passed ? "Skills challenge passed!" : "Your result is ready"}</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">{result.message}</p>
              {!result.manualReviewRequired && <p className="mt-5 text-4xl font-extrabold text-[#082C8B]">{result.objectiveScore ?? 0} / {result.maxScore ?? 0}</p>}
              {result.isLate && <p className="mt-3 text-xs font-semibold text-amber-700">Your submission was recorded after the time limit.</p>}
            </div>
            {result.resultReview && result.resultReview.length > 0 && <div className="mt-7 space-y-3">{result.resultReview.map((item, index) => <div key={item.questionId} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">Knowledge check {index + 1}</p><p className="mt-1 text-sm font-bold text-slate-800">Correct answer: {item.correctAnswer}</p>{item.explanation && <p className="mt-1 text-xs leading-5 text-slate-600">{item.explanation}</p>}</div>)}</div>}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center"><button type="button" onClick={closeScenario} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Back to Skills Lab</button><Link href="/student/learning" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"><BookOpen size={17} /> Continue learning</Link></div>
          </section>
        )}

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left"><div><p className="text-sm font-bold text-[#082C8B]">MedCraft Telehealth Academy</p><p className="mt-1 text-xs text-slate-400">Bridging Skills to Virtual Healthcare</p></div><p className="text-xs text-slate-400">Fictional training scenarios Â· Africa/Lagos time</p></footer>
      </div>
    </main>
  );
}

