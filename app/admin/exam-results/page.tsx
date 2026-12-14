
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  GraduationCap,
  Users,
  CheckCircle,
  XCircle,
  Loader2,
  ClipboardList,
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

type StudentProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
};

type Cohort = {
  id: string;
  name: string;
};

type ResultRow = ExamResult & {
  student_name: string;
  student_email: string;
  cohort_name: string;
};

export default function AdminExamResultsPage() {
  const supabase = createClient();

  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [programmeFilter, setProgrammeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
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
        setMessage("Please sign in as an administrator.");
        setLoading(false);
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (adminError || !admin || admin.role !== "admin") {
        setMessage("You are not authorised to view examination results.");
        setLoading(false);
        return;
      }

      const { data: examData, error: examError } = await supabase
        .from("exam_results")
        .select("*")
        .order("submitted_at", { ascending: false });

      if (examError) throw examError;

      const studentIds = [
        ...new Set((examData || []).map((item) => item.student_id)),
      ];

      const cohortIds = [
        ...new Set(
          (examData || [])
            .map((item) => item.cohort_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      let students: StudentProfile[] = [];
      let cohorts: Cohort[] = [];

      if (studentIds.length > 0) {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", studentIds);

        if (error) throw error;
        students = data || [];
      }

      if (cohortIds.length > 0) {
        const { data, error } = await supabase
          .from("cohorts")
          .select("id, name")
          .in("id", cohortIds);

        if (error) throw error;
        cohorts = data || [];
      }

      const mappedResults: ResultRow[] = (examData || []).map((item) => {
        const student = students.find(
          (person) => person.id === item.student_id
        );

        const cohort = cohorts.find(
          (person) => person.id === item.cohort_id
        );

        return {
          ...item,
          student_name: student?.full_name || "Unknown Student",
          student_email: student?.email || "No email",
          cohort_name: cohort?.name || "Not assigned",
        };
      });

      setResults(mappedResults);
    } catch (error) {
      console.error("Exam results error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load examination results."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const programmes = [
    ...new Set(results.map((item) => item.programme_name)),
  ];

  const filteredResults = results.filter((item) => {
    const matchesSearch =
      item.student_name.toLowerCase().includes(search.toLowerCase()) ||
      item.student_email.toLowerCase().includes(search.toLowerCase());

    const matchesProgramme =
      programmeFilter === "all" ||
      item.programme_name === programmeFilter;

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "passed" && item.passed === true) ||
      (statusFilter === "failed" && item.passed === false);

    return matchesSearch && matchesProgramme && matchesStatus;
  });

  const passedCount = results.filter(
    (item) => item.passed === true
  ).length;

  const failedCount = results.filter(
    (item) => item.passed === false
  ).length;

  const averageScore =
    results.length > 0
      ? (
          results.reduce(
            (sum, item) =>
              sum +
              (Number(item.total_marks) > 0
                ? (Number(item.score) / Number(item.total_marks)) * 100
                : 0),
            0
          ) / results.length
        ).toFixed(1)
      : "0.0";

  function percentage(score: number, total: number) {
    if (!total) return 0;
    return Math.round((Number(score) / Number(total)) * 100);
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Examination Results
          </h1>

          <p className="mt-2 text-gray-600">
            Monitor student examination performance and certification eligibility.
          </p>
        </header>

        {message && (
          <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800">
            {message}
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Attempts"
            value={results.length}
            icon={<ClipboardList size={24} />}
            color="blue"
          />

          <StatCard
            title="Passed"
            value={passedCount}
            icon={<CheckCircle size={24} />}
            color="green"
          />

          <StatCard
            title="Failed"
            value={failedCount}
            icon={<XCircle size={24} />}
            color="red"
          />

          <StatCard
            title="Average Score"
            value={`${averageScore}%`}
            icon={<GraduationCap size={24} />}
            color="teal"
          />
        </section>

        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-3">

            <div className="relative">
              <Search
                className="absolute left-3 top-3 text-gray-400"
                size={19}
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or email"
                className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-3 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={programmeFilter}
              onChange={(e) => setProgrammeFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All Programmes</option>
              {programmes.map((programme) => (
                <option key={programme} value={programme}>
                  {programme}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All Results</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <button
            onClick={loadResults}
            disabled={loading}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
          >
            <RefreshCw size={17} />
            Refresh Results
          </button>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <h2 className="text-xl font-bold text-[#082C8B]">
              Student Results ({filteredResults.length})
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-gray-500">
              <Loader2 className="animate-spin" />
              Loading examination results...
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="mx-auto mb-4 text-gray-400" size={40} />
              <p className="font-semibold text-gray-700">
                No examination results found.
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Results will appear here after students submit examinations.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-gray-600">
                  <tr>
                    <th className="p-4">Student</th>
                    <th className="p-4">Programme</th>
                    <th className="p-4">Cohort</th>
                    <th className="p-4">Score</th>
                    <th className="p-4">Percentage</th>
                    <th className="p-4">Pass Mark</th>
                    <th className="p-4">Attempt</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Submitted</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredResults.map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-gray-100 hover:bg-slate-50"
                    >
                      <td className="p-4">
                        <p className="font-semibold text-gray-900">
                          {item.student_name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {item.student_email}
                        </p>
                      </td>

                      <td className="p-4">{item.programme_name}</td>

                      <td className="p-4">{item.cohort_name}</td>

                      <td className="p-4 font-semibold">
                        {item.score}/{item.total_marks}
                      </td>

                      <td className="p-4 font-semibold">
                        {percentage(item.score, item.total_marks)}%
                      </td>

                      <td className="p-4">{item.pass_mark}</td>

                      <td className="p-4">{item.attempt_number}</td>

                      <td className="p-4">
                        {item.passed === true ? (
                          <span className="rounded-full bg-green-100 px-3 py-1 font-semibold text-green-700">
                            Passed
                          </span>
                        ) : item.passed === false ? (
                          <span className="rounded-full bg-red-100 px-3 py-1 font-semibold text-red-700">
                            Failed
                          </span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-3 py-1 font-semibold text-gray-700">
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="p-4 text-gray-600">
                        {item.submitted_at
                          ? new Date(item.submitted_at).toLocaleString()
                          : "Not recorded"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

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
      <p className="mt-3 text-3xl font-bold text-[#082C8B]">{value}</p>
    </div>
  );
}
