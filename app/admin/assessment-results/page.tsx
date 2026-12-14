
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  RefreshCw,
  Search,
  ClipboardList,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Assessment = {
  id: string;
  title: string;
  total_marks: number | null;
  pass_mark: number | null;
  status?: string | null;
};

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
};

type AssessmentResult = {
  id: string;
  assessment_id: string;
  student_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  result_status: string | null;
  submitted_at: string | null;
};

type ResultRow = AssessmentResult & {
  studentName: string;
  studentEmail: string;
  assessmentTitle: string;
};

export default function AdminAssessmentResultsPage() {
  const supabase = createClient();

  const [results, setResults] = useState<ResultRow[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [search, setSearch] = useState("");
  const [assessmentFilter, setAssessmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        { data: resultData, error: resultError },
        { data: assessmentData, error: assessmentError },
      ] = await Promise.all([
        supabase
          .from("assessment_results")
          .select(
            "id, assessment_id, student_id, score, total_marks, percentage, result_status, submitted_at"
          )
          .order("submitted_at", { ascending: false }),
        supabase
          .from("assessments")
          .select("id, title, total_marks, pass_mark, status")
          .order("title", { ascending: true }),
      ]);

      if (resultError) throw resultError;
      if (assessmentError) throw assessmentError;

      const safeResults = (resultData || []) as AssessmentResult[];
      const safeAssessments = (assessmentData || []) as Assessment[];

      setAssessments(safeAssessments);

      const studentIds = [
        ...new Set(safeResults.map((item) => item.student_id).filter(Boolean)),
      ];

      const { data: studentData, error: studentError } = studentIds.length
        ? await supabase
            .from("students")
            .select("id, full_name, email")
            .in("id", studentIds)
        : { data: [], error: null };

      if (studentError) throw studentError;

      const studentMap = new Map<string, Student>(
        ((studentData || []) as Student[]).map((student) => [
          student.id,
          student,
        ])
      );

      const assessmentMap = new Map(
        safeAssessments.map((assessment) => [assessment.id, assessment])
      );

      const rows: ResultRow[] = safeResults.map((result) => {
        const student = studentMap.get(result.student_id);
        const assessment = assessmentMap.get(result.assessment_id);

        return {
          ...result,
          studentName: student?.full_name || "Unknown student",
          studentEmail: student?.email || "No email available",
          assessmentTitle: assessment?.title || "Unknown assessment",
        };
      });

      setResults(rows);
    } catch (err: unknown) {
      console.error("Assessment results loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment results."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const filteredResults = useMemo(() => {
    return results.filter((result) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        !searchValue ||
        result.studentName.toLowerCase().includes(searchValue) ||
        result.studentEmail.toLowerCase().includes(searchValue) ||
        result.assessmentTitle.toLowerCase().includes(searchValue);

      const matchesAssessment =
        assessmentFilter === "all" ||
        result.assessment_id === assessmentFilter;

      const normalizedStatus = (result.result_status || "").toLowerCase();

      const passed =
        normalizedStatus === "pass" ||
        normalizedStatus === "passed" ||
        normalizedStatus === "success";

      const failed =
        normalizedStatus === "fail" ||
        normalizedStatus === "failed";

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "passed" && passed) ||
        (statusFilter === "failed" && failed);

      return matchesSearch && matchesAssessment && matchesStatus;
    });
  }, [results, search, assessmentFilter, statusFilter]);

  const passedCount = results.filter((result) => {
    const status = (result.result_status || "").toLowerCase();
    return ["pass", "passed", "success"].includes(status);
  }).length;

  const failedCount = results.filter((result) => {
    const status = (result.result_status || "").toLowerCase();
    return ["fail", "failed"].includes(status);
  }).length;

  const exportCSV = () => {
    if (!filteredResults.length) {
      alert("There are no results to export.");
      return;
    }

    const headers = [
      "Student Name",
      "Student Email",
      "Assessment",
      "Score",
      "Total Marks",
      "Percentage",
      "Result Status",
      "Submission Date",
    ];

    const escapeCSV = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = filteredResults.map((result) => [
      result.studentName,
      result.studentEmail,
      result.assessmentTitle,
      result.score,
      result.total_marks,
      result.percentage,
      result.result_status || "Not specified",
      result.submitted_at
        ? new Date(result.submitted_at).toLocaleString()
        : "Not available",
    ]);

    const csv = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "medcraft-assessment-results.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const getStatus = (status: string | null) => {
    const normalized = (status || "").toLowerCase();

    if (["pass", "passed", "success"].includes(normalized)) {
      return "passed";
    }

    if (["fail", "failed"].includes(normalized)) {
      return "failed";
    }

    return "pending";
  };

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#12B6AE]">
              Academic Management
            </p>
            <h1 className="text-2xl font-bold text-[#082C8B] md:text-3xl">
              Assessment Results
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Monitor student submissions, scores and assessment performance.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={loadResults}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

            <button
              onClick={exportCSV}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-3 text-sm font-semibold text-white hover:bg-[#061f63]"
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Total Submissions</p>
              <ClipboardList className="text-[#082C8B]" size={22} />
            </div>
            <p className="mt-3 text-3xl font-bold text-[#082C8B]">
              {results.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Students Passed</p>
              <CheckCircle2 className="text-emerald-600" size={22} />
            </div>
            <p className="mt-3 text-3xl font-bold text-emerald-600">
              {passedCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Students Failed</p>
              <XCircle className="text-red-600" size={22} />
            </div>
            <p className="mt-3 text-3xl font-bold text-red-600">
              {failedCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Assessments</p>
              <Users className="text-[#12B6AE]" size={22} />
            </div>
            <p className="mt-3 text-3xl font-bold text-[#12B6AE]">
              {assessments.length}
            </p>
          </div>
        </section>

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search student or assessment..."
                className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
              />
            </div>

            <select
              value={assessmentFilter}
              onChange={(event) => setAssessmentFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Assessments</option>
              {assessments.map((assessment) => (
                <option key={assessment.id} value={assessment.id}>
                  {assessment.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Results</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-[#082C8B]">
                Student Submissions
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Showing {filteredResults.length} of {results.length} submissions
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading assessment results...
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-12 text-center">
              <ClipboardList
                size={38}
                className="mx-auto mb-3 text-slate-300"
              />
              <p className="font-semibold text-slate-700">
                No assessment results found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Student submissions will appear here once assessments are completed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Assessment</th>
                    <th className="px-5 py-4">Score</th>
                    <th className="px-5 py-4">Percentage</th>
                    <th className="px-5 py-4">Result</th>
                    <th className="px-5 py-4">Submitted</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((result) => {
                    const status = getStatus(result.result_status);

                    return (
                      <tr key={result.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-800">
                            {result.studentName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {result.studentEmail}
                          </p>
                        </td>

                        <td className="px-5 py-4 font-medium text-slate-700">
                          {result.assessmentTitle}
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-700">
                          {result.score} / {result.total_marks}
                        </td>

                        <td className="px-5 py-4">
                          <span className="font-bold text-[#082C8B]">
                            {Number(result.percentage || 0).toFixed(1)}%
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          {status === "passed" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                              <CheckCircle2 size={14} />
                              Passed
                            </span>
                          ) : status === "failed" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
                              <XCircle size={14} />
                              Failed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
                              <Clock size={14} />
                              {result.result_status || "Pending"}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          {result.submitted_at
                            ? new Date(result.submitted_at).toLocaleString()
                            : "Not available"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
