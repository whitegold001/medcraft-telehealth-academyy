
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Users, Search, CheckCircle, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  cohort_id: string | null;
};

type Cohort = {
  id: string;
  name: string;
  status: string;
};

export default function EnrollmentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    const [studentResult, cohortResult] = await Promise.all([
      supabase
        .from("students")
        .select("id, full_name, email, phone, cohort_id")
        .order("full_name"),

      supabase
        .from("cohorts")
        .select("id, name, status")
        .order("name"),
    ]);

    if (studentResult.error) {
      setError("Unable to load students: " + studentResult.error.message);
      setLoading(false);
      return;
    }

    if (cohortResult.error) {
      setError("Unable to load cohorts: " + cohortResult.error.message);
      setLoading(false);
      return;
    }

    setStudents(studentResult.data || []);
    setCohorts(cohortResult.data || []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function assignCohort(
    student: Student,
    cohortId: string
  ) {
    setSavingId(student.id);
    setMessage("");
    setError("");

    const selectedCohort = cohorts.find(
      (cohort) => cohort.id === cohortId
    );

    // Update the students table
    const { error: studentError } = await supabase
      .from("students")
      .update({
        cohort_id: cohortId || null,
      })
      .eq("id", student.id);

    if (studentError) {
      setError("Student assignment failed: " + studentError.message);
      setSavingId(null);
      return;
    }

    // Synchronize the student's profile when one exists
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        cohort_id: cohortId || null,
      })
      .eq("id", student.id);

    if (profileError) {
      setError(
        "Student cohort was updated, but profile synchronization failed: " +
        profileError.message
      );
      await loadData();
      setSavingId(null);
      return;
    }

    setStudents((previous) =>
      previous.map((item) =>
        item.id === student.id
          ? { ...item, cohort_id: cohortId || null }
          : item
      )
    );

    setMessage(
      cohortId
        ? `${student.full_name} assigned to ${selectedCohort?.name || "cohort"} successfully.`
        : `${student.full_name} removed from their cohort successfully.`
    );

    setSavingId(null);
  }

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        student.full_name.toLowerCase().includes(search.toLowerCase()) ||
        student.email.toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        filter === "all" ||
        (filter === "assigned" && !!student.cohort_id) ||
        (filter === "unassigned" && !student.cohort_id) ||
        student.cohort_id === filter;

      return matchesSearch && matchesFilter;
    });
  }, [students, search, filter]);

  const assignedCount = students.filter(
    (student) => student.cohort_id
  ).length;

  const unassignedCount = students.length - assignedCount;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Student Enrolment Management
          </h1>

          <p className="mt-2 text-gray-600">
            Manage student records and assign students to their appropriate training cohorts.
          </p>
        </header>

        {message && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle size={18} />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-3">

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <Users className="mb-3 text-[#082C8B]" size={28} />
            <p className="text-sm text-gray-500">Total Students</p>
            <h2 className="mt-1 text-3xl font-bold text-[#082C8B]">
              {students.length}
            </h2>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <CheckCircle className="mb-3 text-[#12B6AE]" size={28} />
            <p className="text-sm text-gray-500">Assigned Students</p>
            <h2 className="mt-1 text-3xl font-bold text-teal-700">
              {assignedCount}
            </h2>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mb-3 text-orange-500" size={28} />
            <p className="text-sm text-gray-500">Unassigned Students</p>
            <h2 className="mt-1 text-3xl font-bold text-orange-600">
              {unassignedCount}
            </h2>
          </div>

        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                Student Cohort Assignments
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Select a cohort beside each student to assign or change their cohort.
              </p>
            </div>

            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2">

            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or email"
                className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-4 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Students</option>
              <option value="assigned">Assigned Students</option>
              <option value="unassigned">Unassigned Students</option>

              {cohorts.map((cohort) => (
                <option key={cohort.id} value={cohort.id}>
                  {cohort.name}
                </option>
              ))}
            </select>

          </div>

          {loading ? (
            <div className="py-12 text-center text-gray-500">
              Loading student records...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center text-gray-500">
              No students found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] border-collapse text-left">

                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-sm text-gray-600">
                    <th className="p-4">Student</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Assigned Cohort</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => {
                    const assignedCohort = cohorts.find(
                      (cohort) => cohort.id === student.cohort_id
                    );

                    return (
                      <tr
                        key={student.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="p-4 font-semibold text-gray-900">
                          {student.full_name}
                        </td>

                        <td className="p-4 text-sm text-gray-600">
                          {student.email}
                        </td>

                        <td className="p-4 text-sm text-gray-600">
                          {student.phone || "Not provided"}
                        </td>

                        <td className="p-4">
                          <select
                            value={student.cohort_id || ""}
                            disabled={savingId === student.id}
                            onChange={(e) =>
                              assignCohort(student, e.target.value)
                            }
                            className="w-full min-w-[190px] rounded-lg border border-gray-300 bg-white p-2 text-sm text-black outline-none focus:border-[#12B6AE] disabled:opacity-50"
                          >
                            <option value="">Not assigned</option>

                            {cohorts.map((cohort) => (
                              <option
                                key={cohort.id}
                                value={cohort.id}
                              >
                                {cohort.name}
                              </option>
                            ))}
                          </select>

                          {savingId === student.id && (
                            <p className="mt-1 text-xs text-teal-700">
                              Saving...
                            </p>
                          )}
                        </td>

                        <td className="p-4">
                          {assignedCohort ? (
                            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                              Assigned
                            </span>
                          ) : (
                            <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                              Unassigned
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

              </table>
            </div>
          )}

          <div className="mt-5 border-t border-gray-100 pt-4 text-sm text-gray-500">
            Showing {filteredStudents.length} of {students.length} students.
          </div>

        </section>

      </div>
    </main>
  );
}
