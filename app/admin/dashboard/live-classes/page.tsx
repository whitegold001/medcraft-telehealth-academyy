
"use client";

import StartZoomHostButton from "@/components/admin/StartZoomHostButton";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Video,
  Plus,
  RefreshCw,
  CalendarDays,
  Clock,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  X,
  ShieldCheck,
  Pencil,
  Trash2,
  BookOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Cohort = {
  id: string;
  name: string;
};

type LiveClass = {
  id: string;
  title: string;
  description: string | null;
  cohort_id: string;
  course_id?: string | null;
  zoom_meeting_id?: string | null;
  join_url?: string | null;
  scheduled_at?: string | null;
  start_time?: string | null;
  duration_minutes?: number | null;
  timezone?: string | null;
  status: string;
};

type ApiResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  liveClasses?: LiveClass[];
  liveClass?: LiveClass;
  cohorts?: Cohort[];
};

const initialForm = {
  title: "",
  description: "",
  cohortId: "",
  courseId: "",
  startTime: "",
  duration: "60",
};

function normalizeStatus(value: unknown) {
  return String(value || "scheduled").trim().toLowerCase();
}

function getClassDate(item: LiveClass) {
  return item.start_time || item.scheduled_at || null;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Date to be confirmed";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(date);
}

function getStatusAppearance(status: string) {
  switch (normalizeStatus(status)) {
    case "live":
      return {
        label: "LIVE NOW",
        className: "bg-red-100 text-red-700 ring-red-200",
        dot: "bg-red-500",
      };

    case "completed":
      return {
        label: "COMPLETED",
        className: "bg-slate-100 text-slate-600 ring-slate-200",
        dot: "bg-slate-400",
      };

    case "cancelled":
      return {
        label: "CANCELLED",
        className: "bg-rose-100 text-rose-700 ring-rose-200",
        dot: "bg-rose-500",
      };

    default:
      return {
        label: "SCHEDULED",
        className: "bg-emerald-100 text-emerald-700 ring-emerald-200",
        dot: "bg-emerald-500",
      };
  }
}

async function readApiResponse(response: Response): Promise<ApiResponse> {
  const result = (await response.json().catch(() => ({}))) as ApiResponse;

  if (!response.ok || !result.success) {
    throw new Error(result.error || "Unable to complete the request.");
  }

  return result;
}

export default function AdminLiveClassesPage() {
  const supabase = useMemo(() => createClient(), []);

  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingClass, setEditingClass] = useState<LiveClass | null>(null);
  const [deletingClassId, setDeletingClassId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [currentYear, setCurrentYear] = useState(2026);

  // LOAD LIVE CLASSES AND COHORTS THROUGH THE ADMIN API

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/live-classes", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      if (response.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      const result = await readApiResponse(response);

      setClasses(
        (result.liveClasses || []).filter(
          (item) =>
            !["cancelled", "archived"].includes(normalizeStatus(item.status))
        )
      );

      setCohorts(result.cohorts || []);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load live classes."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
    void loadData();
  }, [loadData]);

  // CONVERT DATE FOR THE EDIT FORM

  function toDateTimeLocal(value: string | null | undefined) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const localDate = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 16);
  }

  // EDIT CLASS

  function beginEdit(item: LiveClass) {
    if (normalizeStatus(item.status) !== "scheduled") {
      setError("Only scheduled classes can be edited.");
      return;
    }

    setError("");
    setSuccess("");
    setEditingClass(item);

    setForm({
      title: item.title || "",
      description: item.description || "",
      cohortId: item.cohort_id || "",
      courseId: item.course_id || "",
      startTime: toDateTimeLocal(getClassDate(item)),
      duration: String(item.duration_minutes || 60),
    });

    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditingClass(null);
    setForm(initialForm);
    setError("");
  }

  // CREATE OR UPDATE CLASS

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.title.trim() || !form.cohortId || !form.startTime) {
      setError("Please provide the class title, cohort and date/time.");
      return;
    }

    const selectedCohort = cohorts.find(
      (cohort) => cohort.id === form.cohortId
    );

    if (!selectedCohort) {
      setError("Please select a valid existing cohort.");
      return;
    }

    const date = new Date(form.startTime);

    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      setError("Choose a future class date and time.");
      return;
    }

    const duration = Number(form.duration);

    if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
      setError("Choose a class duration between 15 minutes and 24 hours.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        cohortId: form.cohortId,
        courseId: form.courseId.trim() || null,
        startTime: date.toISOString(),
        duration,
      };

      let response: Response;

      if (editingClass) {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          window.location.assign("/admin/login");
          return;
        }

        response = await fetch(
          `/api/admin/live-classes/${encodeURIComponent(editingClass.id)}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            cache: "no-store",
            body: JSON.stringify(payload),
          }
        );
      } else {
        response = await fetch("/api/admin/live-classes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify(payload),
        });
      }

      const result = await readApiResponse(response);

      setSuccess(
        editingClass
          ? "Scheduled class and Zoom meeting updated successfully."
          : "Zoom meeting created and saved successfully."
      );

      setForm(initialForm);
      setEditingClass(null);
      setShowForm(false);

      await loadData();

      if (result.liveClass?.id) {
        console.info("MedCraft live class saved:", result.liveClass.id);
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save the Zoom class."
      );
    } finally {
      setSaving(false);
    }
  }

  // DELETE SCHEDULED CLASS

  async function deleteScheduledClass(item: LiveClass) {
    if (normalizeStatus(item.status) !== "scheduled") {
      setError("Only scheduled classes can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${item.title}"? This will delete its scheduled Zoom meeting and remove student access.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingClassId(item.id);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/live-classes/${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      await readApiResponse(response);

      setSuccess(`"${item.title}" was deleted successfully.`);
      await loadData();

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete the class."
      );
    } finally {
      setDeletingClassId(null);
    }
  }

  // ARCHIVE COMPLETED CLASS

  async function archiveCompletedClass(item: LiveClass) {
    if (normalizeStatus(item.status) !== "completed") {
      setError("Only completed classes can be archived.");
      return;
    }

    const confirmed = window.confirm(
      `Remove "${item.title}" from the active Live Classes list? Its learning resources should remain available to eligible students.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingClassId(item.id);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/live-classes/${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result = await readApiResponse(response);

      setSuccess(result.message || `"${item.title}" was archived.`);
      await loadData();

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to archive the class."
      );
    } finally {
      setDeletingClassId(null);
    }
  }

  // SORT CLASSES

  const sortedClasses = useMemo(() => {
    const priority: Record<string, number> = {
      live: 0,
      scheduled: 1,
      completed: 2,
      cancelled: 3,
    };

    return [...classes].sort((a, b) => {
      const difference =
        (priority[normalizeStatus(a.status)] ?? 4) -
        (priority[normalizeStatus(b.status)] ?? 4);

      if (difference !== 0) return difference;

      return String(getClassDate(a) || "").localeCompare(
        String(getClassDate(b) || "")
      );
    });
  }, [classes]);

  const liveCount = classes.filter(
    (item) => normalizeStatus(item.status) === "live"
  ).length;

  const scheduledCount = classes.filter(
    (item) => normalizeStatus(item.status) === "scheduled"
  ).length;

  const completedCount = classes.filter(
    (item) => normalizeStatus(item.status) === "completed"
  ).length;

  function getCohortName(cohortId: string) {
    return (
      cohorts.find((cohort) => cohort.id === cohortId)?.name ||
      "Assigned cohort"
    );
  }

  // PAGE

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} />
          Admin Dashboard
        </Link>

        <header className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">
              MedCraft Telehealth Academy
            </p>

            <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">
              Live Class Management
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Schedule Zoom classes, assign existing cohorts and manage
              instructor hosting. Students in the selected cohort receive
              access through their MedCraft portal.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  closeForm();
                } else {
                  setEditingClass(null);
                  setForm(initialForm);
                  setShowForm(true);
                  setError("");
                  setSuccess("");
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#061F69]"
            >
              {showForm ? <X size={18} /> : <Plus size={18} />}
              {showForm ? "Close Form" : "Schedule Live Class"}
            </button>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* STATISTICS */}

        <section className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Scheduled Classes</p>
              <CalendarDays className="text-[#12B6AE]" size={21} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {loading ? "—" : scheduledCount}
            </p>
          </div>

          <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Currently Live</p>
              <Video className="text-red-500" size={21} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-red-600">
              {loading ? "—" : liveCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Completed Classes</p>
              <CheckCircle2 className="text-emerald-600" size={21} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {loading ? "—" : completedCount}
            </p>
          </div>
        </section>

        {/* SCHEDULE FORM */}

        {showForm && (
          <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                  <Video size={22} />
                </div>

                <div>
                  <h2 className="text-xl font-extrabold text-[#082C8B]">
                    {editingClass
                      ? "Edit Scheduled Zoom Class"
                      : "Schedule a New Zoom Class"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Select an existing cohort for this class.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={createClass} className="grid gap-5 p-6 md:grid-cols-2">

              <div className="md:col-span-2">
                <label htmlFor="class-title" className="mb-2 block text-sm font-bold text-slate-700">
                  Class Title *
                </label>

                <input
                  id="class-title"
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Medical Virtual Assistant Training"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="class-description" className="mb-2 block text-sm font-bold text-slate-700">
                  Class Description
                </label>

                <textarea
                  id="class-description"
                  rows={3}
                  maxLength={3000}
                  value={form.description}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  placeholder="What will students learn in this class?"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              {/* EXISTING COHORT SELECTOR */}

              <div>
                <label htmlFor="class-cohort" className="mb-2 block text-sm font-bold text-slate-700">
                  Select Existing Cohort *
                </label>

                <select
                  id="class-cohort"
                  required
                  value={form.cohortId}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      cohortId: event.target.value,
                    }))
                  }
                  disabled={loading || cohorts.length === 0}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100"
                >
                  <option value="">
                    {loading
                      ? "Loading cohorts..."
                      : cohorts.length === 0
                        ? "No cohorts available"
                        : "Choose an existing cohort"}
                  </option>

                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>

                {cohorts.length === 0 && !loading && (
                  <p className="mt-2 text-xs text-amber-700">
                    No cohorts were returned. Check that cohorts exist and
                    that your administrator has access to them.
                  </p>
                )}

                {cohorts.length > 0 && (
                  <p className="mt-2 text-xs text-emerald-700">
                    {cohorts.length} existing cohort(s) available.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="class-course" className="mb-2 block text-sm font-bold text-slate-700">
                  Course ID (Optional)
                </label>

                <input
                  id="class-course"
                  value={form.courseId}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      courseId: event.target.value,
                    }))
                  }
                  placeholder="Optional course UUID"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label htmlFor="class-start-time" className="mb-2 block text-sm font-bold text-slate-700">
                  Class Date and Time *
                </label>

                <input
                  id="class-start-time"
                  required
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      startTime: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"
                />

                <p className="mt-1 text-xs text-slate-400">
                  Class times are displayed in Africa/Lagos.
                </p>
              </div>

              <div>
                <label htmlFor="class-duration" className="mb-2 block text-sm font-bold text-slate-700">
                  Duration *
                </label>

                <select
                  id="class-duration"
                  value={form.duration}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      duration: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#12B6AE]"
                >
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="90">1 hour 30 minutes</option>
                  <option value="120">2 hours</option>
                  <option value="180">3 hours</option>
                </select>
              </div>

              <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 md:col-span-2">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={20} className="mt-0.5 shrink-0 text-[#12B6AE]" />

                  <div>
                    <p className="text-sm font-bold text-teal-900">
                      Cohort-based student access
                    </p>

                    <p className="mt-1 text-sm leading-6 text-teal-800">
                      Students in the selected cohort can access the shared
                      Zoom joining link through their MedCraft portal.
                      The host link remains administrator-only.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 md:col-span-2 md:flex-row md:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-6 py-3.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || cohorts.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-7 py-3.5 text-sm font-bold text-white hover:bg-[#061F69] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw size={17} className="animate-spin" />
                      {editingClass ? "Saving Changes..." : "Creating Zoom Meeting..."}
                    </>
                  ) : (
                    <>
                      {editingClass ? <CheckCircle2 size={18} /> : <Video size={18} />}
                      {editingClass ? "Save Class Changes" : "Create Zoom Live Class"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* CLASS LIST */}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                Zoom Classes
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage scheduled, live and completed classes.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#082C8B]">
              {classes.length} {classes.length === 1 ? "class" : "classes"}
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <RefreshCw size={30} className="mb-3 animate-spin text-[#12B6AE]" />
              <p className="text-sm font-semibold text-slate-600">
                Loading live classes...
              </p>
            </div>
          ) : classes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#082C8B]">
                <Video size={28} />
              </div>

              <h3 className="font-bold text-slate-800">
                No live classes scheduled yet
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Create your first Zoom class and assign it to an existing cohort.
              </p>

              <button
                type="button"
                onClick={() => {
                  setForm(initialForm);
                  setShowForm(true);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-[#061F69]"
              >
                <Plus size={17} />
                Schedule First Class
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedClasses.map((item) => {
                const status = normalizeStatus(item.status);
                const appearance = getStatusAppearance(status);
                const cohortName = getCohortName(item.cohort_id);
                const canHost = !["completed", "cancelled"].includes(status);

                return (
                  <article
                    key={item.id}
                    className={`overflow-hidden rounded-2xl border bg-white ${
                      status === "live"
                        ? "border-red-200 shadow-sm"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-extrabold ring-1 ring-inset ${appearance.className}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${appearance.dot} ${status === "live" ? "animate-pulse" : ""}`} />
                            {appearance.label}
                          </span>

                          {status === "live" && (
                            <span className="text-xs font-semibold text-red-600">
                              Instructor is currently hosting
                            </span>
                          )}
                        </div>

                        <h3 className="break-words text-lg font-extrabold text-[#082C8B] sm:text-xl">
                          {item.title}
                        </h3>

                        {item.description && (
                          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                            {item.description}
                          </p>
                        )}

                        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          <div className="flex items-start gap-2.5">
                            <div className="rounded-lg bg-blue-50 p-2 text-[#082C8B]">
                              <CalendarDays size={17} />
                            </div>

                            <div>
                              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Date and time
                              </p>

                              <p className="mt-1 text-sm font-semibold text-slate-700">
                                {formatDate(getClassDate(item))}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2.5">
                            <div className="rounded-lg bg-teal-50 p-2 text-[#12B6AE]">
                              <Clock size={17} />
                            </div>

                            <div>
                              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Duration
                              </p>

                              <p className="mt-1 text-sm font-semibold text-slate-700">
                                {item.duration_minutes || 60} minutes
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2.5">
                            <div className="rounded-lg bg-purple-50 p-2 text-purple-700">
                              <GraduationCap size={17} />
                            </div>

                            <div>
                              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                Assigned cohort
                              </p>

                              <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                                {cohortName}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="w-full shrink-0 lg:w-60">
                        {canHost ? (
                          <StartZoomHostButton classId={item.id} />
                        ) : (
                          <div className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3.5 text-sm font-bold text-slate-500">
                            <CheckCircle2 size={17} />
                            {status === "completed" ? "Class Completed" : "Class Cancelled"}
                          </div>
                        )}

                        <Link
                          href={`/admin/live-classes/${item.id}/resources`}
                          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#12B6AE] bg-teal-50 px-4 py-3 text-sm font-extrabold text-[#087F79] hover:bg-teal-100"
                        >
                          <BookOpen size={17} />
                          Manage Class Resources
                        </Link>

                        {status === "scheduled" && (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => beginEdit(item)}
                              disabled={saving || deletingClassId === item.id}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50 disabled:opacity-50"
                            >
                              <Pencil size={15} />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => void deleteScheduledClass(item)}
                              disabled={saving || deletingClassId === item.id}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              {deletingClassId === item.id ? (
                                <RefreshCw size={15} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                              {deletingClassId === item.id ? "Deleting" : "Delete"}
                            </button>
                          </div>
                        )}

                        {status === "completed" && (
                          <button
                            type="button"
                            onClick={() => void archiveCompletedClass(item)}
                            disabled={saving || deletingClassId === item.id}
                            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {deletingClassId === item.id ? (
                              <RefreshCw size={15} className="animate-spin" />
                            ) : (
                              <Trash2 size={15} />
                            )}
                            {deletingClassId === item.id ? "Removing..." : "Remove Completed Class"}
                          </button>
                        )}
                      </div>
                    </div>

                    {status === "live" && (
                      <div className="border-t border-red-100 bg-red-50 px-5 py-3 sm:px-6">
                        <p className="flex items-center gap-2 text-xs font-semibold text-red-700">
                          <Video size={15} />
                          Students in {cohortName} can access their shared Zoom joining link through their MedCraft portal.
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="mt-8 border-t border-slate-200 py-6 text-center">
          <p className="text-sm font-bold text-[#082C8B]">
            MedCraft Telehealth Academy
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Bridging Skills to Virtual Healthcare
          </p>

          <p className="mt-2 text-xs text-slate-400">
            © {currentYear} MedCraft Telehealth Academy. All rights reserved.
          </p>
        </footer>
      </div>
    </main>
  );
}
