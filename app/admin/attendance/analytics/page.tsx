
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  RefreshCw,
  ShieldCheck,
  Filter,
  GraduationCap,
  FileSpreadsheet,
  AlertCircle,
} from "lucide-react";

// ================================================
// TYPES
// ================================================

type Cohort = {
  id: string;
  name: string;
};

type StudentAnalytics = {
  student_id: string;
  student_name: string;
  email: string;
  cohort_id: string | null;
  cohort_name: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  sessions_recorded: number;
  eligible_sessions: number;
  attended_sessions: number;
  attendance_rate: number;
};

type CohortAnalytics = {
  cohort_id: string;
  cohort_name: string;
  session_count: number;
  student_count: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  eligible_attendance_count: number;
  attended_count: number;
  attendance_rate: number;
};

type SessionAnalytics = {
  session_id: string;
  session_title: string;
  session_date: string;
  cohort_id: string;
  cohort_name: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  recorded_count: number;
  attendance_rate: number;
};

type DetailRow = {
  session_id: string;
  session_title: string;
  session_date: string;
  cohort_name: string;
  student_id: string;
  student_name: string;
  email: string;
  attendance_status: string;
  notes: string;
  marked_at: string;
};

type OverallStats = {
  total_sessions: number;
  total_students_recorded: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  total_attendance_records: number;
  attendance_rate: number;
};

type AnalyticsResponse = {
  success: boolean;
  cohorts: Cohort[];
  overall: OverallStats;
  cohortAnalytics: CohortAnalytics[];
  studentAnalytics: StudentAnalytics[];
  sessionAnalytics: SessionAnalytics[];
  detailRows: DetailRow[];
  rateDefinition: string;
  error?: string;
};

// ================================================
// LOCAL DATE HELPERS
//
// These functions must only be called in effects
// or user interactions, never during render.
// ================================================

function localDate(date: Date): string {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function daysAgo(days: number, reference: Date): string {
  const date = new Date(reference.getTime());

  date.setDate(date.getDate() - days);

  return localDate(date);
}

// ================================================
// RESPONSE HELPER
// ================================================

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Unable to retrieve attendance analytics."
    );
  }

  return result;
}

// ================================================
// FORMATTERS
// ================================================

function formatDate(value: string) {
  if (!value) return "Not specified";

  const date = new Date(
    `${value.slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "Not specified";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function percentage(value: number) {
  return `${Number(value || 0).toFixed(1)}%`;
}

function performanceColor(value: number) {
  if (value >= 80) return "text-green-700";
  if (value >= 60) return "text-amber-700";

  return "text-red-700";
}

// ================================================
// PROGRESS BAR
// ================================================

function ProgressBar({ value }: { value: number }) {
  const safeValue = Math.min(
    100,
    Math.max(0, Number(value) || 0)
  );

  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100"
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-[#12B6AE] transition-all"
        style={{
          width: `${safeValue}%`,
        }}
      />
    </div>
  );
}

// ================================================
// CSV SECURITY
// ================================================

function csvCell(value: unknown) {
  let text = String(value ?? "");

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: unknown[][]
) {
  const csv = [
    headers.map(csvCell).join(","),
    ...rows.map((row) =>
      row.map(csvCell).join(",")
    ),
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],
    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  URL.revokeObjectURL(url);
}

// ================================================
// MAIN COMPONENT
// ================================================

export default function AttendanceAnalyticsPage() {
  const router = useRouter();

  // FILTERS START EMPTY.
  // They are initialized in useEffect after browser mount.

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [cohortId, setCohortId] = useState("");

  const [filtersReady, setFiltersReady] = useState(false);

  // DATA

  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [analytics, setAnalytics] =
    useState<AnalyticsResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState<
    "students" | "cohorts" | "sessions"
  >("students");

  const [studentSearch, setStudentSearch] = useState("");

  // ==============================================
  // INITIALIZE DATES ONLY IN THE BROWSER
  // ==============================================

  useEffect(() => {
    const now = new Date();

    setFromDate(daysAgo(30, now));
    setToDate(localDate(now));

    setFiltersReady(true);
  }, []);

  // ==============================================
  // LOAD ANALYTICS
  // ==============================================

  const loadAnalytics = useCallback(async () => {
    if (!filtersReady) return;

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      if (cohortId) params.set("cohortId", cohortId);

      const response = await fetch(
        `/api/admin/attendance/analytics?${params.toString()}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "Administrator access is required."
        );
      }

      const result = await readResponse(response) as AnalyticsResponse;

      setAnalytics(result);
      setCohorts(result.cohorts || []);

    } catch (err) {
      console.error("Attendance analytics error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate attendance reports."
      );

      setAnalytics(null);

    } finally {
      setLoading(false);
    }
  }, [
    filtersReady,
    fromDate,
    toDate,
    cohortId,
    router,
  ]);

  // AUTOMATIC INITIAL LOAD AND FILTER REFRESH

  useEffect(() => {
    if (filtersReady) {
      void loadAnalytics();
    }
  }, [filtersReady, loadAnalytics]);

  // ==============================================
  // FILTER STUDENTS
  // ==============================================

  const filteredStudents = useMemo(() => {
    if (!analytics) return [];

    const query = studentSearch.toLowerCase().trim();

    return analytics.studentAnalytics.filter(
      (student) =>
        student.student_name.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query)
    );
  }, [analytics, studentSearch]);

  // ==============================================
  // EXPORT STUDENT SUMMARY
  // ==============================================

  function exportStudentSummary() {
    if (!analytics) return;

    const rows = filteredStudents.map((student) => [
      student.student_name,
      student.email,
      student.cohort_name,
      student.sessions_recorded,
      student.present,
      student.absent,
      student.late,
      student.excused,
      student.attended_sessions,
      student.attendance_rate,
    ]);

    downloadCsv(
      `MedCraft-Student-Attendance-${localDate(new Date())}.csv`,
      [
        "Student Name",
        "Email",
        "Cohort",
        "Sessions Recorded",
        "Present",
        "Absent",
        "Late",
        "Excused",
        "Sessions Attended",
        "Attendance Percentage",
      ],
      rows
    );
  }

  // ==============================================
  // EXPORT COHORT REPORT
  // ==============================================

  function exportCohortReport() {
    if (!analytics) return;

    const rows = analytics.cohortAnalytics.map(
      (cohort) => [
        cohort.cohort_name,
        cohort.session_count,
        cohort.student_count,
        cohort.present,
        cohort.absent,
        cohort.late,
        cohort.excused,
        cohort.attendance_rate,
      ]
    );

    downloadCsv(
      `MedCraft-Cohort-Attendance-${localDate(new Date())}.csv`,
      [
        "Cohort",
        "Completed Sessions",
        "Students Recorded",
        "Present",
        "Absent",
        "Late",
        "Excused",
        "Attendance Percentage",
      ],
      rows
    );
  }

  // ==============================================
  // EXPORT DETAILED REPORT
  // ==============================================

  function exportDetailedAttendance() {
    if (!analytics) return;

    const rows = analytics.detailRows.map(
      (record) => [
        record.session_date,
        record.session_title,
        record.cohort_name,
        record.student_name,
        record.email,
        record.attendance_status,
        record.notes,
        record.marked_at,
      ]
    );

    downloadCsv(
      `MedCraft-Detailed-Attendance-${localDate(new Date())}.csv`,
      [
        "Session Date",
        "Session Title",
        "Cohort",
        "Student Name",
        "Email",
        "Attendance Status",
        "Notes",
        "Marked At",
      ],
      rows
    );
  }

  // ==============================================
  // RESET FILTERS
  // ==============================================

  function resetFilters() {
    const now = new Date();

    setFromDate(daysAgo(30, now));
    setToDate(localDate(now));
    setCohortId("");
    setStudentSearch("");
  }

  // ==============================================
  // PERFORMANCE CARDS
  // ==============================================

  const overall = analytics?.overall;

  const performanceCards = [
    {
      label: "Completed Sessions",
      value: overall?.total_sessions ?? 0,
      icon: CalendarDays,
    },
    {
      label: "Students Recorded",
      value: overall?.total_students_recorded ?? 0,
      icon: Users,
    },
    {
      label: "Present",
      value: overall?.present ?? 0,
      icon: CheckCircle2,
    },
    {
      label: "Absent",
      value: overall?.absent ?? 0,
      icon: XCircle,
    },
    {
      label: "Late",
      value: overall?.late ?? 0,
      icon: Clock,
    },
    {
      label: "Excused",
      value: overall?.excused ?? 0,
      icon: GraduationCap,
    },
  ];

  // ==============================================
  // PAGE DESIGN
  // ==============================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">

      <div className="mx-auto max-w-7xl">

        {/* NAVIGATION */}

        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">

          <Link
            href="/admin/attendance"
            className="inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
          >
            <ArrowLeft size={18} />
            Attendance Management
          </Link>

          <button
            type="button"
            onClick={() => void loadAnalytics()}
            disabled={loading || !filtersReady}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-[#082C8B] disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh Report
          </button>

        </div>

        {/* HEADER */}

        <header className="mb-8">

          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Attendance Analytics & Reports
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Monitor student participation, evaluate cohort
            performance and download attendance reports.
          </p>

        </header>

        {/* ERROR */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* FILTERS */}

        <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">

          <div className="mb-5 flex items-center gap-3">
            <Filter className="text-[#12B6AE]" size={23} />
            <h2 className="text-lg font-bold text-[#082C8B]">
              Report Filters
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">

            <div>
              <label className="mb-2 block text-sm font-bold">
                From Date
              </label>

              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) =>
                  setFromDate(event.target.value)
                }
                className="w-full rounded-xl border border-gray-300 p-3 text-black"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                To Date
              </label>

              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) =>
                  setToDate(event.target.value)
                }
                className="w-full rounded-xl border border-gray-300 p-3 text-black"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                Cohort
              </label>

              <select
                value={cohortId}
                onChange={(event) =>
                  setCohortId(event.target.value)
                }
                className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black"
              >
                <option value="">All Cohorts</option>

                {cohorts.map((cohort) => (
                  <option
                    key={cohort.id}
                    value={cohort.id}
                  >
                    {cohort.name}
                  </option>
                ))}
              </select>
            </div>

          </div>

          <div className="mt-5 flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() => void loadAnalytics()}
              disabled={loading || !filtersReady}
              className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-bold text-white hover:bg-[#12B6AE] disabled:opacity-50"
            >
              <BarChart3 size={18} />
              Generate Report
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-gray-300 px-5 py-3 font-bold text-gray-700 hover:bg-gray-50"
            >
              Reset Filters
            </button>

          </div>

        </section>

        {/* LOADING */}

        {loading && (
          <div className="mb-8 rounded-2xl border bg-white p-12 text-center">

            <RefreshCw
              className="mx-auto mb-4 animate-spin text-[#12B6AE]"
              size={35}
            />

            <p className="font-semibold text-gray-600">
              Generating attendance analytics...
            </p>

          </div>
        )}

        {/* REPORT CONTENT */}

        {!loading && analytics && (
          <>

            {/* OVERALL ATTENDANCE RATE */}

            <section className="mb-8 rounded-2xl bg-[#082C8B] p-7 text-white shadow-sm">

              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">

                <div>

                  <p className="text-sm font-semibold text-blue-100">
                    Overall Attendance Rate
                  </p>

                  <p className="mt-3 text-5xl font-extrabold">
                    {percentage(overall?.attendance_rate ?? 0)}
                  </p>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100">
                    Calculated using present and late attendance
                    against eligible attendance records.
                  </p>

                </div>

                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-[#12B6AE] bg-white/10">
                  <ClipboardCheckIcon />
                </div>

              </div>

            </section>

            {/* STATISTICS */}

            <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

              {performanceCards.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                  >

                    <Icon
                      className="mb-4 text-[#12B6AE]"
                      size={27}
                    />

                    <p className="text-sm text-gray-500">
                      {item.label}
                    </p>

                    <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                      {item.value}
                    </p>

                  </div>
                );
              })}

            </section>

            {/* EXPORTS */}

            <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

              <h2 className="mb-4 text-lg font-bold text-[#082C8B]">
                Download Reports
              </h2>

              <div className="grid gap-3 sm:grid-cols-3">

                <button
                  type="button"
                  onClick={exportStudentSummary}
                  disabled={filteredStudents.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white hover:bg-[#12B6AE] disabled:opacity-40"
                >
                  <Download size={17} />
                  Student Report CSV
                </button>

                <button
                  type="button"
                  onClick={exportCohortReport}
                  disabled={analytics.cohortAnalytics.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#12B6AE] px-4 py-3 text-sm font-bold text-[#082C8B] hover:bg-teal-50 disabled:opacity-40"
                >
                  <FileSpreadsheet size={17} />
                  Cohort Report CSV
                </button>

                <button
                  type="button"
                  onClick={exportDetailedAttendance}
                  disabled={analytics.detailRows.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                >
                  <Download size={17} />
                  Detailed Register CSV
                </button>

              </div>

            </section>

            {/* REPORT TABS */}

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

              <div className="flex flex-wrap border-b border-gray-100">

                {[
                  {
                    id: "students",
                    label: "Student Performance",
                  },
                  {
                    id: "cohorts",
                    label: "Cohort Performance",
                  },
                  {
                    id: "sessions",
                    label: "Session Reports",
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setActiveTab(
                        tab.id as "students" | "cohorts" | "sessions"
                      )
                    }
                    className={`px-5 py-4 text-sm font-bold transition ${
                      activeTab === tab.id
                        ? "border-b-2 border-[#12B6AE] text-[#082C8B]"
                        : "text-gray-500 hover:text-[#082C8B]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}

              </div>

              <div className="p-5 sm:p-7">

                {/* STUDENT PERFORMANCE */}

                {activeTab === "students" && (
                  <div>

                    <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                      <div>
                        <h3 className="text-lg font-bold text-[#082C8B]">
                          Individual Student Attendance
                        </h3>

                        <p className="mt-1 text-sm text-gray-500">
                          Review each student's attendance record.
                        </p>
                      </div>

                      <input
                        value={studentSearch}
                        onChange={(event) =>
                          setStudentSearch(event.target.value)
                        }
                        placeholder="Search student..."
                        className="rounded-xl border border-gray-300 p-3 text-sm text-black sm:max-w-xs"
                      />

                    </div>

                    {filteredStudents.length === 0 ? (
                      <p className="rounded-xl bg-gray-50 p-8 text-center text-sm text-gray-500">
                        No student attendance records found.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">

                        <table className="w-full min-w-[850px] text-left text-sm">

                          <thead>
                            <tr className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                              <th className="p-4">Student</th>
                              <th className="p-4">Cohort</th>
                              <th className="p-4 text-center">Present</th>
                              <th className="p-4 text-center">Absent</th>
                              <th className="p-4 text-center">Late</th>
                              <th className="p-4 text-center">Excused</th>
                              <th className="p-4 text-center">Attendance</th>
                            </tr>
                          </thead>

                          <tbody>

                            {filteredStudents.map((student) => (
                              <tr
                                key={student.student_id}
                                className="border-b border-gray-100 hover:bg-gray-50"
                              >

                                <td className="p-4">
                                  <p className="font-bold text-gray-800">
                                    {student.student_name}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-500">
                                    {student.email || "No email"}
                                  </p>
                                </td>

                                <td className="p-4 text-gray-600">
                                  {student.cohort_name}
                                </td>

                                <td className="p-4 text-center font-semibold text-green-700">
                                  {student.present}
                                </td>

                                <td className="p-4 text-center font-semibold text-red-600">
                                  {student.absent}
                                </td>

                                <td className="p-4 text-center font-semibold text-amber-700">
                                  {student.late}
                                </td>

                                <td className="p-4 text-center font-semibold text-blue-700">
                                  {student.excused}
                                </td>

                                <td className="p-4">
                                  <p
                                    className={`mb-2 text-center font-extrabold ${performanceColor(
                                      student.attendance_rate
                                    )}`}
                                  >
                                    {percentage(student.attendance_rate)}
                                  </p>

                                  <ProgressBar
                                    value={student.attendance_rate}
                                  />
                                </td>

                              </tr>
                            ))}

                          </tbody>

                        </table>

                      </div>
                    )}

                  </div>
                )}

                {/* COHORT PERFORMANCE */}

                {activeTab === "cohorts" && (
                  <div>

                    <div className="mb-5">
                      <h3 className="text-lg font-bold text-[#082C8B]">
                        Cohort Performance
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        Compare participation across training cohorts.
                      </p>
                    </div>

                    {analytics.cohortAnalytics.length === 0 ? (
                      <p className="rounded-xl bg-gray-50 p-8 text-center text-sm text-gray-500">
                        No completed cohort attendance sessions found.
                      </p>
                    ) : (
                      <div className="space-y-5">

                        {analytics.cohortAnalytics.map((cohort) => (
                          <article
                            key={cohort.cohort_id}
                            className="rounded-xl border border-gray-200 p-5"
                          >

                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                              <div>
                                <h4 className="font-bold text-[#082C8B]">
                                  {cohort.cohort_name}
                                </h4>

                                <p className="mt-1 text-xs text-gray-500">
                                  {cohort.student_count} recorded students
                                  {" · "}
                                  {cohort.session_count} completed sessions
                                </p>
                              </div>

                              <p
                                className={`text-2xl font-extrabold ${performanceColor(
                                  cohort.attendance_rate
                                )}`}
                              >
                                {percentage(cohort.attendance_rate)}
                              </p>

                            </div>

                            <ProgressBar
                              value={cohort.attendance_rate}
                            />

                            <div className="mt-4 grid grid-cols-4 gap-2 text-center">

                              <div>
                                <p className="text-xs text-gray-500">Present</p>
                                <p className="mt-1 font-bold text-green-700">
                                  {cohort.present}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-gray-500">Absent</p>
                                <p className="mt-1 font-bold text-red-600">
                                  {cohort.absent}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-gray-500">Late</p>
                                <p className="mt-1 font-bold text-amber-700">
                                  {cohort.late}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-gray-500">Excused</p>
                                <p className="mt-1 font-bold text-blue-700">
                                  {cohort.excused}
                                </p>
                              </div>

                            </div>

                          </article>
                        ))}

                      </div>
                    )}

                  </div>
                )}

                {/* SESSION REPORTS */}

                {activeTab === "sessions" && (
                  <div>

                    <div className="mb-5">
                      <h3 className="text-lg font-bold text-[#082C8B]">
                        Completed Session Reports
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        Review individual class and training-session results.
                      </p>
                    </div>

                    {analytics.sessionAnalytics.length === 0 ? (
                      <p className="rounded-xl bg-gray-50 p-8 text-center text-sm text-gray-500">
                        No completed sessions were found for this period.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">

                        <table className="w-full min-w-[750px] text-left text-sm">

                          <thead>
                            <tr className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                              <th className="p-4">Session</th>
                              <th className="p-4">Date</th>
                              <th className="p-4">Cohort</th>
                              <th className="p-4 text-center">Present</th>
                              <th className="p-4 text-center">Absent</th>
                              <th className="p-4 text-center">Attendance</th>
                            </tr>
                          </thead>

                          <tbody>

                            {analytics.sessionAnalytics.map((session) => (
                              <tr
                                key={session.session_id}
                                className="border-b border-gray-100 hover:bg-gray-50"
                              >

                                <td className="p-4 font-semibold text-[#082C8B]">
                                  {session.session_title}
                                </td>

                                <td className="p-4 text-gray-600">
                                  {formatDate(session.session_date)}
                                </td>

                                <td className="p-4 text-gray-600">
                                  {session.cohort_name}
                                </td>

                                <td className="p-4 text-center font-bold text-green-700">
                                  {session.present}
                                </td>

                                <td className="p-4 text-center font-bold text-red-600">
                                  {session.absent}
                                </td>

                                <td className="p-4">
                                  <p
                                    className={`text-center font-extrabold ${performanceColor(
                                      session.attendance_rate
                                    )}`}
                                  >
                                    {percentage(session.attendance_rate)}
                                  </p>
                                </td>

                              </tr>
                            ))}

                          </tbody>

                        </table>

                      </div>
                    )}

                  </div>
                )}

              </div>

            </section>

            {/* RATE EXPLANATION */}

            <section className="mt-8 rounded-xl border border-blue-100 bg-blue-50 p-5">

              <div className="flex items-start gap-3">

                <ShieldCheck
                  className="shrink-0 text-[#082C8B]"
                  size={23}
                />

                <div>
                  <h3 className="font-bold text-[#082C8B]">
                    Attendance Calculation
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {analytics.rateDefinition}
                  </p>

                  <p className="mt-2 text-xs leading-5 text-gray-500">
                    Only completed sessions are included.
                    Excused and unmarked records do not lower
                    the attendance rate.
                  </p>
                </div>

              </div>

            </section>

          </>
        )}

        {/* FOOTER */}

        <footer className="mt-10 border-t border-gray-200 py-7 text-center">

          <ShieldCheck
            className="mx-auto mb-2 text-[#12B6AE]"
            size={25}
          />

          <p className="text-sm font-semibold text-[#082C8B]">
            MedCraft Telehealth Academy
          </p>

          <p className="mt-1 text-xs text-gray-500">
            Bridging Skills to Virtual Healthcare
          </p>

          <p className="mt-2 text-xs text-gray-400">
            Attendance Analytics & Reporting Centre
          </p>

        </footer>

      </div>
    </main>
  );
}

// ================================================
// ICON COMPONENT
// ================================================

function ClipboardCheckIcon() {
  return (
    <div className="flex items-center justify-center">
      <GraduationCap
        size={42}
        className="text-[#12B6AE]"
      />
    </div>
  );
}
