
"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
  role: string;
  created_at: string | null;
};

type Cohort = {
  id: string;
  name: string;
};

const initialForm = {
  id: "",
  full_name: "",
  email: "",
  phone: "",
  programme: "Medical Virtual Assistant Bootcamp",
  cohort_id: "",
  payment_status: "Pending",
  enrollment_status: "Pending",
};

export default function StudentsPage() {
  const supabase = createClient();
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [cohortFilter, setCohortFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(initialForm);

  async function loadData() {
    setLoading(true);
    setError("");

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      router.push("/admin/login");
      return;
    }

    const [studentResult, cohortResult] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, phone, programme, cohort_id, payment_status, enrollment_status, role, created_at"
        )
        .eq("role", "student")
        .order("created_at", { ascending: false }),

      supabase
        .from("cohorts")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (studentResult.error) {
      setError(studentResult.error.message);
    } else {
      setStudents((studentResult.data ?? []) as Student[]);
    }

    if (cohortResult.error) {
      setError(
        (current) =>
          current || "Could not load cohorts: " + cohortResult.error.message
      );
    } else {
      setCohorts((cohortResult.data ?? []) as Cohort[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function openAddForm() {
    setEditingId(null);
    setForm(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(student: Student) {
    setEditingId(student.id);
    setForm({
      id: student.id,
      full_name: student.full_name ?? "",
      email: student.email ?? "",
      phone: student.phone ?? "",
      programme: student.programme ?? "",
      cohort_id: student.cohort_id ?? "",
      payment_status: student.payment_status ?? "Pending",
      enrollment_status: student.enrollment_status ?? "Pending",
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const studentData = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      programme: form.programme.trim() || null,
      cohort_id: form.cohort_id || null,
      payment_status: form.payment_status,
      enrollment_status: form.enrollment_status,
    };

    if (!studentData.full_name || !studentData.email) {
      setError("Please enter the student's name and email address.");
      setSaving(false);
      return;
    }

    let result;

    if (editingId) {
      result = await supabase
        .from("profiles")
        .update(studentData)
        .eq("id", editingId)
        .eq("role", "student");
    } else {
      if (!form.id.trim()) {
        setError("Please enter the student's Supabase Auth User ID.");
        setSaving(false);
        return;
      }

      result = await supabase.from("profiles").insert({
        id: form.id.trim(),
        ...studentData,
        role: "student",
      });
    }

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setSuccess(
      editingId
        ? "Student details updated successfully."
        : "Student profile added successfully."
    );

    setShowForm(false);
    setForm(initialForm);
    setEditingId(null);

    await loadData();
    setSaving(false);
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Delete the profile for ${student.full_name || student.email}? This does not delete their Supabase login account.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", student.id)
      .eq("role", "student");

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess("Student profile deleted successfully.");
    await loadData();
  }

  const filteredStudents = students.filter((student) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      (student.full_name ?? "").toLowerCase().includes(searchValue) ||
      (student.email ?? "").toLowerCase().includes(searchValue) ||
      (student.phone ?? "").toLowerCase().includes(searchValue);

    const matchesCohort =
      cohortFilter === "all" || student.cohort_id === cohortFilter;

    return matchesSearch && matchesCohort;
  });

  function getCohortName(cohortId: string | null) {
    if (!cohortId) return "Not assigned";
    return cohorts.find((cohort) => cohort.id === cohortId)?.name ?? "Unknown";
  }

  const paidCount = students.filter(
    (student) => student.payment_status === "Paid"
  ).length;

  const enrolledCount = students.filter(
    (student) => student.enrollment_status === "Enrolled"
  ).length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 sm:p-6 lg:p-8 text-gray-900">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <button
              onClick={() => router.push("/admin/dashboard")}
              className="mb-3 text-sm font-semibold text-[#082C8B] hover:underline"
            >
              ← Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-[#082C8B]">
              Student Management
            </h1>

            <p className="mt-2 text-sm text-gray-600">
              Manage student profiles, cohorts, payments and enrollment.
            </p>
          </div>

          <button
            onClick={openAddForm}
            className="rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-[#061f65]"
          >
            + Add Student
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Students</p>
            <p className="mt-2 text-3xl font-bold text-[#082C8B]">
              {students.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Payment Completed</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {paidCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Enrolled Students</p>
            <p className="mt-2 text-3xl font-bold text-[#12B6AE]">
              {enrolledCount}
            </p>
          </div>
        </div>

        {showForm && (
          <section className="mb-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#082C8B]">
                {editingId ? "Edit Student" : "Add Student Profile"}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                className="text-sm font-semibold text-gray-500 hover:text-red-600"
              >
                Close ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {!editingId && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Supabase Auth User ID *
                  </label>
                  <input
                    type="text"
                    value={form.id}
                    onChange={(e) =>
                      setForm({ ...form, id: e.target.value })
                    }
                    placeholder="Enter the existing Auth user's UUID"
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    This must be the ID of an existing user in Supabase Authentication.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Student Name *
                  </label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                    placeholder="Enter full name"
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="student@example.com"
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="Enter phone number"
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Programme
                  </label>
                  <input
                    type="text"
                    value={form.programme}
                    onChange={(e) =>
                      setForm({ ...form, programme: e.target.value })
                    }
                    placeholder="Enter programme"
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Cohort
                  </label>
                  <select
                    value={form.cohort_id}
                    onChange={(e) =>
                      setForm({ ...form, cohort_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  >
                    <option value="">Not assigned</option>
                    {cohorts.map((cohort) => (
                      <option key={cohort.id} value={cohort.id}>
                        {cohort.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Payment Status
                  </label>
                  <select
                    value={form.payment_status}
                    onChange={(e) =>
                      setForm({ ...form, payment_status: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-800">
                    Enrollment Status
                  </label>
                  <select
                    value={form.enrollment_status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        enrollment_status: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Enrolled">Enrolled</option>
                    <option value="Completed">Completed</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#12B6AE] px-6 py-3 font-semibold text-white hover:bg-[#0e9992] disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Student"
                    : "Save Student Profile"}
              </button>
            </form>
          </section>
        )}

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name, email or phone..."
              className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
            />

            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Cohorts</option>
              {cohorts.map((cohort) => (
                <option key={cohort.id} value={cohort.id}>
                  {cohort.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading students...
            </p>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-semibold text-gray-700">
                No students found.
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Student profiles will appear here once they are registered.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b bg-gray-50 text-gray-600">
                    <th className="px-4 py-4 font-semibold">Student</th>
                    <th className="px-4 py-4 font-semibold">Programme</th>
                    <th className="px-4 py-4 font-semibold">Cohort</th>
                    <th className="px-4 py-4 font-semibold">Payment</th>
                    <th className="px-4 py-4 font-semibold">Enrollment</th>
                    <th className="px-4 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="border-b last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-gray-900">
                          {student.full_name || "Unnamed Student"}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {student.email}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {student.phone}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {student.programme || "Not specified"}
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {getCohortName(student.cohort_id)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            student.payment_status === "Paid"
                              ? "bg-green-100 text-green-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {student.payment_status || "Pending"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                          {student.enrollment_status || "Pending"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex gap-3">
                          <button
                            onClick={() => openEditForm(student)}
                            className="font-semibold text-[#082C8B] hover:underline"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => deleteStudent(student)}
                            className="font-semibold text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-5 text-xs text-gray-500">
            Showing {filteredStudents.length} of {students.length} student profiles.
          </p>
        </section>
      </div>
    </main>
  );
}
