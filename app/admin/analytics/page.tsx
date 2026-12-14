"use client";

import { useCallback, useEffect, useMemo, useState, type ElementType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileBarChart2,
  GraduationCap,
  Loader2,
  RefreshCw,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";

type Metrics = {
  totalStudents: number;
  paidProfiles: number;
  unpaidProfiles: number;
  totalCourses: number;
  totalCohorts: number;
  totalCertificates: number;
  issuedCertificates: number;
  totalAssessments: number;
  activeEnrollments: number;
  pendingEnrollments: number;
  liveClasses: number;
  scheduledClasses: number;
  completedClasses: number;
  cancelledClasses: number;
  unreadNotifications: number;
  totalAssessmentResults: number;
  passRate: number;
};

type AnalyticsData = {
  success: boolean;
  error?: string;
  generatedAt?: string;
  metrics: Metrics;
  enrollmentTrend: { month: string; total: number }[];
  studentDistribution: { cohort: string; total: number }[];
  assessmentOutcomes: { passed: number; failed: number; other: number };
  courseStatusCounts: { published: number; draft: number; other: number };
  recentClasses: { id: string; title: string; status: string; scheduled_at: string | null; cohort: string }[];
};

const EMPTY_METRICS: Metrics = {
  totalStudents: 0,
  paidProfiles: 0,
  unpaidProfiles: 0,
  totalCourses: 0,
  totalCohorts: 0,
  totalCertificates: 0,
  issuedCertificates: 0,
  totalAssessments: 0,
  activeEnrollments: 0,
  pendingEnrollments: 0,
  liveClasses: 0,
  scheduledClasses: 0,
  completedClasses: 0,
  cancelledClasses: 0,
  unreadNotifications: 0,
  totalAssessmentResults: 0,
  passRate: 0,
};

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-NG").format(value || 0);
}

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
  href,
}: {
  title: string;
  value: string | number;
  detail: string;
  icon: ElementType;
  tone: string;
  href?: string;
}) {
  const content = (
    <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#082C8B]">
            {typeof value === "number" ? formatNumber(value) : value}
          </p>
        </div>
        <div className={`rounded-xl p-3 ${tone}`}>
          <Icon size={22} />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">{detail}</p>
        {href && <ArrowUpRight size={16} className="shrink-0 text-slate-300" />}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{content}</Link> : content;
}

function BarRow({ label, value, maximum }: { label: string; value: number; maximum: number }) {
  const width = maximum > 0 ? Math.max(value > 0 ? 2 : 0, (value / maximum) * 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate font-medium text-slate-600">{label}</span>
        <span className="shrink-0 font-bold tabular-nums text-[#082C8B]">{formatNumber(value)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#12B6AE] transition-all" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function statusStyle(status: string) {
  switch (status) {
    case "live": return "bg-red-100 text-red-700";
    case "completed": return "bg-slate-100 text-slate-600";
    case "cancelled": return "bg-rose-100 text-rose-700";
    default: return "bg-emerald-100 text-emerald-700";
  }
}

export default function AdminAnalyticsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        router.replace("/admin/login");
        return;
      }
      const response = await fetch("/api/admin/analytics", {
        method: "GET",
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }
      const result = (await response.json()) as AnalyticsData;
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load academy analytics.");
      }
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load academy analytics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void loadAnalytics(true);
  }, [loadAnalytics]);

  async function refresh() {
    setRefreshing(true);
    await loadAnalytics(false);
  }

  const metrics = data?.metrics || EMPTY_METRICS;
  const maximumTrend = Math.max(1, ...(data?.enrollmentTrend.map((item) => item.total) || [0]));
  const maximumCohort = Math.max(1, ...(data?.studentDistribution.map((item) => item.total) || [0]));
  const outcomeTotal = (data?.assessmentOutcomes.passed || 0) + (data?.assessmentOutcomes.failed || 0) + (data?.assessmentOutcomes.other || 0);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center">
          <Loader2 size={42} className="mx-auto animate-spin text-[#082C8B]" />
          <p className="mt-4 text-sm font-semibold text-[#082C8B]">Preparing academy analytics...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] transition hover:text-[#12B6AE]">
          <ArrowLeft size={17} /> Admin Dashboard
        </Link>

        <header className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">MedCraft Telehealth Academy</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#082C8B] sm:text-4xl">Academy Analytics</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Monitor student enrolments, programmes, assessments, certificates and live classes from one place.</p>
          </div>
          <button type="button" onClick={() => void refresh()} disabled={refreshing} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-[#082C8B] shadow-sm transition hover:bg-blue-50 disabled:opacity-50">
            <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} /> Refresh analytics
          </button>
        </header>

        {error && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" /> <span>{error}</span>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title="Total students" value={metrics.totalStudents} detail={`${formatNumber(metrics.paidProfiles)} profiles marked paid`} icon={Users} tone="bg-blue-50 text-[#082C8B]" href="/admin/students" />
          <MetricCard title="Active enrolments" value={metrics.activeEnrollments} detail={`${formatNumber(metrics.pendingEnrollments)} pending or inactive`} icon={GraduationCap} tone="bg-teal-50 text-teal-700" href="/admin/enrollments" />
          <MetricCard title="Training programmes" value={metrics.totalCourses} detail={`${formatNumber(metrics.totalCohorts)} cohorts created`} icon={BookOpen} tone="bg-violet-50 text-violet-700" href="/admin/courses" />
          <MetricCard title="Issued certificates" value={metrics.issuedCertificates} detail={`${formatNumber(metrics.totalCertificates)} certificate records`} icon={Award} tone="bg-amber-50 text-amber-700" href="/admin/certificates" />
          <MetricCard title="Assessments" value={metrics.totalAssessments} detail={`${formatNumber(metrics.totalAssessmentResults)} results recorded`} icon={ClipboardList} tone="bg-indigo-50 text-indigo-700" href="/admin/assessments" />
          <MetricCard title="Assessment pass rate" value={`${metrics.passRate}%`} detail="Based on recorded pass/fail results" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" href="/admin/exam-results" />
          <MetricCard title="Classes completed" value={metrics.completedClasses} detail={`${formatNumber(metrics.scheduledClasses)} scheduled classes`} icon={Video} tone="bg-cyan-50 text-cyan-700" href="/admin/live-classes" />
          <MetricCard title="Unread student notices" value={metrics.unreadNotifications} detail="Unread notifications across student accounts" icon={Bell} tone="bg-rose-50 text-rose-700" href="/admin/communications" />
        </section>

        <section className="mb-8 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex items-start justify-between gap-3">
              <div><h2 className="text-lg font-extrabold text-[#082C8B]">Enrolment trend</h2><p className="mt-1 text-xs text-slate-500">New enrolment records over the last six months</p></div>
              <div className="rounded-xl bg-teal-50 p-2.5 text-[#12B6AE]"><TrendingUp size={20} /></div>
            </div>
            {data?.enrollmentTrend.some((item) => item.total > 0) ? (
              <div className="grid h-56 grid-cols-6 items-end gap-3">
                {data.enrollmentTrend.map((item) => {
                  const height = Math.max(item.total > 0 ? 5 : 0, (item.total / maximumTrend) * 100);
                  return (
                    <div key={item.month} className="flex h-full flex-col items-center justify-end gap-2">
                      <span className="text-xs font-bold tabular-nums text-slate-600">{item.total}</span>
                      <div className="flex h-40 w-full items-end overflow-hidden rounded-t-lg bg-slate-50">
                        <div className="w-full rounded-t-lg bg-[#12B6AE] transition-all" style={{ height: `${height}%` }} title={`${item.total} enrolments in ${item.month}`} />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">{item.month}</span>
                    </div>
                  );
                })}
              </div>
            ) : <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">No enrolment activity recorded for this period.</div>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex items-start justify-between gap-3">
              <div><h2 className="text-lg font-extrabold text-[#082C8B]">Students by cohort</h2><p className="mt-1 text-xs text-slate-500">Based on student profile cohort assignments</p></div>
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#082C8B]"><Users size={20} /></div>
            </div>
            {data?.studentDistribution.length ? (
              <div className="space-y-5">
                {data.studentDistribution.map((item) => <BarRow key={item.cohort} label={item.cohort} value={item.total} maximum={maximumCohort} />)}
              </div>
            ) : <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">No cohort assignments found.</div>}
            <Link href="/admin/cohorts" className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]">Manage cohorts <ArrowUpRight size={14} /></Link>
          </div>
        </section>

        <section className="mb-8 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><h2 className="text-lg font-extrabold text-[#082C8B]">Assessment outcomes</h2><p className="mt-1 text-xs text-slate-500">Recorded result classifications</p></div>
              <ClipboardList className="text-indigo-600" size={21} />
            </div>
            <div className="mb-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs font-semibold text-emerald-700">Passed</p><p className="mt-1 text-2xl font-extrabold text-emerald-800">{formatNumber(data?.assessmentOutcomes.passed || 0)}</p></div>
              <div className="rounded-xl bg-rose-50 p-3"><p className="text-xs font-semibold text-rose-700">Failed</p><p className="mt-1 text-2xl font-extrabold text-rose-800">{formatNumber(data?.assessmentOutcomes.failed || 0)}</p></div>
              <div className="rounded-xl bg-slate-100 p-3"><p className="text-xs font-semibold text-slate-600">Other</p><p className="mt-1 text-2xl font-extrabold text-slate-700">{formatNumber(data?.assessmentOutcomes.other || 0)}</p></div>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              <div className="bg-emerald-500" style={{ width: `${outcomeTotal ? ((data?.assessmentOutcomes.passed || 0) / outcomeTotal) * 100 : 0}%` }} />
              <div className="bg-rose-500" style={{ width: `${outcomeTotal ? ((data?.assessmentOutcomes.failed || 0) / outcomeTotal) * 100 : 0}%` }} />
              <div className="bg-slate-300" style={{ width: `${outcomeTotal ? ((data?.assessmentOutcomes.other || 0) / outcomeTotal) * 100 : 0}%` }} />
            </div>
            <p className="mt-3 text-xs text-slate-500">{formatNumber(outcomeTotal)} results in the available analytics sample.</p>
            <Link href="/admin/exam-results" className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]">View examination results <ArrowUpRight size={14} /></Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><h2 className="text-lg font-extrabold text-[#082C8B]">Live class overview</h2><p className="mt-1 text-xs text-slate-500">Current status of Zoom classes</p></div>
              <Video className="text-[#12B6AE]" size={22} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-red-100 bg-red-50 p-4"><p className="text-xs font-semibold text-red-700">Live now</p><p className="mt-1 text-3xl font-extrabold text-red-700">{formatNumber(metrics.liveClasses)}</p></div>
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4"><p className="text-xs font-semibold text-blue-700">Scheduled</p><p className="mt-1 text-3xl font-extrabold text-[#082C8B]">{formatNumber(metrics.scheduledClasses)}</p></div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-700">Completed</p><p className="mt-1 text-3xl font-extrabold text-emerald-800">{formatNumber(metrics.completedClasses)}</p></div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-600">Cancelled</p><p className="mt-1 text-3xl font-extrabold text-slate-700">{formatNumber(metrics.cancelledClasses)}</p></div>
            </div>
            <Link href="/admin/live-classes" className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]">Manage live classes <ArrowUpRight size={14} /></Link>
          </div>
        </section>

        <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div><h2 className="text-lg font-extrabold text-[#082C8B]">Recent live classes</h2><p className="mt-1 text-xs text-slate-500">Latest class records in MedCraft</p></div>
            <Link href="/admin/live-classes" className="text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]">View all classes â†’</Link>
          </div>
          {data?.recentClasses.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3 font-bold sm:px-6">Class</th><th className="px-5 py-3 font-bold">Cohort</th><th className="px-5 py-3 font-bold">Scheduled</th><th className="px-5 py-3 font-bold">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentClasses.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="max-w-[280px] px-5 py-4 font-semibold text-slate-800 sm:px-6">{item.title}</td>
                      <td className="px-5 py-4 text-slate-600">{item.cohort}</td>
                      <td className="px-5 py-4 text-slate-600">{formatDate(item.scheduled_at)}</td>
                      <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${statusStyle(item.status)}`}>{item.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="px-5 py-12 text-center text-sm text-slate-500">No live class records yet.</div>}
        </section>

        <section className="mb-8">
          <h2 className="mb-4 text-lg font-extrabold text-[#082C8B]">Quick management links</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: "Student Management", description: "Review student accounts and enrolments.", href: "/admin/students", icon: Users },
              { title: "Attendance Analytics", description: "Review class attendance records.", href: "/admin/attendance/analytics", icon: Activity },
              { title: "Certificate Centre", description: "Review and issue student certificates.", href: "/admin/certificates", icon: Award },
              { title: "Course Management", description: "Manage programmes and course content.", href: "/admin/courses", icon: BookOpen },
              { title: "Communications", description: "Manage academy messages and notices.", href: "/admin/communications", icon: Bell },
              { title: "Academic Records", description: "Review learning and assessment records.", href: "/admin/academic-records", icon: FileBarChart2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-[#12B6AE] hover:shadow-sm">
                  <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]"><Icon size={21} /></div>
                  <div className="min-w-0 flex-1"><p className="font-bold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.description}</p></div>
                  <ArrowUpRight size={16} className="shrink-0 text-slate-300 transition group-hover:text-[#12B6AE]" />
                </Link>
              );
            })}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left">
          <div><p className="text-sm font-bold text-[#082C8B]">MedCraft Telehealth Academy</p><p className="mt-1 text-xs text-slate-400">Bridging Skills to Virtual Healthcare</p></div>
          <p className="text-xs text-slate-400">{data?.generatedAt ? `Last refreshed ${formatDate(data.generatedAt)}` : "Academy analytics"}</p>
        </footer>
      </div>
    </main>
  );
}

