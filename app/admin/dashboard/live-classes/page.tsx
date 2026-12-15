
"use client";

import { useCallback, useEffect, useState } from "react";

type Cohort = {
  id: string;
  name: string;
};

type LiveClass = {
  id: string;
  cohort_id: string;
  title: string;
  description: string | null;
  zoom_meeting_id: string | null;
  join_url: string;
  start_at: string;
  duration_minutes: number;
  timezone: string;
  status: "scheduled" | "completed" | "cancelled";
};

type FormData = {
  id: string;
  cohort_id: string;
  title: string;
  description: string;
  start_at: string;
  duration_minutes: number;
  timezone: string;
  join_url: string;
};

const emptyForm: FormData = {
  id: "",
  cohort_id: "",
  title: "",
  description: "",
  start_at: "",
  duration_minutes: 60,
  timezone: "Africa/Lagos",
  join_url: "",
};

export default function AdminLiveClassesPage() {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/live-classes", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load live classes.");
      }

      setClasses(result.classes || []);
      setCohorts(result.cohorts || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function updateField(
    field: keyof FormData,
    value: string | number
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function startEditing(item: LiveClass) {
    setForm({
      id: item.id,
      cohort_id: item.cohort_id,
      title: item.title,
      description: item.description || "",
      start_at: new Date(item.start_at)
        .toISOString()
        .slice(0, 16),
      duration_minutes: item.duration_minutes,
      timezone: item.timezone || "Africa/Lagos",
      join_url: item.join_url,
    });

    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function resetForm() {
    setForm(emptyForm);
    setShowForm(false);
  }

  async function saveClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const editing = Boolean(form.id);

      const response = await fetch("/api/admin/live-classes", {
        method: editing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(editing ? { id: form.id } : {}),
          cohort_id: form.cohort_id,
          title: form.title.trim(),
          description: form.description.trim(),
          start_at: new Date(form.start_at).toISOString(),
          duration_minutes: Number(form.duration_minutes),
          timezone: form.timezone,
          join_url: form.join_url.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save class.");
      }

      setSuccess(
        editing
          ? "Live class successfully updated."
          : "Live class successfully scheduled."
      );

      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save class."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(
    item: LiveClass,
    status: "completed" | "cancelled"
  ) {
    const confirmed = window.confirm(
      status === "cancelled"
        ? "Are you sure you want to cancel this class?"
        : "Mark this class as completed?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/live-classes", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: item.id,
          status,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update class.");
      }

      setSuccess("Class status updated successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Update failed."
      );
    }
  }

  async function deleteClass(item: LiveClass) {
    const confirmed = window.confirm(
      "Permanently delete this class? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      const response = await fetch("/api/admin/live-classes", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: item.id }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete class.");
      }

      setSuccess("Class deleted successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Delete failed."
      );
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Lagos",
    }).format(new Date(value));
  }

  const scheduled = classes.filter(
    (item) => item.status === "scheduled"
  );

  const completed = classes.filter(
    (item) => item.status === "completed"
  );

  const cancelled = classes.filter(
    (item) => item.status === "cancelled"
  );

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-sm font-semibold text-[#12B6AE]">
              MEDCRAFT TELEHEALTH ACADEMY
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-[#082C8B]">
              Live Classes Management
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Schedule and manage your Zoom training sessions.
            </p>
          </div>

          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="rounded-xl bg-[#082C8B] px-6 py-3 font-semibold text-white transition hover:bg-[#12B6AE]"
          >
            + Schedule New Class
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total Classes", value: classes.length },
            { label: "Scheduled", value: scheduled.length },
            { label: "Completed", value: completed.length },
            { label: "Cancelled", value: cancelled.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
            >
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-3 text-3xl font-bold text-[#082C8B]">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {showForm && (
          <section className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#082C8B]">
                {form.id ? "Edit Live Class" : "Schedule New Live Class"}
              </h2>

              <button
                onClick={resetForm}
                className="text-sm font-semibold text-slate-500 hover:text-red-600"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveClass} className="grid gap-5 md:grid-cols-2">

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Class Title
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="e.g. Introduction to Medical Scribing"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Student Cohort
                </label>
                <select
                  required
                  value={form.cohort_id}
                  onChange={(e) => updateField("cohort_id", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#12B6AE]"
                >
                  <option value="">Select cohort</option>
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Class Duration (minutes)
                </label>
                <input
                  required
                  type="number"
                  min="15"
                  max="1440"
                  value={form.duration_minutes}
                  onChange={(e) =>
                    updateField("duration_minutes", Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Class Date and Time
                </label>
                <input
                  required
                  type="datetime-local"
                  value={form.start_at}
                  onChange={(e) => updateField("start_at", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Timezone
                </label>
                <select
                  value={form.timezone}
                  onChange={(e) => updateField("timezone", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#12B6AE]"
                >
                  <option value="Africa/Lagos">Africa/Lagos (WAT)</option>
                  <option value="UTC">UTC</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="America/New_York">America/New_York</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Enter class details..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Zoom Meeting Link
                </label>
                <input
                  type="url"
                  value={form.join_url}
                  onChange={(e) => updateField("join_url", e.target.value)}
                  placeholder="https://zoom.us/j/..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#12B6AE]"
                />
                <p className="mt-2 text-xs text-slate-500">
                  Leave blank when creating a new class if your API is
                  configured to generate Zoom meetings automatically.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 md:col-span-2">
                <button
                  disabled={saving}
                  type="submit"
                  className="rounded-xl bg-[#082C8B] px-7 py-3 font-semibold text-white transition hover:bg-[#12B6AE] disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : form.id
                      ? "Save Changes"
                      : "Schedule Class"}
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 px-7 py-3 font-semibold text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-6">
            <h2 className="text-xl font-bold text-[#082C8B]">
              All Live Classes
            </h2>

            <button
              onClick={loadData}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-500">
              Loading live classes...
            </div>
          ) : classes.length === 0 ? (
            <div className="p-12 text-center">
              <p className="font-semibold text-slate-700">
                No live classes yet.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Schedule your first Zoom training session.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {classes.map((item) => {
                const cohort = cohorts.find(
                  (c) => c.id === item.cohort_id
                );

                return (
                  <article
                    key={item.id}
                    className="p-6 transition hover:bg-slate-50"
                  >
                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-3">
                          <h3 className="text-lg font-bold text-[#082C8B]">
                            {item.title}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              item.status === "scheduled"
                                ? "bg-blue-50 text-blue-700"
                                : item.status === "completed"
                                  ? "bg-green-50 text-green-700"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {item.status.toUpperCase()}
                          </span>
                        </div>

                        <p className="text-sm text-slate-500">
                          Cohort: {cohort?.name || "Unknown cohort"}
                        </p>

                        <p className="mt-2 text-sm text-slate-600">
                          {formatDate(item.start_at)}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          Duration: {item.duration_minutes} minutes
                        </p>

                        {item.zoom_meeting_id && (
                          <p className="mt-1 text-xs text-slate-400">
                            Zoom ID: {item.zoom_meeting_id}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {item.status === "scheduled" && (
                          <>
                            <button
                              onClick={() => startEditing(item)}
                              className="rounded-lg border border-[#082C8B] px-4 py-2 text-sm font-semibold text-[#082C8B] hover:bg-blue-50"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => changeStatus(item, "completed")}
                              className="rounded-lg bg-green-50 px-4 py-2 text-sm font-semibold text-green-700 hover:bg-green-100"
                            >
                              Complete
                            </button>

                            <button
                              onClick={() => changeStatus(item, "cancelled")}
                              className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                            >
                              Cancel
                            </button>
                          </>
                        )}

                        {item.join_url && (
                          <a
                            href={item.join_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-[#12B6AE] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d9c95]"
                          >
                            Open Zoom
                          </a>
                        )}

                        <button
                          onClick={() => deleteClass(item)}
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}