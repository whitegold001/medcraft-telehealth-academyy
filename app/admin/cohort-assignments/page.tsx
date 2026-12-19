
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  status: string;
  capacity?: number | null;
};

export default function CohortAssignmentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState("all");
  const [selectedAssignments, setSelectedAssignments] = useState<
    Record<string, string>
  >({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    const [studentsResult, cohortsResult] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("cohorts")
        .select("id, name, course_id, start_date, status, capacity")
        .order("start_date", { ascending: true }),
    ]);

    if (studentsResult.error) {
      setError(`Could not load students: ${studentsResult.error.message}`);
      setLoading(false);
      return;
    }

    if (cohortsResult.error) {
      setError(`Could not load cohorts: ${cohortsResult.error.message}`);
      setLoading(false);
      return;
    }

    setStudents((studentsResult.data ?? []) as Student[]);
    setCohorts((cohortsResult.data ?? []) as Cohort[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getStudentCount = (cohortId: string) =>
    students.filter((student) => student.cohort_id === cohortId).length;

  const assignedStudents = students.filter((student) => student.cohort_id);
  const unassignedStudents = students.filter((student) => !student.cohort_id);

  const availableCohorts = (student: Student) =>
    cohorts.filter((cohort) => {
      const availableStatus = ["active", "upcoming"].includes(
        cohort.status.toLowerCase()
      );

      const sameCourse =
        !student.course_id ||
        !cohort.course_id ||
        student.course_id === cohort.course_id;

      return availableStatus && sameCourse;
    });

  const selectedCohort = cohorts.find(
    (cohort) => cohort.id === selectedCohortId
  );

  const visibleStudents = useMemo(() => {
    let result = students;

    if (selectedCohortId === "unassigned") {
      result = result.filter((student) => !student.cohort_id);
    } else if (selectedCohortId !== "all") {
      result = result.filter(
        (student) => student.cohort_id === selectedCohortId
      );
    }

    const term = search.trim().toLowerCase();

    if (term) {
      result = result.filter(
        (student) =>
          student.full_name?.toLowerCase().includes(term) ||
          student.email?.toLowerCase().includes(term)
      );
    }

    return result;
  }, [students, selectedCohortId, search]);

  const assignStudent = async (student: Student) => {
    const cohortId = selectedAssignments[student.id];

    if (!cohortId) {
      setError("Please select a cohort first.");
      return;
    }

    const cohort = cohorts.find((item) => item.id === cohortId);

    if (!cohort) {
      setError("The selected cohort could not be found.");
      return;
    }

    if (
      student.course_id &&
      cohort.course_id &&
      student.course_id !== cohort.course_id
    ) {
      setError("This student cannot be assigned to a different course's cohort.");
      return;
    }

    const currentCount = getStudentCount(cohort.id);

    if (
      cohort.capacity !== null &&
      cohort.capacity !== undefined &&
      currentCount >= cohort.capacity &&
      student.cohort_id !== cohort.id
    ) {
      setError(`${cohort.name} has reached its capacity.`);
      return;
    }

    setSavingStudentId(student.id);
    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("students")
      .update({
        cohort_id: cohort.id,
        cohort: cohort.name,
      })
      .eq("id", student.id);

    if (updateError) {
      setError(`Assignment failed: ${updateError.message}`);
      setSavingStudentId(null);
      return;
    }

    setStudents((previous) =>
      previous.map((item) =>
        item.id === student.id
          ? { ...item, cohort_id: cohort.id, cohort: cohort.name }
          : item
      )
    );

    setSelectedAssignments((previous) => ({
      ...previous,
      [student.id]: cohort.id,
    }));

    setMessage(`${student.full_name} has been assigned to ${cohort.name}.`);
    setSavingStudentId(null);
  };

  const formatDate = (date?: string | null) => {
    if (!date) return "Not set";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const statusStyle = (status?: string | null) => {
    const value = status?.toLowerCase();

    if (value === "active") {
      return "bg-green-100 text-green-700";
    }

    if (value === "upcoming") {
      return "bg-blue-100 text-blue-700";
    }

    return "bg-gray-100 text-gray-600";
  };

  return (
    <div className="min-h-screen bg-[#F7FAFC] p-4 md:p-7">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold text-[#12B6AE]">
              STUDENT MANAGEMENT
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#082C8B] md:text-3xl">
              Cohort Assignments
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Manage student placements, view cohort members and transfer
              students between cohorts.
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#082C8B] shadow-sm hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Data"}
          </button>
        </div>

        {/* Notifications */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <button
              onClick={() => setError("")}
              className="ml-3 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {message && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
            <button
              onClick={() => setMessage("")}
              className="ml-3 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Total Students",
              value: students.length,
              color: "text-[#082C8B]",
            },
            {
              label: "Assigned Students",
              value: assignedStudents.length,
              color: "text-green-600",
            },
            {
              label: "Unassigned Students",
              value: unassignedStudents.length,
              color: "text-orange-600",
            },
            {
              label: "Total Cohorts",
              value: cohorts.length,
              color: "text-[#12B6AE]",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-gray-500">{item.label}</p>
              <p className={`mt-2 text-3xl font-bold ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Cohort Overview */}
        <section>
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#082C8B]">
                Cohort Overview
              </h2>
              <p className="text-sm text-gray-500">
                Select a cohort to view its assigned students.
              </p>
            </div>
            <button
              onClick={() => setSelectedCohortId("all")}
              className={`text-sm font-semibold ${
                selectedCohortId === "all"
                  ? "text-[#12B6AE]"
                  : "text-[#082C8B]"
              }`}
            >
              View all students
            </button>
          </div>

          {loading ? (
            <div className="rounded-xl bg-white p-8 text-center text-gray-500">
              Loading cohorts...
            </div>
          ) : cohorts.length === 0 ? (
            <div className="rounded-xl bg-white p-8 text-center text-gray-500">
              No cohorts have been created yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {cohorts.map((cohort) => {
                const count = getStudentCount(cohort.id);
                const capacity = cohort.capacity;
                const isSelected = selectedCohortId === cohort.id;
                const percentage =
                  capacity && capacity > 0
                    ? Math.min((count / capacity) * 100, 100)
                    : 0;

                return (
                  <button
                    key={cohort.id}
                    onClick={() => setSelectedCohortId(cohort.id)}
                    className={`rounded-xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      isSelected
                        ? "border-[#12B6AE] ring-2 ring-[#12B6AE]/20"
                        : "border-gray-100"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-[#082C8B]">
                          {cohort.name}
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                          Starts: {formatDate(cohort.start_date)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                          cohort.status
                        )}`}
                      >
                        {cohort.status}
                      </span>
                    </div>

                    <div className="mt-5 flex items-end justify-between">
                      <div>
                        <p className="text-3xl font-bold text-[#082C8B]">
                          {count}
                        </p>
                        <p className="text-xs text-gray-500">
                          Assigned students
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-[#12B6AE]">
                        {capacity ? `${count}/${capacity}` : "No limit"}
                      </p>
                    </div>

                    {capacity && (
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-[#12B6AE] transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    )}

                    <p className="mt-4 text-xs font-semibold text-[#12B6AE]">
                      View cohort students →
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Student Directory */}
        <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="border-b border-gray-100 p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-lg font-bold text-[#082C8B]">
                  {selectedCohort
                    ? selectedCohort.name
                    : selectedCohortId === "unassigned"
                    ? "Unassigned Students"
                    : "Student Directory"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedCohort
                    ? "Students currently assigned to this cohort."
                    : "Search students and manage their cohort assignments."}
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={selectedCohortId}
                  onChange={(event) =>
                    setSelectedCohortId(event.target.value)
                  }
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-[#12B6AE]"
                >
                  <option value="all">All students</option>
                  <option value="unassigned">Unassigned students</option>
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or email..."
                  className="min-w-0 rounded-lg border border-gray-200 px-4 py-2 text-sm outline-none focus:border-[#12B6AE] sm:w-64"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-500">
              Loading students...
            </div>
          ) : visibleStudents.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-gray-700">
                No students found.
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Try changing your search or selecting another cohort.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-4">Student</th>
                      <th className="px-5 py-4">Current Cohort</th>
                      <th className="px-5 py-4">Enrollment</th>
                      <th className="px-5 py-4">Assign / Transfer</th>
                      <th className="px-5 py-4">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {visibleStudents.map((student) => {
                      const currentCohort = cohorts.find(
                        (cohort) => cohort.id === student.cohort_id
                      );

                      const assignmentValue =
                        selectedAssignments[student.id] ??
                        student.cohort_id ??
                        "";

                      const options = availableCohorts(student);

                      return (
                        <tr key={student.id} className="hover:bg-gray-50">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-gray-800">
                              {student.full_name}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {student.email}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            {currentCohort ? (
                              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#082C8B]">
                                {currentCohort.name}
                              </span>
                            ) : (
                              <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                                Not assigned
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-gray-600">
                            {student.enrollment_status || "Not specified"}
                          </td>

                          <td className="px-5 py-4">
                            <select
                              value={assignmentValue}
                              onChange={(event) =>
                                setSelectedAssignments((previous) => ({
                                  ...previous,
                                  [student.id]: event.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#12B6AE]"
                            >
                              <option value="">Select cohort</option>
                              {options.map((cohort) => (
                                <option key={cohort.id} value={cohort.id}>
                                  {cohort.name}
                                  {cohort.capacity &&
                                  getStudentCount(cohort.id) >=
                                    cohort.capacity &&
                                  student.cohort_id !== cohort.id
                                    ? " (Full)"
                                    : ""}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="px-5 py-4">
                            <button
                              onClick={() => assignStudent(student)}
                              disabled={
                                !assignmentValue ||
                                assignmentValue === student.cohort_id ||
                                savingStudentId === student.id
                              }
                              className="rounded-lg bg-[#082C8B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#123D70] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {savingStudentId === student.id
                                ? "Saving..."
                                : student.cohort_id
                                ? "Transfer"
                                : "Assign"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-500">
                Showing {visibleStudents.length} of {students.length} students.
                Assignments are saved to the Supabase students table.
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
