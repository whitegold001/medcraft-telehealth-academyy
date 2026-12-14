
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  profile_photo_url: string | null;
  course_id: string | null;
  cohort: string | null;
  enrollment_status: string | null;
  payment_status: string | null;
  enrollment_date: string | null;
  notes: string | null;
  created_at: string;
};

type Course = {
  id: string;
  title: string;
};

export default function StudentProfilePage() {
  const supabase = createClient();
  const params = useParams();
  const studentId = params.id as string;

  const [student, setStudent] = useState<Student | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    profile_photo_url: "",
    course_id: "",
    cohort: "",
    enrollment_status: "active",
    payment_status: "pending",
    enrollment_date: "",
    notes: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (studentId) loadProfile();
  }, [studentId]);

  async function loadProfile() {
    setLoading(true);
    setMessage("");

    const [studentResult, courseResult] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .eq("id", studentId)
        .single(),

      supabase
        .from("courses")
        .select("id, title")
        .order("title"),
    ]);

    if (studentResult.error) {
      setMessage("Unable to load student: " + studentResult.error.message);
      setLoading(false);
      return;
    }

    if (courseResult.error) {
      setMessage("Unable to load courses: " + courseResult.error.message);
    }

    const data = studentResult.data as Student;
    setStudent(data);
    setCourses(courseResult.data || []);

    setForm({
      full_name: data.full_name || "",
      email: data.email || "",
      phone: data.phone || "",
      profile_photo_url: data.profile_photo_url || "",
      course_id: data.course_id || "",
      cohort: data.cohort || "",
      enrollment_status: data.enrollment_status || "active",
      payment_status: data.payment_status || "pending",
      enrollment_date: data.enrollment_date
        ? data.enrollment_date.substring(0, 10)
        : "",
      notes: data.notes || "",
    });

    setLoading(false);
  }

  function updateField(name: string, value: string) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function saveChanges(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("students")
      .update({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        profile_photo_url: form.profile_photo_url.trim() || null,
        course_id: form.course_id || null,
        cohort: form.cohort.trim() || null,
        enrollment_status: form.enrollment_status,
        payment_status: form.payment_status,
        enrollment_date: form.enrollment_date || null,
        notes: form.notes.trim() || null,
      })
      .eq("id", studentId);

    if (error) {
      setMessage("Unable to update student: " + error.message);
    } else {
      setMessage("Student profile updated successfully.");
      await loadProfile();
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-8 text-gray-900">
        Loading student profile...
      </main>
    );
  }

  if (!student) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-8 text-gray-900">
        <p className="mb-4">{message || "Student not found."}</p>
        <Link href="/admin/students" className="text-[#082C8B] underline">
          Back to Students
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-4xl">

        <Link
          href="/admin/students"
          className="mb-6 inline-block font-semibold text-[#082C8B] hover:underline"
        >
          ← Back to Students
        </Link>

        <header className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-5">

            {form.profile_photo_url ? (
              <img
                src={form.profile_photo_url}
                alt={student.full_name}
                className="h-20 w-20 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#082C8B] text-3xl font-bold text-white">
                {student.full_name.charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-[#12B6AE]">
                Student Profile
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#082C8B]">
                {student.full_name}
              </h1>
              <p className="mt-1 text-gray-600">{student.email}</p>
            </div>

          </div>
        </header>

        {message && (
          <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 text-sm">
            {message}
          </div>
        )}

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">

          <h2 className="mb-6 text-xl font-bold text-[#082C8B]">
            Edit Student Information
          </h2>

          <form onSubmit={saveChanges} className="space-y-5">

            <div className="grid gap-5 sm:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Full Name
                </label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => updateField("full_name", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Phone Number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Profile Photo URL
                </label>
                <input
                  type="url"
                  value={form.profile_photo_url}
                  onChange={(e) => updateField("profile_photo_url", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Course
                </label>
                <select
                  value={form.course_id}
                  onChange={(e) => updateField("course_id", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                >
                  <option value="">Not assigned</option>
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
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Enrolment Status
                </label>
                <select
                  value={form.enrollment_status}
                  onChange={(e) => updateField("enrollment_status", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Payment Status
                </label>
                <select
                  value={form.payment_status}
                  onChange={(e) => updateField("payment_status", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partially Paid</option>
                  <option value="unpaid">Unpaid</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Enrolment Date
                </label>
                <input
                  type="date"
                  value={form.enrollment_date}
                  onChange={(e) => updateField("enrollment_date", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
              </div>

            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Additional Notes
              </label>
              <textarea
                rows={4}
                value={form.notes}
                onChange={(e) => updateField("notes", e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#082C8B] px-7 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {saving ? "Saving Changes..." : "Save Changes"}
            </button>

          </form>
        </section>

        <p className="mt-5 text-sm text-gray-500">
          Student registered: {new Date(student.created_at).toLocaleDateString()}
        </p>

      </div>
    </main>
  );
}
