
"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  CalendarDays,
  Users,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  RefreshCw,
  Plus,
  Save,
  ShieldCheck,
  GraduationCap,
} from "lucide-react";

// ================================================
// TYPES
// ================================================

type Cohort = {
  id: string;
  name: string;
};

type AttendanceSession = {
  id: string;
  cohort_id: string;
  title: string;
  session_date: string;
  start_time: string | null;
  end_time: string | null;
  notes: string | null;
  status: "scheduled" | "completed" | "cancelled";
  created_at: string;
};

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  cohort_id: string;
};

type AttendanceStatus =
  | "unmarked"
  | "present"
  | "absent"
  | "late"
  | "excused";

type AttendanceRecord = {
  id: string;
  student_id: string;
  status: Exclude<AttendanceStatus, "unmarked">;
  notes: string | null;
};

type FormState = {
  cohortId: string;
  title: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  notes: string;
};

// ================================================
// LOCAL DATE HELPER
// Avoids UTC and timezone date shifts.
// ================================================

function getLocalDateInputValue(): string {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ================================================
// INITIAL FORM
// ================================================
function createInitialForm(): FormState {
  return {
    cohortId: "",
    title: "",
    sessionDate: "",
    startTime: "",
    endTime: "",
    notes: "",
  };
}

// ================================================
// API RESPONSE HELPER
// ================================================

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok) {
    throw new Error(
      result.error || "The request could not be completed."
    );
  }

  return result;
}

// ================================================
// DATE FORMATTER
// ================================================

function formatDate(value: string | null) {
  if (!value) return "Not specified";

  const date = new Date(
    `${value.slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "Not specified";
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
// SESSION STATUS STYLING
// ================================================

function statusStyle(status: string) {
  switch (status) {
    case "completed":
      return "bg-green-100 text-green-700";

    case "cancelled":
      return "bg-red-100 text-red-700";

    default:
      return "bg-blue-100 text-blue-700";
  }
}

// ================================================
// ATTENDANCE STATUS STYLING
// ================================================

function attendanceStyle(status: string) {
  switch (status) {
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

// ================================================
// MAIN COMPONENT
// ================================================

export default function AdminAttendancePage() {
  const router = useRouter();

  // DATA

  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  // ATTENDANCE

  const [attendance, setAttendance] = useState<
    Record<string, AttendanceStatus>
  >({});

  const [attendanceNotes, setAttendanceNotes] = useState<
    Record<string, string>
  >({});

  // SELECTION

  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [search, setSearch] = useState("");

  // FORM STATE
  // setForm is declared here, inside the component.

  const [form, setForm] = useState<FormState>(
    () => createInitialForm()
  );
// ================================================
// INITIALIZE LOCAL DATE AFTER BROWSER MOUNT
// ================================================

useEffect(() => {
  setForm((previous) => ({
    ...previous,
    sessionDate: getLocalDateInputValue(),
  }));
}, []);
  // LOADING STATES

  const [loading, setLoading] = useState(true);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // MESSAGES

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ==============================================
  // LOAD COHORTS AND SESSIONS
  // ==============================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/attendance",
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

      const result = await readResponse(response);

      setCohorts(result.cohorts || []);
      setSessions(result.sessions || []);

    } catch (err) {
      console.error("Attendance loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load attendance data."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ==============================================
  // LOAD STUDENTS FOR SELECTED SESSION
  // ==============================================

  async function loadSessionDetails(sessionId: string) {
    setLoadingRegister(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/attendance?sessionId=${encodeURIComponent(
          sessionId
        )}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await readResponse(response);

      const loadedStudents =
        result.students as Student[];

      const loadedRecords =
        result.records as AttendanceRecord[];

      setStudents(loadedStudents);

      const attendanceMap: Record<
        string,
        AttendanceStatus
      > = {};

      const notesMap: Record<string, string> = {};

      // Initially leave every student unmarked.

      for (const student of loadedStudents) {
        attendanceMap[student.id] = "unmarked";
        notesMap[student.id] = "";
      }

      // Apply previously saved records.

      for (const record of loadedRecords) {
        attendanceMap[record.student_id] = record.status;
        notesMap[record.student_id] = record.notes || "";
      }

      setAttendance(attendanceMap);
      setAttendanceNotes(notesMap);
      setSelectedSessionId(sessionId);

    } catch (err) {
      console.error("Attendance register error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load attendance register."
      );
    } finally {
      setLoadingRegister(false);
    }
  }

  // ==============================================
  // CREATE ATTENDANCE SESSION
  // ==============================================

  async function createSession(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.cohortId ||
      !form.title.trim() ||
      !form.sessionDate
    ) {
      setError(
        "Select a cohort and provide a session title and date."
      );
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/admin/attendance",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            action: "create_session",
            cohortId: form.cohortId,
            title: form.title.trim(),
            sessionDate: form.sessionDate,
            startTime: form.startTime,
            endTime: form.endTime,
            notes: form.notes.trim(),
          }),
        }
      );

      const result = await readResponse(response);

      setSuccess(
        "Attendance session created successfully."
      );

      // Reset form INSIDE the component.
setForm({
  ...createInitialForm(),
  sessionDate: getLocalDateInputValue(),
});

      setShowForm(false);

      await loadData();

      // Automatically open the new attendance register.

      if (result.session?.id) {
        await loadSessionDetails(result.session.id);
      }

    } catch (err) {
      console.error("Session creation error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create attendance session."
      );
    } finally {
      setSaving(false);
    }
  }

  // ==============================================
  // UPDATE ATTENDANCE STATUS
  // ==============================================

  function updateAttendance(
    studentId: string,
    status: AttendanceStatus
  ) {
    setAttendance((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  }

  // ==============================================
  // MARK ALL STUDENTS
  // ==============================================

  function markAll(status: "present" | "absent") {
    const updated: Record<string, AttendanceStatus> = {};

    for (const student of students) {
      updated[student.id] = status;
    }

    setAttendance((previous) => ({
      ...previous,
      ...updated,
    }));
  }

  // ==============================================
  // ATTENDANCE STATISTICS
  // ==============================================

  const attendanceStats = useMemo(() => {
    const values = students.map(
      (student) =>
        attendance[student.id] || "unmarked"
    );

    return {
      total: students.length,

      present: values.filter(
        (value) => value === "present"
      ).length,

      absent: values.filter(
        (value) => value === "absent"
      ).length,

      late: values.filter(
        (value) => value === "late"
      ).length,

      excused: values.filter(
        (value) => value === "excused"
      ).length,

      unmarked: values.filter(
        (value) => value === "unmarked"
      ).length,
    };
  }, [students, attendance]);

  // ==============================================
  // SAVE ATTENDANCE
  // ==============================================

  async function saveAttendance(
    completeSession: boolean
  ) {
    setError("");
    setSuccess("");

    if (!selectedSessionId) {
      setError("Select an attendance session.");
      return;
    }

    if (students.length === 0) {
      setError("There are no students in this cohort.");
      return;
    }

    if (
      completeSession &&
      attendanceStats.unmarked > 0
    ) {
      setError(
        `${attendanceStats.unmarked} student(s) remain unmarked. Mark everyone before completing the session.`
      );
      return;
    }

    if (completeSession) {
      const confirmed = window.confirm(
        "Complete this attendance session? Every student must have an attendance status."
      );

      if (!confirmed) return;
    }

    setSaving(true);

    try {
      const records = students
        .filter(
          (student) =>
            attendance[student.id] !== "unmarked"
        )
        .map((student) => ({
          studentId: student.id,
          status: attendance[student.id],
          notes: attendanceNotes[student.id] || "",
        }));

      const response = await fetch(
        "/api/admin/attendance",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            action: "save_attendance",
            sessionId: selectedSessionId,
            records,
            completeSession,
          }),
        }
      );

      const result = await readResponse(response);

      setSuccess(
        result.message || "Attendance saved successfully."
      );

      await loadData();

      await loadSessionDetails(selectedSessionId);

    } catch (err) {
      console.error("Attendance saving error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save attendance."
      );
    } finally {
      setSaving(false);
    }
  }

  // ==============================================
  // FILTER SESSIONS
  // ==============================================

  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      const cohortName =
        cohorts.find(
          (cohort) => cohort.id === session.cohort_id
        )?.name || "";

      const query = search.toLowerCase().trim();

      return (
        session.title.toLowerCase().includes(query) ||
        cohortName.toLowerCase().includes(query)
      );
    });
  }, [sessions, cohorts, search]);

  // ==============================================
  // SELECTED SESSION DETAILS
  // ==============================================

  const selectedSession = sessions.find(
    (session) => session.id === selectedSessionId
  );

  const selectedCohortName =
    cohorts.find(
      (cohort) =>
        cohort.id === selectedSession?.cohort_id
    )?.name || "Unknown cohort";

  const completedSessions = sessions.filter(
    (session) => session.status === "completed"
  ).length;

  const scheduledSessions = sessions.filter(
    (session) => session.status === "scheduled"
  ).length;

  // ==============================================
  // PAGE DESIGN
  // ==============================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">

      <div className="mx-auto max-w-7xl">

        {/* NAVIGATION */}

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        {/* HEADER */}

        <header className="mb-8">

          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Attendance Management
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Create cohort sessions, monitor attendance,
            track participation and maintain student records.
          </p>

        </header>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

            <AlertCircle
              size={19}
              className="shrink-0"
            />

            <p className="break-words">
              {error}
            </p>

          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">

            <CheckCircle2
              size={19}
              className="shrink-0"
            />

            <p className="break-words">
              {success}
            </p>

          </div>
        )}

        {/* OVERVIEW CARDS */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {[
            {
              label: "Total Sessions",
              value: sessions.length,
              icon: CalendarDays,
            },
            {
              label: "Completed Sessions",
              value: completedSessions,
              icon: CheckCircle2,
            },
            {
              label: "Scheduled Sessions",
              value: scheduledSessions,
              icon: Clock,
            },
            {
              label: "Available Cohorts",
              value: cohorts.length,
              icon: Users,
            },
          ].map((item) => {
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

        {/* ACTION BUTTONS */}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

          <button
            type="button"
            onClick={() => {
              setShowForm((previous) => !previous);
              setError("");
              setSuccess("");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-bold text-white transition hover:bg-[#12B6AE]"
          >
            <Plus size={19} />

            {showForm
              ? "Close Form"
              : "Create Attendance Session"}
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 font-bold text-[#082C8B] disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />

            Refresh
          </button>

        </div>

        {/* CREATE SESSION FORM */}

        {showForm && (
          <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-7">

            <h2 className="mb-2 text-xl font-bold text-[#082C8B]">
              Create New Session
            </h2>

            <p className="mb-6 text-sm text-gray-500">
              Create a class, practical session, workshop or
              other cohort activity.
            </p>

            <form
              onSubmit={createSession}
              className="grid gap-5 md:grid-cols-2"
            >

              {/* COHORT */}

              <div className="md:col-span-2">

                <label className="mb-2 block text-sm font-bold">
                  Select Cohort *
                </label>

                <select
                  required
                  value={form.cohortId}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      cohortId: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="">
                    Choose cohort
                  </option>

                  {cohorts.map((cohort) => (
                    <option
                      key={cohort.id}
                      value={cohort.id}
                    >
                      {cohort.name}
                    </option>
                  ))}
                </select>

                {cohorts.length === 0 && (
                  <p className="mt-2 text-sm text-amber-700">
                    No cohorts exist yet. Create a cohort before
                    scheduling attendance sessions.
                  </p>
                )}

              </div>

              {/* SESSION TITLE */}

              <div className="md:col-span-2">

                <label className="mb-2 block text-sm font-bold">
                  Session Title *
                </label>

                <input
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Live Telehealth Practical Training"
                  className="w-full rounded-xl border border-gray-300 p-3 text-black"
                />

              </div>

              {/* SESSION DATE */}

              <div>

                <label className="mb-2 block text-sm font-bold">
                  Session Date *
                </label>

                <input
                  required
                  type="date"
                  value={form.sessionDate}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      sessionDate: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-300 p-3 text-black"
                />

              </div>

              {/* START TIME */}

              <div>

                <label className="mb-2 block text-sm font-bold">
                  Start Time
                </label>

                <input
                  type="time"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      startTime: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-300 p-3 text-black"
                />

              </div>

              {/* END TIME */}

              <div>

                <label className="mb-2 block text-sm font-bold">
                  End Time
                </label>

                <input
                  type="time"
                  value={form.endTime}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      endTime: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-300 p-3 text-black"
                />

              </div>

              {/* NOTES */}

              <div className="md:col-span-2">

                <label className="mb-2 block text-sm font-bold">
                  Session Notes
                </label>

                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.notes}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Additional session information..."
                  className="w-full rounded-xl border border-gray-300 p-3 text-black"
                />

              </div>

              {/* SUBMIT */}

              <div className="md:col-span-2">

                <button
                  type="submit"
                  disabled={saving || cohorts.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-4 font-bold text-white transition hover:bg-[#0E9E97] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw
                        size={18}
                        className="animate-spin"
                      />
                      Creating Session...
                    </>
                  ) : (
                    <>
                      <CalendarDays size={18} />
                      Create Session
                    </>
                  )}
                </button>

              </div>

            </form>

          </section>
        )}

        {/* ATTENDANCE REGISTER */}

        {selectedSession && (
          <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

            {/* REGISTER HEADER */}

            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">

              <div>

                <p className="text-xs font-bold uppercase tracking-wider text-[#12B6AE]">
                  Attendance Register
                </p>

                <h2 className="mt-2 text-xl font-extrabold text-[#082C8B]">
                  {selectedSession.title}
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  {selectedCohortName} ·{" "}
                  {formatDate(selectedSession.session_date)}
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  {formatTime(selectedSession.start_time)}
                  {" - "}
                  {formatTime(selectedSession.end_time)}
                </p>

              </div>

              <span
                className={`rounded-full px-3 py-2 text-xs font-bold ${statusStyle(
                  selectedSession.status
                )}`}
              >
                {selectedSession.status.toUpperCase()}
              </span>

            </div>

            {/* ATTENDANCE TOTALS */}

            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">

              {[
                {
                  label: "Total",
                  value: attendanceStats.total,
                  color: "text-[#082C8B]",
                },
                {
                  label: "Present",
                  value: attendanceStats.present,
                  color: "text-green-700",
                },
                {
                  label: "Absent",
                  value: attendanceStats.absent,
                  color: "text-red-700",
                },
                {
                  label: "Late",
                  value: attendanceStats.late,
                  color: "text-amber-700",
                },
                {
                  label: "Unmarked",
                  value: attendanceStats.unmarked,
                  color: "text-gray-600",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#F7FAFC] p-3"
                >

                  <p className="text-xs text-gray-500">
                    {item.label}
                  </p>

                  <p
                    className={`mt-2 text-2xl font-extrabold ${item.color}`}
                  >
                    {item.value}
                  </p>

                </div>
              ))}

            </div>

            {/* QUICK MARKING */}

            <div className="mb-5 flex flex-wrap gap-3">

              <button
                type="button"
                onClick={() => markAll("present")}
                disabled={
                  students.length === 0 ||
                  selectedSession.status === "cancelled"
                }
                className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm font-bold text-green-700 disabled:opacity-40"
              >
                <CheckCircle2 size={16} />
                Mark All Present
              </button>

              <button
                type="button"
                onClick={() => markAll("absent")}
                disabled={
                  students.length === 0 ||
                  selectedSession.status === "cancelled"
                }
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-40"
              >
                <XCircle size={16} />
                Mark All Absent
              </button>

            </div>

            {/* STUDENT REGISTER */}

            {loadingRegister ? (
              <div className="py-12 text-center">

                <RefreshCw
                  className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                  size={30}
                />

                Loading student register...

              </div>
            ) : students.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">

                <Users
                  className="mx-auto mb-3 text-gray-400"
                  size={38}
                />

                <p className="font-bold text-gray-700">
                  No students found in this cohort.
                </p>

              </div>
            ) : (
              <div className="space-y-3">

                {students.map((student, index) => {
                  const currentStatus =
                    attendance[student.id] || "unmarked";

                  return (
                    <article
                      key={student.id}
                      className="rounded-xl border border-gray-200 p-4"
                    >

                      <div className="grid items-center gap-4 sm:grid-cols-[50px_1fr_190px]">

                        {/* NUMBER */}

                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 font-extrabold text-[#082C8B]">
                          {index + 1}
                        </div>

                        {/* STUDENT DETAILS */}

                        <div className="min-w-0">

                          <p className="font-bold text-gray-800">
                            {student.full_name || "Unnamed student"}
                          </p>

                          <p className="mt-1 break-all text-xs text-gray-500">
                            {student.email || "Email not available"}
                          </p>

                          <span
                            className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-bold ${attendanceStyle(
                              currentStatus
                            )}`}
                          >
                            {currentStatus.toUpperCase()}
                          </span>

                        </div>

                        {/* STATUS SELECTOR */}

                        <div>

                          <label
                            htmlFor={`attendance-${student.id}`}
                            className="mb-2 block text-xs font-bold text-gray-600"
                          >
                            Attendance Status
                          </label>

                          <select
                            id={`attendance-${student.id}`}
                            value={currentStatus}
                            disabled={
                              selectedSession.status === "cancelled"
                            }
                            onChange={(event) =>
                              updateAttendance(
                                student.id,
                                event.target.value as AttendanceStatus
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-black disabled:bg-gray-100"
                          >

                            <option value="unmarked">
                              Not marked
                            </option>

                            <option value="present">
                              Present
                            </option>

                            <option value="absent">
                              Absent
                            </option>

                            <option value="late">
                              Late
                            </option>

                            <option value="excused">
                              Excused
                            </option>

                          </select>

                        </div>

                      </div>

                      {/* INDIVIDUAL NOTES */}

                      <div className="mt-3">

                        <input
                          type="text"
                          maxLength={1000}
                          disabled={
                            selectedSession.status === "cancelled"
                          }
                          value={attendanceNotes[student.id] || ""}
                          onChange={(event) =>
                            setAttendanceNotes((previous) => ({
                              ...previous,
                              [student.id]: event.target.value,
                            }))
                          }
                          placeholder="Optional attendance note..."
                          className="w-full rounded-lg border border-gray-200 p-2.5 text-xs text-black disabled:bg-gray-100"
                        />

                      </div>

                    </article>
                  );
                })}

              </div>
            )}

            {/* SAVE BUTTONS */}

            {selectedSession.status !== "cancelled" && (
              <div className="mt-7 flex flex-col gap-3 border-t border-gray-100 pt-6 sm:flex-row">

                <button
                  type="button"
                  onClick={() => void saveAttendance(false)}
                  disabled={saving || loadingRegister}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 font-bold text-[#082C8B] hover:bg-gray-50 disabled:opacity-50"
                >

                  {saving ? (
                    <RefreshCw
                      size={18}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={18} />
                  )}

                  Save Attendance Draft

                </button>

                <button
                  type="button"
                  onClick={() => void saveAttendance(true)}
                  disabled={
                    saving ||
                    loadingRegister ||
                    attendanceStats.unmarked > 0 ||
                    students.length === 0
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-bold text-white hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-40"
                >

                  {saving ? (
                    <RefreshCw
                      size={18}
                      className="animate-spin"
                    />
                  ) : (
                    <ClipboardCheck size={18} />
                  )}

                  Complete Attendance

                </button>

              </div>
            )}

            {selectedSession.status === "completed" && (
              <p className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                This session has been completed. You can still
                correct individual attendance records and save
                updated records.
              </p>
            )}

          </section>
        )}

        {/* SESSION HISTORY */}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

          <div className="mb-6 flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
              <CalendarDays
                className="text-[#12B6AE]"
                size={25}
              />
            </div>

            <div>

              <h2 className="text-xl font-bold text-[#082C8B]">
                Attendance Sessions
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Select a session to open its attendance register.
              </p>

            </div>

          </div>

          {/* SEARCH */}

          <div className="mb-5">

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search session title or cohort..."
              className="w-full rounded-xl border border-gray-300 p-3 text-black outline-none focus:border-[#12B6AE]"
            />

          </div>

          {/* SESSIONS */}

          {loading ? (
            <div className="py-12 text-center">

              <RefreshCw
                className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                size={30}
              />

              Loading sessions...

            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center">

              <CalendarDays
                size={40}
                className="mx-auto mb-3 text-gray-400"
              />

              <p className="font-bold text-gray-700">
                No attendance sessions found.
              </p>

              <p className="mt-2 text-sm text-gray-500">
                Create your first cohort attendance session.
              </p>

            </div>
          ) : (
            <div className="space-y-3">

              {filteredSessions.map((session) => {
                const cohortName =
                  cohorts.find(
                    (cohort) =>
                      cohort.id === session.cohort_id
                  )?.name || "Unknown cohort";

                const selected =
                  selectedSessionId === session.id;

                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() =>
                      void loadSessionDetails(session.id)
                    }
                    className={`w-full rounded-xl border p-5 text-left transition hover:border-[#12B6AE] hover:bg-[#F7FAFC] ${
                      selected
                        ? "border-[#12B6AE] bg-teal-50"
                        : "border-gray-200 bg-white"
                    }`}
                  >

                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                      <div>

                        <h3 className="font-bold text-[#082C8B]">
                          {session.title}
                        </h3>

                        <p className="mt-2 text-sm text-gray-600">
                          {cohortName}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatDate(session.session_date)}
                          {" · "}
                          {formatTime(session.start_time)}
                        </p>

                      </div>

                      <div className="flex items-center justify-between gap-4">

                        <span
                          className={`rounded-full px-3 py-2 text-xs font-bold ${statusStyle(
                            session.status
                          )}`}
                        >
                          {session.status.toUpperCase()}
                        </span>

                        <span className="text-sm font-bold text-[#082C8B]">
                          Open Register
                        </span>

                      </div>

                    </div>

                  </button>
                );
              })}

            </div>
          )}

        </section>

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
            Student Attendance & Participation Management
          </p>

        </footer>

      </div>
    </main>
  );
}
