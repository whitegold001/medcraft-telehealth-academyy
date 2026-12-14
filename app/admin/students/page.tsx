
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  X,
  Users,
  UserCheck,
  Clock,
  CreditCard,
  ArrowLeft,
  Download,
  Eye,
  Loader2,
  GraduationCap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  profile_photo_url: string | null;
  course_id: string | null;
  cohort: string | null;
  cohort_id: string | null;
  enrollment_status: string | null;
  payment_status: string | null;
  enrollment_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at?: string;
};

type Course = {
  id: string;
  title: string;
};

const initialForm = {
  full_name: "",
  email: "",
  phone: "",
  profile_photo_url: "",
  course_id: "",
  cohort: "",
  enrollment_status: "pending",
  payment_status: "pending",
  enrollment_date: "",
  notes: "",
};

export default function StudentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState(initialForm);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError("");

    const [studentResult, courseResult] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("courses")
        .select("id, title")
        .order("title"),
    ]);

    if (studentResult.error) {
      setError("Unable to load students: " + studentResult.error.message);
      setLoading(false);
      return;
    }

    if (courseResult.error) {
      setError("Unable to load courses: " + courseResult.error.message);
      setLoading(false);
      return;
    }

    setStudents((studentResult.data || []) as Student[]);
    setCourses((courseResult.data || []) as Course[]);

    setLoading(false);
  }

  function updateField(field: string, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openNewForm() {
    setEditingId(null);
    setForm({ ...initialForm });
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function editStudent(student: Student) {
    setEditingId(student.id);

    setForm({
      full_name: student.full_name || "",
      email: student.email || "",
      phone: student.phone || "",
      profile_photo_url: student.profile_photo_url || "",
      course_id: student.course_id || "",
      cohort: student.cohort || "",
      enrollment_status: student.enrollment_status || "pending",
      payment_status: student.payment_status || "pending",
      enrollment_date: student.enrollment_date
        ? student.enrollment_date.slice(0, 10)
        : "",
      notes: student.notes || "",
    });

    setMessage("");
    setError("");
    setShowForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...initialForm });
  }

  async function saveStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.full_name.trim() || !form.email.trim()) {
      setError("Student name and email are required.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const studentData = {
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      profile_photo_url: form.profile_photo_url.trim() || null,
      course_id: form.course_id || null,
      cohort: form.cohort.trim() || null,
      enrollment_status: form.enrollment_status,
      payment_status: form.payment_status,
      enrollment_date: form.enrollment_date || null,
      notes: form.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase
          .from("students")
          .update(studentData)
          .eq("id", editingId)
      : await supabase
          .from("students")
          .insert(studentData);

    if (result.error) {
      setError("Unable to save student: " + result.error.message);
      setSaving(false);
      return;
    }

    setMessage(
      editingId
        ? "Student information updated successfully."
        : "Student registered successfully."
    );

    closeForm();
    await loadData();
    setSaving(false);
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Delete ${student.full_name}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(student.id);
    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id);

    if (deleteError) {
      setError("Unable to delete student: " + deleteError.message);
    } else {
      setMessage("Student deleted successfully.");
      setSelectedStudent(null);
      await loadData();
    }

    setDeletingId(null);
  }

  const filteredStudents = useMemo(() => {
    const term = search.toLowerCase().trim();

    return students.filter((student) => {
      const matchesSearch =
        !term ||
        student.full_name.toLowerCase().includes(term) ||
        student.email.toLowerCase().includes(term) ||
        (student.phone || "").toLowerCase().includes(term) ||
        (student.cohort || "").toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" ||
        student.enrollment_status === statusFilter;

      const matchesPayment =
        paymentFilter === "all" ||
        student.payment_status === paymentFilter;

      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [students, search, statusFilter, paymentFilter]);

  const stats = {
    total: students.length,
    active: students.filter(
      (s) => s.enrollment_status?.toLowerCase() === "active"
    ).length,
    pending: students.filter(
      (s) => s.enrollment_status?.toLowerCase() === "pending"
    ).length,
    paid: students.filter(
      (s) => s.payment_status?.toLowerCase() === "paid"
    ).length,
  };

  function courseName(courseId: string | null) {
    return courses.find((course) => course.id === courseId)?.title || "Not assigned";
  }

  function exportCSV() {
    const headers = [
      "Full Name",
      "Email",
      "Phone",
      "Course",
      "Cohort",
      "Enrollment Status",
      "Payment Status",
      "Enrollment Date",
    ];

    const rows = filteredStudents.map((student) => [
      student.full_name,
      student.email,
      student.phone || "",
      courseName(student.course_id),
      student.cohort || "",
      student.enrollment_status || "",
      student.payment_status || "",
      student.enrollment_date || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "medcraft-students.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  function statusBadge(status: string | null) {
    const value = status?.toLowerCase() || "pending";

    const styles: Record<string, string> = {
      active: "bg-green-100 text-green-700",
      completed: "bg-blue-100 text-blue-700",
      pending: "bg-amber-100 text-amber-700",
      suspended: "bg-red-100 text-red-700",
      cancelled: "bg-red-100 text-red-700",
    };

    return (
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          styles[value] || "bg-slate-100 text-slate-600"
        }`}
      >
        {value}
      </span>
    );
  }

  function paymentBadge(status: string | null) {
    const value = status?.toLowerCase() || "pending";

    return (
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          value === "paid"
            ? "bg-green-100 text-green-700"
            : value === "partial"
              ? "bg-blue-100 text-blue-700"
              : value === "unpaid"
                ? "bg-red-100 text-red-700"
                : "bg-amber-100 text-amber-700"
        }`}
      >
        {value}
      </span>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:underline"
          >
            <ArrowLeft size={18} />
            Back to Dashboard
          </Link>

          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-bold tracking-wider text-[#12B6AE]">
              MEDCRAFT ADMINISTRATION
            </p>

            <h1 className="text-2xl font-bold text-[#082C8B] sm:text-3xl">
              Student Management
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage student registrations, courses, cohorts and payments.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50"
            >
              <Download size={17} />
              Export CSV
            </button>

            <button
              onClick={openNewForm}
              className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900"
            >
              <Plus size={18} />
              Add Student
            </button>
          </div>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Total Students",
              value: stats.total,
              icon: Users,
              color: "text-blue-700 bg-blue-50",
            },
            {
              title: "Active Students",
              value: stats.active,
              icon: UserCheck,
              color: "text-green-700 bg-green-50",
            },
            {
              title: "Pending Enrolments",
              value: stats.pending,
              icon: Clock,
              color: "text-amber-700 bg-amber-50",
            },
            {
              title: "Paid Students",
              value: stats.paid,
              icon: CreditCard,
              color: "text-teal-700 bg-teal-50",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">{item.title}</p>
                    <h2 className="mt-2 text-3xl font-bold text-slate-800">
                      {item.value}
                    </h2>
                  </div>

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.color}`}
                  >
                    <Icon size={23} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {showForm && (
          <form
            onSubmit={saveStudent}
            className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  {editingId ? "Edit Student" : "Register New Student"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the student's information below.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Student Full Name *
                </label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => updateField("full_name", e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Phone Number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="Enter phone number"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Profile Photo URL
                </label>
                <input
                  type="url"
                  value={form.profile_photo_url}
                  onChange={(e) =>
                    updateField("profile_photo_url", e.target.value)
                  }
                  placeholder="https://example.com/photo.jpg"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Training Programme
                </label>
                <select
                  value={form.course_id}
                  onChange={(e) => updateField("course_id", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                >
                  <option value="">Select Programme</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Cohort
                </label>
                <input
                  value={form.cohort}
                  onChange={(e) => updateField("cohort", e.target.value)}
                  placeholder="e.g. November 2026 Cohort"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Enrollment Status
                </label>
                <select
                  value={form.enrollment_status}
                  onChange={(e) =>
                    updateField("enrollment_status", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                >
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="suspended">Suspended</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Payment Status
                </label>
                <select
                  value={form.payment_status}
                  onChange={(e) =>
                    updateField("payment_status", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partial</option>
                  <option value="unpaid">Unpaid</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Enrollment Date
                </label>
                <input
                  type="date"
                  value={form.enrollment_date}
                  onChange={(e) =>
                    updateField("enrollment_date", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Administrative Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => updateField("notes", e.target.value)}
                  placeholder="Add internal notes about this student..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                {saving && <Loader2 size={17} className="animate-spin" />}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Student"
                    : "Register Student"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-300 px-6 py-3 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mb-5 rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative">
              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone or cohort..."
                className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-black"
            >
              <option value="all">All Enrollment Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="suspended">Suspended</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-black"
            >
              <option value="all">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="font-bold text-[#082C8B]">
                Registered Students
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Showing {filteredStudents.length} of {students.length} students
              </p>
            </div>

            <button
              onClick={loadData}
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              title="Refresh students"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center py-16">
              <Loader2 className="mb-3 animate-spin text-[#12B6AE]" size={30} />
              <p className="text-sm text-slate-500">Loading students...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-16 text-center">
              <Users className="mx-auto mb-3 text-slate-300" size={45} />
              <h3 className="font-bold text-slate-700">
                No students found
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Add a student or adjust your search filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Programme</th>
                    <th className="px-5 py-4">Cohort</th>
                    <th className="px-5 py-4">Enrollment</th>
                    <th className="px-5 py-4">Payment</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {student.profile_photo_url ? (
                            <img
                              src={student.profile_photo_url}
                              alt={student.full_name}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 font-bold text-[#082C8B]">
                              {student.full_name.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div>
                            <p className="font-semibold text-slate-800">
                              {student.full_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {student.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {courseName(student.course_id)}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {student.cohort || "Not assigned"}
                      </td>

                      <td className="px-5 py-4">
                        {statusBadge(student.enrollment_status)}
                      </td>

                      <td className="px-5 py-4">
                        {paymentBadge(student.payment_status)}
                      </td>

                      <td className="px-5 py-4 text-slate-500">
                        {student.enrollment_date
                          ? new Date(student.enrollment_date).toLocaleDateString()
                          : "Not recorded"}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelectedStudent(student)}
                            title="View student"
                            className="rounded-lg border border-slate-200 p-2 text-blue-700 hover:bg-blue-50"
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            onClick={() => editStudent(student)}
                            title="Edit student"
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit size={16} />
                          </button>

                          <button
                            onClick={() => deleteStudent(student)}
                            disabled={deletingId === student.id}
                            title="Delete student"
                            className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingId === student.id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selectedStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <div className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Student Profile
                </h2>

                <button
                  onClick={() => setSelectedStudent(null)}
                  className="rounded-lg p-2 hover:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mb-6 flex flex-col items-center">
                {selectedStudent.profile_photo_url ? (
                  <img
                    src={selectedStudent.profile_photo_url}
                    alt={selectedStudent.full_name}
                    className="mb-3 h-24 w-24 rounded-full object-cover"
                  />
                ) : (
                  <div className="mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-blue-50 text-3xl font-bold text-[#082C8B]">
                    {selectedStudent.full_name.charAt(0).toUpperCase()}
                  </div>
                )}

                <h3 className="text-xl font-bold text-slate-800">
                  {selectedStudent.full_name}
                </h3>

                <p className="text-sm text-slate-500">
                  {selectedStudent.email}
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-semibold">
                    {selectedStudent.phone || "Not provided"}
                  </span>
                </div>

                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Programme</span>
                  <span className="text-right font-semibold">
                    {courseName(selectedStudent.course_id)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Cohort</span>
                  <span className="font-semibold">
                    {selectedStudent.cohort || "Not assigned"}
                  </span>
                </div>

                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Enrollment</span>
                  {statusBadge(selectedStudent.enrollment_status)}
                </div>

                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Payment</span>
                  {paymentBadge(selectedStudent.payment_status)}
                </div>

                <div className="flex justify-between gap-4 border-b pb-3">
                  <span className="text-slate-500">Enrollment Date</span>
                  <span className="font-semibold">
                    {selectedStudent.enrollment_date
                      ? new Date(selectedStudent.enrollment_date).toLocaleDateString()
                      : "Not recorded"}
                  </span>
                </div>

                <div>
                  <p className="mb-2 text-slate-500">Administrative Notes</p>
                  <p className="rounded-lg bg-slate-50 p-3 text-slate-700">
                    {selectedStudent.notes || "No notes recorded."}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  editStudent(selectedStudent);
                  setSelectedStudent(null);
                }}
                className="mt-6 w-full rounded-lg bg-[#082C8B] py-3 font-semibold text-white hover:bg-blue-900"
              >
                Edit Student Information
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
