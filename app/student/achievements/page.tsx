"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  GraduationCap,
  Loader2,
  Medal,
  RefreshCw,
  ShieldCheck,
  Star,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

type Achievement = {
  key: string;
  title: string;
  description: string;
  category: "learning" | "streak";
  threshold: number;
  unlocked: boolean;
  unlockedAt: string | null;
};

type LeaderboardEntry = {
  rank: number;
  studentName: string;
  xp: number;
  isCurrentStudent: boolean;
};

type AchievementsResponse = {
  success?: boolean;
  error?: string;
  student?: { fullName: string; cohortName: string | null };
  summary?: {
    xp: number;
    completedLessons: number;
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string | null;
    currentStudentRank: number | null;
    cohortLeaderboardSize: number;
    level: {
      name: string;
      minimumXp: number;
      nextLevelXp: number | null;
      progress: number;
      xpToNextLevel: number;
    };
  };
  achievements?: Achievement[];
  leaderboard?: LeaderboardEntry[];
  pointsPerCompletedLesson?: number;
};

function formatDate(value: string | null) {
  if (!value) return "No learning activity yet";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function ordinal(value: number | null) {
  if (!value) return "—";
  const suffix = value % 100 >= 11 && value % 100 <= 13
    ? "th"
    : value % 10 === 1
      ? "st"
      : value % 10 === 2
        ? "nd"
        : value % 10 === 3
          ? "rd"
          : "th";
  return `${value}${suffix}`;
}

function badgeIcon(key: string) {
  if (key.includes("streak")) return Flame;
  if (key.includes("fifty")) return Crown;
  if (key.includes("twenty_five")) return Trophy;
  if (key.includes("ten")) return Medal;
  if (key.includes("five")) return Star;
  if (key.includes("first")) return Target;
  return Award;
}

export default function StudentAchievementsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [data, setData] = useState<AchievementsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAchievements = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        router.replace("/student/login");
        return;
      }

      const response = await fetch("/api/student/achievements", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/student/login");
        return;
      }

      const result = (await response.json()) as AchievementsResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load your learning achievements.");
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your achievements.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void loadAchievements(true);
  }, [loadAchievements]);

  async function refresh() {
    setRefreshing(true);
    await loadAchievements(false);
  }

  const achievements = data?.achievements || [];
  const unlockedCount = achievements.filter((item) => item.unlocked).length;
  const lockedCount = achievements.length - unlockedCount;
  const summary = data?.summary;
  const leaderboard = data?.leaderboard || [];

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center">
          <Loader2 size={42} className="mx-auto animate-spin text-[#082C8B]" />
          <p className="mt-4 text-sm font-semibold text-[#082C8B]">Building your learning achievements...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] transition hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} /> Student Dashboard
        </Link>

        {/* HERO */}
        <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#082C8B] shadow-xl">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#12B6AE]/20 blur-3xl" />
          <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-7 p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-extrabold tracking-wider text-teal-100">
                <Trophy size={15} /> MEDCRAFT LEARNING REWARDS
              </div>
              <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                Your learning journey, celebrated.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
                Every completed lesson moves you forward. Earn XP, build a learning streak,
                unlock badges and see how you rank with your cohort.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/student/learning"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-teal-600"
                >
                  <BookOpen size={17} /> Continue learning
                </Link>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh progress
                </button>
              </div>
            </div>

            <div className="w-full max-w-xs rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-100">Your current level</span>
                <Zap size={20} className="text-yellow-300" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-white">
                {summary?.level.name || "Starter"}
              </p>
              <p className="mt-1 text-sm text-blue-100">
                {summary?.xp ?? 0} XP earned
              </p>
              <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-blue-950/70">
                <div
                  className="h-full rounded-full bg-[#12B6AE] transition-all duration-700"
                  style={{ width: `${summary?.level.progress ?? 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-blue-100">
                {summary?.level.nextLevelXp
                  ? `${summary.level.xpToNextLevel} XP to your next level`
                  : "Top level reached. Keep learning!"}
              </p>
            </div>
          </div>
        </section>

        {error && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* SUMMARY CARDS */}
        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">Total XP</p>
              <div className="rounded-xl bg-amber-50 p-3 text-amber-600"><Zap size={22} /></div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">{summary?.xp ?? 0}</p>
            <p className="mt-1 text-xs text-slate-400">{data?.pointsPerCompletedLesson ?? 20} XP per completed lesson</p>
          </div>

          <div className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">Current streak</p>
              <div className="rounded-xl bg-orange-50 p-3 text-orange-600"><Flame size={22} /></div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">{summary?.currentStreak ?? 0} days</p>
            <p className="mt-1 text-xs text-slate-400">Longest: {summary?.longestStreak ?? 0} days</p>
          </div>

          <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">Lessons completed</p>
              <div className="rounded-xl bg-teal-50 p-3 text-[#12B6AE]"><BookOpen size={22} /></div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">{summary?.completedLessons ?? 0}</p>
            <p className="mt-1 text-xs text-slate-400">Recorded in your learning progress</p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">Cohort position</p>
              <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]"><Medal size={22} /></div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">{ordinal(summary?.currentStudentRank ?? null)}</p>
            <p className="mt-1 truncate text-xs text-slate-400">{data?.student?.cohortName || "No cohort leaderboard"}</p>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
          {/* BADGES */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#12B6AE]">Your milestones</p>
                <h2 className="mt-1 text-xl font-extrabold text-[#082C8B]">Achievement collection</h2>
                <p className="mt-1 text-sm text-slate-500">Unlock badges by completing lessons and keeping your learning streak alive.</p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#082C8B]">
                {unlockedCount} / {achievements.length} unlocked
              </span>
            </div>

            {achievements.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">Achievements will appear here as you learn.</div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {achievements.map((item) => {
                  const Icon = badgeIcon(item.key);
                  return (
                    <div
                      key={item.key}
                      className={`relative flex min-h-32 items-start gap-3 rounded-2xl border p-4 transition ${
                        item.unlocked
                          ? "border-amber-200 bg-gradient-to-br from-amber-50 to-white"
                          : "border-slate-200 bg-slate-50/70"
                      }`}
                    >
                      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.unlocked ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-400"}`}>
                        {item.unlocked ? <Icon size={25} /> : <ShieldCheck size={23} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className={`text-sm font-extrabold ${item.unlocked ? "text-[#082C8B]" : "text-slate-500"}`}>{item.title}</h3>
                          {item.unlocked && <CheckCircle2 size={14} className="text-emerald-600" />}
                        </div>
                        <p className="mt-1 text-xs leading-5 text-slate-500">{item.description}</p>
                        <p className={`mt-2 text-[10px] font-extrabold uppercase tracking-wider ${item.unlocked ? "text-amber-700" : "text-slate-400"}`}>
                          {item.unlocked ? `Unlocked ${item.unlockedAt ? formatDate(item.unlockedAt.slice(0, 10)) : ""}` : "Not unlocked yet"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-teal-50 p-3 text-xs leading-5 text-teal-900">
              <Star size={17} className="shrink-0 text-[#12B6AE]" />
              You have {lockedCount} more {lockedCount === 1 ? "badge" : "badges"} to unlock. Complete your published lessons to collect them.
            </div>
          </section>

          {/* LEADERBOARD */}
          <aside className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-[#082C8B] p-5 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-teal-200">Friendly competition</p>
                    <h2 className="mt-1 text-xl font-extrabold">Cohort leaderboard</h2>
                  </div>
                  <Trophy size={27} className="text-amber-300" />
                </div>
                <p className="mt-2 text-xs text-blue-100">{data?.student?.cohortName || "Your cohort"} · Top 10 learners</p>
              </div>

              {leaderboard.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {leaderboard.map((entry) => (
                    <div key={`${entry.rank}-${entry.studentName}`} className={`flex items-center gap-3 px-5 py-4 ${entry.isCurrentStudent ? "bg-teal-50" : "bg-white"}`}>
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${entry.rank === 1 ? "bg-amber-100 text-amber-800" : entry.rank === 2 ? "bg-slate-200 text-slate-700" : entry.rank === 3 ? "bg-orange-100 text-orange-800" : "bg-slate-100 text-slate-500"}`}>
                        {entry.rank <= 3 ? <Trophy size={16} /> : entry.rank}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-sm font-bold ${entry.isCurrentStudent ? "text-teal-900" : "text-slate-700"}`}>
                          {entry.studentName}{entry.isCurrentStudent ? " (You)" : ""}
                        </p>
                        <p className="text-[11px] text-slate-400">{entry.xp.toLocaleString("en-NG")} XP</p>
                      </div>
                      {entry.rank === 1 && <Crown size={18} className="text-amber-500" />}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-7 text-center">
                  <GraduationCap size={30} className="mx-auto text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-600">Your cohort leaderboard is getting ready.</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">It appears when your cohort has students with active, paid enrolments.</p>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Flame size={20} className="text-orange-500" />
                <h2 className="font-extrabold text-[#082C8B]">Keep your streak alive</h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Complete at least one lesson each day to build your streak. Your activity is recorded using West Africa Time.
              </p>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-orange-50 p-3">
                <div>
                  <p className="text-xs font-semibold text-orange-800">Last learning activity</p>
                  <p className="mt-1 text-sm font-extrabold text-orange-900">{formatDate(summary?.lastActivityDate || null)}</p>
                </div>
                <Flame size={27} className="text-orange-500" />
              </div>
              <Link href="/student/learning" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-900">
                <Target size={17} /> Go to my lessons
              </Link>
            </section>
          </aside>
        </div>

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-bold text-[#082C8B]">MedCraft Telehealth Academy</p>
            <p className="mt-1 text-xs text-slate-400">Bridging Skills to Virtual Healthcare</p>
          </div>
          <p className="text-xs text-slate-400">Keep learning. Every lesson counts.</p>
        </footer>
      </div>
    </main>
  );
}
