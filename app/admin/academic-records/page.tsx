
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  GraduationCap,
  Users,
  Award,
  TrendingUp,
  Loader2,
  FileText,
} from "lucide-react";

type Student = {
  id: string;
  full_name: string;
  email: string;
};

type Assessment = {
  id: string;
  title: string;
  total_marks: number | null;
  pass_mark: number | null;
};

type Result = {
  id: string;
  student_id: string;
  assessment_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  result_status: string;
  submitted_at: string;
};

export default function AcademicRecordsPage() {
  const [supabase] = useState(() => createClient());

  const [results, setResults] = useState<Result[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [resultResponse, studentResponse, assessmentResponse] =
        await Promise.all([
          supabase
            .from("assessment_results")
            .select("*")
            .order("submitted_at", { ascending: false }),

          supabase
            .from("students")
            .select("id, full_name, email"),

          supabase
            .from("assessments")
            .select("id, title, total_marks, pass_mark"),
        ]);

      if (resultResponse.error) throw resultResponse.error;
      if (studentResponse.error) throw studentResponse.error;
      if (assessmentResponse.error) throw assessmentResponse.error;

      setResults((resultResponse.data || []) as Result[]);
      setStudents((studentResponse.data || []) as Student[]);
      setAssessments((assessmentResponse.data || []) as Assessment[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load academic records."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const getStudent = (id: string) =>
    students.find((student) => student.id === id);

  const getAssessment = (id: string) =>
    assessments.find((assessment) => assessment.id === id);

  const passed = results.filter(
    (result) => result.result_status?.toLowerCase() === "passed"
  ).length;

  const failed = results.filter(
    (result) => result.result_status?.toLowerCase() === "failed"
  ).length;

  const average =
    results.length > 0
      ? results.reduce(
          (sum, result) => sum + Number(result.percentage || 0),
          0
        ) / results.length
      : 0;

  const uniqueStudents = new Set(
    results.map((result) => result.student_id)
  ).size;

  const filteredResults = results.filter((result) => {
    const student = getStudent(result.student_id);
    const assessment = getAssessment(result.assessment_id);

    const searchMatch =
      !search ||
      student?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      student?.email?.toLowerCase().includes(search.toLowerCase()) ||
      assessment?.title?.toLowerCase().includes(search.toLowerCase());

    const statusMatch =
      filter === "all" ||
      result.result_status?.toLowerCase() === filter;

    return searchMatch && statusMatch;
  });

  function getStatusColor(status: string) {
    switch (status.toLowerCase()) {
      case "passed":
        return "bg-green-100 text-green-700";
      case "failed":
        return "bg-red-100 text-red-700";
      default:
        return "bg-amber-100 text-amber-700";
    }
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <Link
            href="/admin/dashboard"
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#12B6AE]"
          >
            <ArrowLeft size={17} />
            Back to Dashboard
          </Link>

          <h1 className="text-2xl font-bold text-[#082C8B] sm:text-3xl">
            Student Academic Records
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor assessment results and academic performance.
          </p>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-8">
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Assessment Submissions",
              value: results.length,
              icon: FileText,
              color: "bg-blue-50 text-blue-700",
            },
            {
              label: "Students Assessed",
              value: uniqueStudents,
              icon: Users,
              color: "bg-teal-50 text-teal-700",
            },
            {
              label: "Passed Assessments",
              value: passed,
              icon: Award,
              color: "bg-green-50 text-green-700",
            },
            {
              label: "Average Score",
              value: `${average.toFixed(1)}%`,
              icon: TrendingUp,
              color: "bg-purple-50 text-purple-700",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
              >
                <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${item.color}`}>
                  <Icon size={22} />
                </div>

                <p className="text-sm text-slate-500">
                  {item.label}
                </p>

                <h2 className="mt-2 text-2xl font-bold text-slate-800">
                  {item.value}
                </h2>
              </div>
            );
          })}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-[1fr_220px_auto]">
            <div className="relative">
              <Search
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or assessment..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-12 pr-4 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white p-3 text-black"
            >
              <option value="all">All Results</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </select>

            <button
              onClick={loadRecords}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-[#12B6AE] disabled:opacity-60"
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h2 className="text-lg font-bold text-[#082C8B]">
              Assessment History
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredResults.length} records found
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-slate-500">
              <Loader2 className="animate-spin text-[#12B6AE]" />
              Loading academic records...
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-12 text-center">
              <GraduationCap
                size={45}
                className="mx-auto mb-4 text-slate-300"
              />

              <h3 className="font-bold text-slate-700">
                No assessment results found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Student results will appear here after assessments are submitted and recorded.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Student</th>
                    <th className="p-4">Assessment</th>
                    <th className="p-4">Score</th>
                    <th className="p-4">Percentage</th>
                    <th className="p-4">Result</th>
                    <th className="p-4">Submission Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((result) => {
                    const student = getStudent(result.student_id);
                    const assessment = getAssessment(result.assessment_id);

                    return (
                      <tr key={result.id} className="hover:bg-slate-50">
                        <td className="p-4">
                          <p className="font-semibold text-slate-800">
                            {student?.full_name || "Student unavailable"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {student?.email || "No email"}
                          </p>
                        </td>

                        <td className="p-4 font-medium text-slate-700">
                          {assessment?.title || "Assessment unavailable"}
                        </td>

                        <td className="p-4 font-semibold text-slate-700">
                          {result.score} / {result.total_marks}
                        </td>

                        <td className="p-4 font-bold text-[#082C8B]">
                          {Number(result.percentage || 0).toFixed(1)}%
                        </td>

                        <td className="p-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${getStatusColor(result.result_status || "")}`}>
                            {result.result_status || "Pending"}
                          </span>
                        </td>

                        <td className="p-4 text-slate-500">
                          {result.submitted_at
                            ? new Date(result.submitted_at).toLocaleDateString()
                            : "Not available"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-green-100 bg-green-50 p-5">
            <p className="text-sm font-medium text-green-700">
              Passed assessments
            </p>
            <h3 className="mt-2 text-3xl font-bold text-green-800">
              {passed}
            </h3>
          </div>

          <div className="rounded-2xl border border-red-100 bg-red-50 p-5">
            <p className="text-sm font-medium text-red-700">
              Failed assessments
            </p>
            <h3 className="mt-2 text-3xl font-bold text-red-800">
              {failed}
            </h3>
          </div>
        </div>
      </section>
    </main>
  );
}
