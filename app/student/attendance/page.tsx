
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
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Download,
  ShieldCheck,
  AlertCircle,
  Search,
  GraduationCap,
  ClipboardList,
  BookOpen,
  Award,
} from "lucide-react";

// ================================================
// TYPES
// ================================================

type AttendanceRecord = {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionDate: string;
  startTime: string | null;
  endTime: string | null;
  cohortName: string;
  status: "present" | "absent" | "late" | "excused";
  notes: string | null;
  markedAt: string;
};

type Student = {
  id: string;
  fullName: string;
  programme: string;
};

type AttendanceStatistics = {
  totalSessions: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attended: number;
  eligibleSessions: number;
  attendanceRate: number;
};

type AttendanceResponse = {
  success: boolean;
  student: Student;
  statistics: AttendanceStatistics;
  records: AttendanceRecord[];
  rateDefinition: string;
  error?: string;
};

// ================================================
// API RESPONSE HELPER
// ================================================

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Unable to load attendance information."
    );
  }

  return result;
}

// ================================================
// DATE FORMATTER
// ================================================

function formatDate(value: string) {
  if (!value) return "Not available";

  const date = new Date(
    `${value.slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

// ================================================
// TIME FORMATTER
// ================================================

function formatTime(value: string | null) {
  if (!value) return "Not specified";

  return value.slice(0, 5);
}

// ================================================
// STATUS STYLING
// ================================================

function statusStyle(status: string) {
  switch (status.toLowerCase()) {
    case "present":
      return "bg-green-100 text-green-700";

    case "absent":
      return "bg-red-100 text-red-700";

    case "late":
      return "bg-amber-100 text-amber-700";

    case "excused":
      return "bg-blue-100 text-blue-700";

    default:
      return "bg-gray-100 text-gray-600";
  }
}

function StatusIcon({ status }: { status: string }) {
  switch (status.toLowerCase()) {
    case "present":
      return <CheckCircle2 size={17} />;

    case "absent":
      return <XCircle size={17} />;

    case "late":
      return <Clock size={17} />;

    case "excused":
      return <AlertCircle size={17} />;

    default:
      return <ClipboardList size={17} />;
  }
}

// ================================================
// CSV EXPORT
// ================================================

function csvCell(value: unknown) {
  let text = String(value ?? "");

  // Protect spreadsheet exports from formula injection.

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function exportAttendance(records: AttendanceRecord[]) {
  const headers = [
    "Session Date",
    "Session Title",
    "Cohort",
    "Start Time",
    "End Time",
    "Attendance Status",
    "Notes",
  ];

  const rows = records.map((record) => [
    record.sessionDate,
    record.sessionTitle,
    record.cohortName,
    record.startTime || "",
    record.endTime || "",
    record.status,
    record.notes || "",
  ]);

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
  anchor.download = "MedCraft-My-Attendance-Report.csv";

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

// ================================================
// PROGRESS BAR
// ================================================

function ProgressBar({ value }: { value: number }) {
  const safeValue = Math.max(
    0,
    Math.min(100, Number(value) || 0)
  );

  return (
    <div
      className="h-3 w-full overflow-hidden rounded-full bg-gray-100"
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-[#12B6AE] transition-all duration-500"
        style={{
          width: `${safeValue}%`,
        }}
      />
    </div>
  );
}

// ================================================
// MAIN COMPONENT
// ================================================

export default function StudentAttendancePage() {
  const router = useRouter();

  const [student, setStudent] = useState<Student | null>(null);

  const [statistics, setStatistics] =
    useState<AttendanceStatistics>({
      totalSessions: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      attended: 0,
      eligibleSessions: 0,
      attendanceRate: 0,
    });

  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // ==============================================
  // LOAD STUDENT ATTENDANCE
  // ==============================================

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/student/attendance",
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        router.replace("/student/login");
        return;
      }

      const result = await readResponse(response) as AttendanceResponse;

      setStudent(result.student);

      setStatistics(result.statistics);

      setRecords(result.records || []);

    } catch (err) {
      console.error("Student attendance loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve your attendance history."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  // ==============================================
  // FILTER ATTENDANCE RECORDS
  // ==============================================

  const filteredRecords = useMemo(() => {
    const query = search.toLowerCase().trim();

    return records.filter((record) => {
      const matchesSearch = [
        record.sessionTitle,
        record.cohortName,
        record.notes || "",
        formatDate(record.sessionDate),
      ].some((value) =>
        value.toLowerCase().includes(query)
      );

      const matchesStatus =
        statusFilter === "all" ||
        record.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  // ==============================================
  // OVERALL STATISTICS
  // ==============================================

  const attendancePercentage =
    `${Number(statistics.attendanceRate).toFixed(1)}%`;

  // ==============================================
  // PAGE DESIGN
  // ==============================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">

      <div className="mx-auto max-w-6xl">

        {/* NAVIGATION */}

        <Link
          href="/student/dashboard"
          className="mb-7 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Student Dashboard
        </Link>

        {/* HEADER */}

        <header className="mb-8 rounded-2xl bg-[#082C8B] p-7 text-white shadow-sm sm:p-9">

          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

            <div>

              <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
                MedCraft Telehealth Academy
              </p>

              <h1 className="mt-3 text-3xl font-extrabold">
                My Attendance
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100">
                Monitor your training attendance, review
                completed sessions and track your participation.
              </p>

              {student && (
                <div className="mt-5">

                  <p className="font-bold text-white">
                    {student.fullName}
                  </p>

                  <p className="mt-1 text-sm text-blue-100">
                    {student.programme}
                  </p>

                </div>
              )}

            </div>

            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white/10">
              <ClipboardList
                size={43}
                className="text-[#12B6AE]"
              />
            </div>

          </div>

        </header>

        {/* ERROR */}

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

            <AlertCircle
              size={19}
              className="shrink-0"
            />

            <p className="break-words">
              {error}
            </p>

          </div>
        )}

        {/* LOADING */}

        {loading ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">

            <RefreshCw
              className="mx-auto mb-4 animate-spin text-[#12B6AE]"
              size={35}
            />

            <p className="font-semibold text-gray-600">
              Loading your attendance history...
            </p>

          </div>
        ) : (
          <>

            {/* ATTENDANCE RATE */}

            <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">

              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">

                <div>

                  <p className="text-sm font-bold uppercase tracking-wider text-gray-500">
                    Overall Attendance Percentage
                  </p>

                  <h2 className="mt-3 text-5xl font-extrabold text-[#082C8B]">
                    {attendancePercentage}
                  </h2>

                  <p className="mt-3 text-sm text-gray-500">
                    {statistics.attended} attended out of{" "}
                    {statistics.eligibleSessions} eligible sessions.
                  </p>

                </div>

                <div className="w-full sm:max-w-sm">

                  <div className="mb-2 flex justify-between text-xs font-bold text-gray-500">
                    <span>Attendance Progress</span>
                    <span>{attendancePercentage}</span>
                  </div>

                  <ProgressBar
                    value={statistics.attendanceRate}
                  />

                  <p className="mt-3 text-xs leading-5 text-gray-400">
                    Late attendance counts as attended.
                    Excused sessions are excluded from the
                    percentage calculation.
                  </p>

                </div>

              </div>

            </section>

            {/* STATISTICS */}

            <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

              {[
                {
                  label: "Completed Sessions",
                  value: statistics.totalSessions,
                  icon: CalendarDays,
                  color: "text-[#082C8B]",
                },
                {
                  label: "Present",
                  value: statistics.present,
                  icon: CheckCircle2,
                  color: "text-green-700",
                },
                {
                  label: "Absent",
                  value: statistics.absent,
                  icon: XCircle,
                  color: "text-red-700",
                },
                {
                  label: "Late",
                  value: statistics.late,
                  icon: Clock,
                  color: "text-amber-700",
                },
                {
                  label: "Excused",
                  value: statistics.excused,
                  icon: AlertCircle,
                  color: "text-blue-700",
                },
                {
                  label: "Total Attended",
                  value: statistics.attended,
                  icon: GraduationCap,
                  color: "text-[#12B6AE]",
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                  >

                    <Icon
                      className={`mb-4 ${item.color}`}
                      size={28}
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

            {/* ATTENDANCE HISTORY */}

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

              <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                <div>

                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Attendance History
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    Your official completed training session records.
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() => exportAttendance(filteredRecords)}
                  disabled={filteredRecords.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download size={17} />
                  Download Report
                </button>

              </div>

              {/* SEARCH AND FILTER */}

              <div className="mb-6 grid gap-3 md:grid-cols-3">

                <div className="relative md:col-span-2">

                  <Search
                    className="absolute left-3 top-3.5 text-gray-400"
                    size={18}
                  />

                  <input
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search session or cohort..."
                    className="w-full rounded-xl border border-gray-300 p-3 pl-10 text-black outline-none focus:border-[#12B6AE]"
                  />

                </div>

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  className="rounded-xl border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="all">All Attendance Statuses</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="late">Late</option>
                  <option value="excused">Excused</option>
                </select>

              </div>

              {/* RECORDS */}

              {filteredRecords.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center">

                  <BookOpen
                    className="mx-auto mb-4 text-gray-400"
                    size={42}
                  />

                  <h3 className="font-bold text-gray-800">
                    {records.length === 0
                      ? "No attendance records available yet"
                      : "No matching attendance records"}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    {records.length === 0
                      ? "Your completed training session records will appear here once the academy records your attendance."
                      : "Try adjusting your search or attendance status filter."}
                  </p>

                </div>
              ) : (
                <div className="space-y-4">

                  {filteredRecords.map((record) => (
                    <article
                      key={record.id}
                      className="rounded-xl border border-gray-200 p-5 transition hover:border-[#12B6AE]"
                    >

                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

                        {/* SESSION DETAILS */}

                        <div className="min-w-0 flex-1">

                          <h3 className="text-lg font-bold text-[#082C8B]">
                            {record.sessionTitle}
                          </h3>

                          <div className="mt-3 space-y-2 text-sm text-gray-600">

                            <p className="flex items-center gap-2">
                              <CalendarDays
                                size={16}
                                className="text-[#12B6AE]"
                              />
                              {formatDate(record.sessionDate)}
                            </p>

                            <p className="flex items-center gap-2">
                              <Clock
                                size={16}
                                className="text-[#12B6AE]"
                              />
                              {formatTime(record.startTime)}
                              {" - "}
                              {formatTime(record.endTime)}
                            </p>

                            <p className="flex items-center gap-2">
                              <GraduationCap
                                size={16}
                                className="text-[#12B6AE]"
                              />
                              {record.cohortName}
                            </p>

                          </div>

                        </div>

                        {/* STATUS */}

                        <div
                          className={`inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs font-bold ${statusStyle(
                            record.status
                          )}`}
                        >
                          <StatusIcon status={record.status} />

                          {record.status.toUpperCase()}

                        </div>

                      </div>

                      {/* NOTES */}

                      {record.notes && (
                        <div className="mt-5 rounded-lg border border-gray-100 bg-[#F7FAFC] p-4">

                          <p className="text-xs font-bold uppercase text-gray-400">
                            Attendance Note
                          </p>

                          <p className="mt-2 text-sm leading-6 text-gray-600">
                            {record.notes}
                          </p>

                        </div>
                      )}

                    </article>
                  ))}

                </div>
              )}

              {/* RECORD COUNT */}

              <div className="mt-6 border-t border-gray-100 pt-5 text-center text-xs text-gray-500">
                Showing {filteredRecords.length} of {records.length} attendance records.
              </div>

            </section>

            {/* ATTENDANCE INFORMATION */}

            <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:p-6">

              <div className="flex items-start gap-3">

                <ShieldCheck
                  className="shrink-0 text-[#082C8B]"
                  size={25}
                />

                <div>

                  <h3 className="font-bold text-[#082C8B]">
                    Understanding Your Attendance
                  </h3>

                  <div className="mt-3 space-y-2 text-sm leading-6 text-gray-600">

                    <p>
                      <strong>Present:</strong> You attended the session.
                    </p>

                    <p>
                      <strong>Late:</strong> You attended but arrived late.
                    </p>

                    <p>
                      <strong>Absent:</strong> You did not attend the session.
                    </p>

                    <p>
                      <strong>Excused:</strong> Your absence was recorded as excused.
                    </p>

                    <p className="pt-2 text-xs text-gray-500">
                      Your attendance percentage is calculated
                      from present, late and absent records.
                      Excused records do not reduce your percentage.
                    </p>

                  </div>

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
            Student Attendance & Participation Portal
          </p>

        </footer>

      </div>
    </main>
  );
}
