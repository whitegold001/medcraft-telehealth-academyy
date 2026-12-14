
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  GraduationCap,
  Loader2,
  RefreshCw,
  TrendingUp,
  XCircle,
} from "lucide-react";

type ExamResult = {
  id: string;
  student_id: string;
  programme_name: string;
  cohort_id: string | null;
  score: number;
  total_marks: number;
  pass_mark: number;
  passed: boolean | null;
  attempt_number: number;
  submitted_at: string | null;
};

export default function StudentExamResultsPage() {
  const supabase = createClient();

  const [results, setResults] = useState<ExamResult[]>([]);
  const [studentName, setStudentName] = useState("");
  const [programme, setProgramme] = useState("");
  const [cohortName, setCohortName] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadResults = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setMessage("Please sign in to view your examination results.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, programme, cohort_id")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Your student profile could not be found.");
      }

      setStudentName(profile.full_name || "Student");
      setProgramme(profile.programme || "Not assigned");

      if (profile.cohort_id) {
        const { data: cohort } = await supabase
          .from("cohorts")
          .select("name")
          .eq("id", profile.cohort_id)
          .maybeSingle();

        setCohortName(cohort?.name || "Not assigned");
      } else {
        setCohortName("Not assigned");
      }

      const { data, error } = await supabase
        .from("exam_results")
        .select("*")
        .eq("student_id", user.id)
        .order("submitted_at", { ascending: false });

      if (error) throw error;

      setResults(data || []);
    } catch (error) {
      console.error("Student results error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load your examination results."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const totalAttempts = results.length;

  const passedAttempts = results.filter(
    (result) => result.passed === true
  ).length;

  const failedAttempts = results.filter(
    (result) => result.passed === false
  ).length;

  const latestResult = results[0];

  const averageScore =
    results.length > 0
      ? (
          results.reduce(
            (sum, result) =>
              sum +
              (Number(result.total_marks) > 0
                ? (Number(result.score) /
                    Number(result.total_marks)) *
                  100
                : 0),
            0
          ) / results.length
        ).toFixed(1)
      : "0.0";

  function getPercentage(result: ExamResult) {
    if (!Number(result.total_marks)) return 0;

    return Math.round(
      (Number(result.score) / Number(result.total_marks)) * 100
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={18} />
          Student Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            My Examination Results
          </h1>

          <p className="mt-2 text-gray-600">
            Track your examination performance, previous attempts and
            certification progress.
          </p>
        </header>

        {message && (
          <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800">
            {message}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-3 rounded-xl bg-white p-16 text-gray-500">
            <Loader2 className="animate-spin" size={24} />
            Loading your results...
          </div>
        ) : (
          <>
            <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div>
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Welcome, {studentName}
                  </h2>

                  <p className="mt-2 text-gray-600">
                    Programme: {programme}
                  </p>

                  <p className="mt-1 text-gray-600">
                    Cohort: {cohortName}
                  </p>
                </div>

                <button
                  onClick={loadResults}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-blue-900"
                >
                  <RefreshCw size={17} />
                  Refresh
                </button>
              </div>
            </section>

            <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Total Attempts"
                value={totalAttempts}
                icon={<BookOpen size={23} />}
                color="blue"
              />

              <StatCard
                title="Passed"
                value={passedAttempts}
                icon={<CheckCircle size={23} />}
                color="green"
              />

              <StatCard
                title="Failed"
                value={failedAttempts}
                icon={<XCircle size={23} />}
                color="red"
              />

              <StatCard
                title="Average Score"
                value={`${averageScore}%`}
                icon={<TrendingUp size={23} />}
                color="teal"
              />
            </section>

            {latestResult && (
              <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="mb-5 text-xl font-bold text-[#082C8B]">
                  Latest Examination
                </h2>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-sm text-gray-500">Score</p>
                    <p className="mt-1 text-2xl font-bold text-[#082C8B]">
                      {latestResult.score}/{latestResult.total_marks}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">Percentage</p>
                    <p className="mt-1 text-2xl font-bold text-[#082C8B]">
                      {getPercentage(latestResult)}%
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">Required Pass Mark</p>
                    <p className="mt-1 text-2xl font-bold text-gray-800">
                      {latestResult.pass_mark}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">Examination Status</p>

                    <p className={`mt-2 font-bold ${
                      latestResult.passed === true
                        ? "text-green-700"
                        : latestResult.passed === false
                        ? "text-red-600"
                        : "text-gray-600"
                    }`}>
                      {latestResult.passed === true
                        ? "PASSED"
                        : latestResult.passed === false
                        ? "NOT PASSED"
                        : "PENDING"}
                    </p>
                  </div>
                </div>

                {latestResult.passed === true && (
                  <div className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4">
                    <div className="flex items-center gap-3">
                      <Award className="text-green-700" size={28} />

                      <div>
                        <p className="font-bold text-green-800">
                          Congratulations on passing!
                        </p>

                        <p className="mt-1 text-sm text-green-700">
                          You have satisfied the examination pass requirement.
                          Certificate issuance is subject to the Academy's
                          remaining eligibility checks.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 p-5">
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Examination History
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Your examination submissions and previous attempts.
                </p>
              </div>

              {results.length === 0 ? (
                <div className="p-12 text-center">
                  <GraduationCap
                    className="mx-auto mb-4 text-gray-400"
                    size={45}
                  />

                  <p className="font-semibold text-gray-700">
                    No examination results available yet.
                  </p>

                  <p className="mt-2 text-sm text-gray-500">
                    Your results will appear here after you submit an examination.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {results.map((result) => (
                    <article key={result.id} className="p-5 sm:p-6">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row">
                        <div>
                          <h3 className="font-bold text-gray-900">
                            {result.programme_name}
                          </h3>

                          <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                            <Calendar size={15} />

                            {result.submitted_at
                              ? new Date(result.submitted_at).toLocaleString()
                              : "Date not recorded"}
                          </p>

                          <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                            <Clock size={15} />
                            Attempt {result.attempt_number}
                          </p>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="text-2xl font-bold text-[#082C8B]">
                            {result.score}/{result.total_marks}
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            {getPercentage(result)}%
                          </p>

                          <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                            result.passed === true
                              ? "bg-green-100 text-green-700"
                              : result.passed === false
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-700"
                          }`}>
                            {result.passed === true
                              ? "PASSED"
                              : result.passed === false
                              ? "NOT PASSED"
                              : "PENDING"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5">
                        <div className="mb-2 flex justify-between text-xs text-gray-500">
                          <span>Examination Performance</span>
                          <span>{getPercentage(result)}%</span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className={`h-full rounded-full ${
                              result.passed === true
                                ? "bg-green-500"
                                : "bg-red-400"
                            }`}
                            style={{
                              width: `${Math.min(
                                100,
                                getPercentage(result)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-green-50 text-green-700",
    red: "bg-red-50 text-red-700",
    teal: "bg-teal-50 text-teal-700",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <span className={`rounded-lg p-3 ${colors[color] || colors.blue}`}>
          {icon}
        </span>
      </div>

      <p className="mt-3 text-3xl font-bold text-[#082C8B]">
        {value}
      </p>
    </div>
  );
}
