
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Users,
  BookOpen,
  CheckCircle2,
  TrendingUp,
  Loader2,
  GraduationCap,
} from "lucide-react";

type Student = {
  id: string;
  full_name: string;
  email: string;
  course_id: string | null;
  cohort_id: string | null;
  cohort: string | null;
};

type Module = {
  id: string;
  course_id: string | null;
  cohort_id: string | null;
  title: string;
};

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  lesson_order: number | null;
  status: string | null;
};

type Progress = {
  id: string;
  student_id: string;
  lesson_id: string;
  status: string;
  completed_at: string | null;
};

type StudentSummary = {
  student: Student;
  total: number;
  completed: number;
  percentage: number;
};

export default function StudentProgressPage() {
  const [supabase] = useState(() => createClient());

  const [students, setStudents] = useState<Student[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCohort, setSelectedCohort] = useState("all");
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        studentResult,
        moduleResult,
        lessonResult,
        progressResult,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("id, full_name, email, course_id, cohort_id, cohort")
          .order("full_name"),

        supabase
          .from("course_modules")
          .select("id, course_id, cohort_id, title"),

        supabase
          .from("lessons")
          .select("id, module_id, title, lesson_order, status")
          .order("lesson_order"),

        supabase
          .from("student_lesson_progress")
          .select("id, student_id, lesson_id, status, completed_at"),
      ]);

      if (studentResult.error) throw studentResult.error;
      if (moduleResult.error) throw moduleResult.error;
      if (lessonResult.error) throw lessonResult.error;
      if (progressResult.error) throw progressResult.error;

      setStudents((studentResult.data || []) as Student[]);
      setModules((moduleResult.data || []) as Module[]);
      setLessons((lessonResult.data || []) as Lesson[]);
      setProgress((progressResult.data || []) as Progress[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load student learning progress."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function getStudentLessons(student: Student) {
    const studentModules = modules.filter(
      (module) =>
        module.course_id === student.course_id &&
        (
          module.cohort_id === null ||
          module.cohort_id === student.cohort_id
        )
    );

    const moduleIds = studentModules.map((module) => module.id);

    return lessons.filter(
      (lesson) =>
        moduleIds.includes(lesson.module_id) &&
        lesson.status?.toLowerCase() !== "archived"
    );
  }

  function isCompleted(studentId: string, lessonId: string) {
    return progress.some(
      (item) =>
        item.student_id === studentId &&
        item.lesson_id === lessonId &&
        item.status?.toLowerCase() === "completed"
    );
  }

  function getSummary(student: Student): StudentSummary {
    const studentLessons = getStudentLessons(student);

    const completed = studentLessons.filter((lesson) =>
      isCompleted(student.id, lesson.id)
    ).length;

    return {
      student,
      total: studentLessons.length,
      completed,
      percentage:
        studentLessons.length > 0
          ? Math.round((completed / studentLessons.length) * 100)
          : 0,
    };
  }

  const summaries = students.map(getSummary);

  const totalLessons = lessons.filter(
    (lesson) => lesson.status?.toLowerCase() !== "archived"
  ).length;

  const completedRecords = progress.filter(
    (item) => item.status?.toLowerCase() === "completed"
  ).length;

  const averageProgress =
    summaries.length > 0
      ? summaries.reduce(
          (sum, item) => sum + item.percentage,
          0
        ) / summaries.length
      : 0;

  const cohorts = Array.from(
    new Set(
      students
        .map((student) => student.cohort || "")
        .filter(Boolean)
    )
  );

  const filteredStudents = summaries.filter((summary) => {
    const student = summary.student;

    const searchMatch =
      student.full_name.toLowerCase().includes(search.toLowerCase()) ||
      student.email.toLowerCase().includes(search.toLowerCase());

    const cohortMatch =
      selectedCohort === "all" ||
      student.cohort === selectedCohort;

    return searchMatch && cohortMatch;
  });

  const activeStudent = students.find(
    (student) => student.id === selectedStudent
  );

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-slate-800">

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">

          <Link
            href="/admin/dashboard"
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#12B6AE]"
          >
            <ArrowLeft size={17} />
            Back to Dashboard
          </Link>

          <h1 className="text-2xl font-bold text-[#082C8B] sm:text-3xl">
            Student Learning Progress
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor student lesson completion and programme progress.
          </p>

        </div>
      </header>

      <section className="mx-auto max-w-7xl space-y-7 px-5 py-8">

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Overview */}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          {[
            {
              label: "Registered Students",
              value: students.length,
              icon: Users,
              color: "bg-blue-50 text-blue-700",
            },
            {
              label: "Available Lessons",
              value: totalLessons,
              icon: BookOpen,
              color: "bg-teal-50 text-teal-700",
            },
            {
              label: "Completed Lesson Records",
              value: completedRecords,
              icon: CheckCircle2,
              color: "bg-green-50 text-green-700",
            },
            {
              label: "Average Student Progress",
              value: `${averageProgress.toFixed(1)}%`,
              icon: TrendingUp,
              color: "bg-purple-50 text-purple-700",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
              >
                <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${item.color}`}>
                  <Icon size={22} />
                </div>

                <p className="text-sm text-slate-500">
                  {item.label}
                </p>

                <h2 className="mt-2 text-2xl font-bold text-slate-800">
                  {item.value}
                </h2>
              </div>
            );
          })}

        </div>

        {/* Filters */}

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">

          <div className="grid gap-4 md:grid-cols-[1fr_250px_auto]">

            <div className="relative">
              <Search
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or email..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-12 pr-4 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white p-3 text-black"
            >
              <option value="all">All Cohorts</option>

              {cohorts.map((cohort) => (
                <option key={cohort} value={cohort}>
                  {cohort}
                </option>
              ))}
            </select>

            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-[#12B6AE] disabled:opacity-60"
            >
              <RefreshCw size={17} />
              Refresh
            </button>

          </div>

        </div>

        {/* Student Progress */}

        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">

          <div className="border-b border-slate-100 p-5">
            <h2 className="text-lg font-bold text-[#082C8B]">
              Student Progress Records
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredStudents.length} students displayed
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-slate-500">
              <Loader2 className="animate-spin text-[#12B6AE]" />
              Loading learning records...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center">
              <GraduationCap
                size={45}
                className="mx-auto mb-4 text-slate-300"
              />

              <h3 className="font-bold text-slate-700">
                No student records found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Student learning records will appear here when students,
                modules, lessons and progress entries are available.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">

              <table className="w-full min-w-[850px] text-left text-sm">

                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Student</th>
                    <th className="p-4">Cohort</th>
                    <th className="p-4">Completed</th>
                    <th className="p-4">Outstanding</th>
                    <th className="p-4">Progress</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {filteredStudents.map((summary) => (
                    <tr
                      key={summary.student.id}
                      className="hover:bg-slate-50"
                    >

                      <td className="p-4">
                        <p className="font-semibold text-slate-800">
                          {summary.student.full_name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {summary.student.email}
                        </p>
                      </td>

                      <td className="p-4 text-slate-600">
                        {summary.student.cohort || "Not assigned"}
                      </td>

                      <td className="p-4 font-semibold text-green-700">
                        {summary.completed}
                      </td>

                      <td className="p-4 font-semibold text-orange-600">
                        {summary.total - summary.completed}
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#12B6AE]"
                              style={{
                                width: `${summary.percentage}%`,
                              }}
                            />
                          </div>

                          <span className="font-bold text-[#082C8B]">
                            {summary.percentage}%
                          </span>
                        </div>
                      </td>

                      <td className="p-4">
                        <button
                          onClick={() =>
                            setSelectedStudent(summary.student.id)
                          }
                          className="rounded-lg bg-[#082C8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12B6AE]"
                        >
                          View Details
                        </button>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>
          )}

        </div>

        {/* Individual Student Details */}

        {activeStudent && (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  {activeStudent.full_name}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Individual Lesson Progress
                </p>
              </div>

              <button
                onClick={() => setSelectedStudent(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Close Details
              </button>

            </div>

            <div className="space-y-3">

              {getStudentLessons(activeStudent).length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                  No published learning lessons are currently assigned to this student's course and cohort.
                </p>
              ) : (
                getStudentLessons(activeStudent).map((lesson) => {
                  const completed = isCompleted(
                    activeStudent.id,
                    lesson.id
                  );

                  const record = progress.find(
                    (item) =>
                      item.student_id === activeStudent.id &&
                      item.lesson_id === lesson.id
                  );

                  return (
                    <div
                      key={lesson.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"
                    >

                      <div>
                        <h3 className="font-semibold text-slate-800">
                          {lesson.title}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          Lesson {lesson.lesson_order ?? "—"}
                        </p>
                      </div>

                      <div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            completed
                              ? "bg-green-100 text-green-700"
                              : record
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {completed
                            ? "Completed"
                            : record?.status || "Not Started"}
                        </span>
                      </div>

                    </div>
                  );
                })
              )}

            </div>

          </div>
        )}

        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <h3 className="font-bold text-[#082C8B]">
            Academic Monitoring
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            This dashboard calculates lesson completion using the
            student_lesson_progress table. Progress is displayed when
            the corresponding student, course modules, lessons and
            completion records exist.
          </p>
        </div>

      </section>
    </main>
  );
}
