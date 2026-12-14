
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  course_id?: string | null;
  cohort?: string | null;
  cohort_id?: string | null;
  enrollment_status?: string | null;
  payment_status?: string | null;
  enrollment_date?: string | null;
};

type Cohort = {
  id: string;
  name: string;
  course_id?: string | null;
  start_date?: string | null;
  status?: string;
  capacity?: number | null;
};

export default function CohortAssignmentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setMessage("");

    const [studentResult, cohortResult] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("cohorts")
        .select("id, name, course_id, start_date, status, capacity")
        .order("created_at", { ascending: false }),
    ]);

    if (studentResult.error) {
      setMessage("Unable to load students: " + studentResult.error.message);
      setLoading(false);
      return;
    }

    if (cohortResult.error) {
      setMessage("Unable to load cohorts: " + cohortResult.error.message);
      setLoading(false);
      return;
    }

    setStudents((studentResult.data || []) as Student[]);
    setCohorts((cohortResult.data || []) as Cohort[]);
    setLoading(false);
  }

  function availableCohorts(student: Student) {
    const matching = cohorts.filter((cohort) => {
      const active = !cohort.status || cohort.status === "upcoming" ||
        cohort.status === "active";

      const sameCourse =
        !student.course_id ||
        !cohort.course_id ||
        student.course_id === cohort.course_id;

      return active && sameCourse;
    });

    return matching;
  }

  async function assignStudent(student: Student) {
    const cohortId = selected[student.id] ?? student.cohort_id ?? "";

    if (!cohortId) {
      setMessage("Please select a cohort for " + student.full_name + ".");
      return;
    }

    const cohort = cohorts.find((item) => item.id === cohortId);

    if (!cohort) {
      setMessage("The selected cohort could not be found.");
      return;
    }

    setSaving(student.id);
    setMessage("");

    const { error } = await supabase
      .from("students")
      .update({
        cohort_id: cohort.id,
        cohort: cohort.name,
      })
      .eq("id", student.id);

    if (error) {
      setMessage("Assignment failed: " + error.message);
      setSaving(null);
      return;
    }

    setStudents((previous) =>
      previous.map((item) =>
        item.id === student.id
          ? { ...item, cohort_id: cohort.id, cohort: cohort.name }
          : item
      )
    );

    setSelected((previous) => ({
      ...previous,
      [student.id]: cohort.id,
    }));

    setMessage(student.full_name + " has been assigned to " + cohort.name + ".");
    setSaving(null);
  }

  const filteredStudents = students.filter((student) => {
    const term = search.toLowerCase();

    return (
      (student.full_name || "").toLowerCase().includes(term) ||
      (student.email || "").toLowerCase().includes(term) ||
      (student.cohort || "").toLowerCase().includes(term)
    );
  });

  const assignedCount = students.filter((student) => student.cohort_id).length;
  const unassignedCount = students.length - assignedCount;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 sm:p-6 lg:p-8 text-gray-900">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-sm font-semibold text-[#12B6AE]">
              MEDCRAFT ADMINISTRATION
            </p>
            <h1 className="text-2xl font-bold text-[#082C8B] sm:text-3xl">
              Student Cohort Assignments
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Assign registered students to their appropriate training cohorts.
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Refresh Data
          </button>
        </div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Students</p>
            <p className="mt-2 text-3xl font-bold text-[#082C8B]">
              {students.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Assigned Students</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {assignedCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Not Yet Assigned</p>
            <p className="mt-2 text-3xl font-bold text-orange-500">
              {unassignedCount}
            </p>
          </div>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            {message}
          </div>
        )}

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-bold text-[#082C8B]">
              Registered Students
            </h2>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or cohort..."
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-black placeholder:text-gray-500 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20 sm:max-w-sm"
            />
          </div>

          {loading ? (
            <div className="py-12 text-center text-gray-500">
              Loading students and cohorts...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              No students found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-gray-600">
                    <th className="px-4 py-4 font-semibold">Student</th>
                    <th className="px-4 py-4 font-semibold">Current Cohort</th>
                    <th className="px-4 py-4 font-semibold">Assign Cohort</th>
                    <th className="px-4 py-4 font-semibold">Assignment</th>
                    <th className="px-4 py-4 font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => {
                    const options = availableCohorts(student);
                    const selectedCohort =
                      selected[student.id] ?? student.cohort_id ?? "";

                    return (
                      <tr
                        key={student.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="px-4 py-4">
                          <p className="font-semibold text-gray-900">
                            {student.full_name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {student.email}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-gray-700">
                          {student.cohort || "Not assigned"}
                        </td>

                        <td className="px-4 py-4">
                          <select
                            value={selectedCohort}
                            onChange={(event) =>
                              setSelected((previous) => ({
                                ...previous,
                                [student.id]: event.target.value,
                              }))
                            }
                            className="w-full min-w-[190px] rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black outline-none focus:border-[#12B6AE]"
                          >
                            <option value="">Select a cohort</option>
                            {options.map((cohort) => (
                              <option key={cohort.id} value={cohort.id}>
                                {cohort.name}
                              </option>
                            ))}
                          </select>
                          {options.length === 0 && (
                            <p className="mt-1 text-xs text-orange-600">
                              No matching active or upcoming cohort
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          {student.cohort_id ? (
                            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                              Assigned
                            </span>
                          ) : (
                            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                              Pending
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <button
                            onClick={() => assignStudent(student)}
                            disabled={
                              !selectedCohort ||
                              saving === student.id ||
                              selectedCohort === student.cohort_id
                            }
                            className="rounded-lg bg-[#082C8B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#061f65] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {saving === student.id
                              ? "Saving..."
                              : student.cohort_id
                                ? "Update"
                                : "Assign"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="mt-5 text-xs text-gray-500">
          Student cohort assignments are saved directly to the Supabase students table.
        </p>
      </div>
    </main>
  );
}
