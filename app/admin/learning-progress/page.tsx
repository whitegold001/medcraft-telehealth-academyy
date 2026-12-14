
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  RefreshCw,
  Users,
  BookOpen,
  CheckCircle2,
  Clock,
  TrendingUp,
  Search,
  Eye,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  enrollment_status: string | null;
};

type Progress = {
  student_id: string;
  lesson_id: string;
  completed: boolean;
  last_accessed_at: string | null;
};

type Enrollment = {
  student_id: string;
  course_id: string;
  enrollment_status: string | null;
};

type CourseModule = {
  id: string;
  course_id: string;
};

type Lesson = {
  id: string;
  module_id: string;
};

type StudentSummary = {
  student: Student;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
  lastActivity: string | null;
};

export default function AdminLearningProgressPage() {
  const supabase = createClient();
  const router = useRouter();

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (
        adminError ||
        !admin ||
        !["admin", "super_admin"].includes(admin.role)
      ) {
        setError("Administrator access is required.");
        return;
      }

      const [
        studentResult,
        enrollmentResult,
        moduleResult,
        progressResult,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, phone, programme, enrollment_status")
          .eq("role", "student")
          .order("created_at", { ascending: false }),

        supabase
          .from("course_enrollments")
          .select("student_id, course_id, enrollment_status")
          .ilike("enrollment_status", "active"),

        supabase
          .from("course_modules")
          .select("id, course_id")
          .eq("status", "published"),

        supabase
          .from("lesson_progress")
          .select("student_id, lesson_id, completed, last_accessed_at"),
      ]);

      if (studentResult.error) throw studentResult.error;
      if (enrollmentResult.error) throw enrollmentResult.error;
      if (moduleResult.error) throw moduleResult.error;
      if (progressResult.error) throw progressResult.error;

      const studentList = (studentResult.data || []) as Student[];
      const enrollmentList = (enrollmentResult.data || []) as Enrollment[];
      const moduleList = (moduleResult.data || []) as CourseModule[];
      const progressList = (progressResult.data || []) as Progress[];

      const moduleIds = moduleList.map((item) => item.id);

      let lessonList: Lesson[] = [];

      if (moduleIds.length > 0) {
        const { data: lessons, error: lessonError } = await supabase
          .from("course_lessons")
          .select("id, module_id")
          .in("module_id", moduleIds)
          .eq("status", "published");

        if (lessonError) throw lessonError;

        lessonList = (lessons || []) as Lesson[];
      }

      const summaries: StudentSummary[] = studentList.map((student) => {
        const studentEnrollments = enrollmentList.filter(
          (item) => item.student_id === student.id
        );

        const enrolledCourseIds = studentEnrollments.map(
          (item) => item.course_id
        );

        const studentModuleIds = moduleList
          .filter((item) => enrolledCourseIds.includes(item.course_id))
          .map((item) => item.id);

        const studentLessons = lessonList.filter((lesson) =>
          studentModuleIds.includes(lesson.module_id)
        );

        const studentLessonIds = studentLessons.map(
          (lesson) => lesson.id
        );

        const studentProgress = progressList.filter(
          (item) =>
            item.student_id === student.id &&
            studentLessonIds.includes(item.lesson_id)
        );

        const completedIds = new Set(
          studentProgress
            .filter((item) => item.completed)
            .map((item) => item.lesson_id)
        );

        const completedLessons = studentLessons.filter((lesson) =>
          completedIds.has(lesson.id)
        ).length;

        const totalLessons = studentLessons.length;

        const percentage =
          totalLessons > 0
            ? Math.round((completedLessons / totalLessons) * 100)
            : 0;

        const activity = studentProgress
          .map((item) => item.last_accessed_at)
          .filter((date): date is string => Boolean(date))
          .sort(
            (a, b) =>
              new Date(b).getTime() - new Date(a).getTime()
          )[0] || null;

        return {
          student,
          totalLessons,
          completedLessons,
          percentage,
          lastActivity: activity,
        };
      });

      setStudents(summaries);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load learning progress."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase, router]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const filteredStudents = students.filter((item) => {
    const query = search.toLowerCase();

    return (
      (item.student.full_name || "").toLowerCase().includes(query) ||
      (item.student.email || "").toLowerCase().includes(query) ||
      (item.student.programme || "").toLowerCase().includes(query)
    );
  });

  const totalStudents = students.length;

  const activeStudents = students.filter(
    (item) => item.totalLessons > 0
  ).length;

  const averageProgress =
    totalStudents > 0
      ? Math.round(
          students.reduce(
            (sum, item) => sum + item.percentage,
            0
          ) / totalStudents
        )
      : 0;

  function formatDate(date: string | null) {
    if (!date) return "No activity recorded";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Student Learning Progress
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Monitor individual student participation, lesson completion
            and learning activity.
          </p>
        </header>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <Users className="mb-4 text-[#12B6AE]" size={27} />
            <p className="text-sm text-gray-500">Total Students</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
              {loading ? "..." : totalStudents}
            </h2>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <BookOpen className="mb-4 text-[#12B6AE]" size={27} />
            <p className="text-sm text-gray-500">
              Students With Published Lessons
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
              {loading ? "..." : activeStudents}
            </h2>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <TrendingUp className="mb-4 text-[#12B6AE]" size={27} />
            <p className="text-sm text-gray-500">
              Average Learning Progress
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
              {loading ? "..." : `${averageProgress}%`}
            </h2>
          </div>

        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm sm:p-7">

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                Student Progress Records
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {filteredStudents.length} students displayed
              </p>
            </div>

            <button
              onClick={loadProgress}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <div className="relative mb-6">
            <Search
              className="absolute left-3 top-3.5 text-gray-400"
              size={18}
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, email or programme..."
              className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-10 pr-4 text-black outline-none focus:border-[#12B6AE]"
            />
          </div>

          {loading ? (
            <div className="py-16 text-center">
              <RefreshCw
                className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                size={30}
              />
              <p className="text-sm text-gray-500">
                Loading student learning records...
              </p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center">
              <Users
                size={35}
                className="mx-auto mb-3 text-gray-400"
              />
              <p className="font-semibold text-gray-700">
                No student records found.
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Student records will appear here when available.
              </p>
            </div>
          ) : (
            <div className="space-y-4">

              {filteredStudents.map((record) => (
                <article
                  key={record.student.id}
                  className="rounded-xl border border-gray-200 p-5 transition hover:border-[#12B6AE] hover:shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">

                    <div className="min-w-0 flex-1">

                      <Link
                        href={`/admin/learning-progress/${record.student.id}`}
                        className="text-base font-bold text-[#082C8B] hover:text-[#12B6AE] hover:underline"
                      >
                        {record.student.full_name || "Unnamed Student"}
                      </Link>

                      <p className="mt-1 break-all text-sm text-gray-500">
                        {record.student.email || "No email"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {record.student.programme || "Programme not specified"}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <CheckCircle2 size={14} className="text-green-600" />
                          {record.completedLessons} completed
                        </span>

                        <span className="flex items-center gap-1">
                          <BookOpen size={14} />
                          {record.totalLessons} total lessons
                        </span>

                        <span className="flex items-center gap-1">
                          <Clock size={14} />
                          {formatDate(record.lastActivity)}
                        </span>
                      </div>
                    </div>

                    <div className="w-full lg:w-64">

                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500">
                          Learning Progress
                        </span>

                        <strong className="text-sm text-[#082C8B]">
                          {record.percentage}%
                        </strong>
                      </div>

                      <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-[#12B6AE] transition-all"
                          style={{
                            width: `${record.percentage}%`,
                          }}
                        />
                      </div>

                      <Link
                        href={`/admin/learning-progress/${record.student.id}`}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-3 text-sm font-bold text-white hover:bg-blue-900"
                      >
                        <Eye size={16} />
                        View Student Details
                      </Link>

                    </div>
                  </div>
                </article>
              ))}

            </div>
          )}

        </section>

        <footer className="mt-8 text-center text-sm text-gray-500">
          MedCraft Telehealth Academy · Learning Management
        </footer>

      </div>
    </main>
  );
}
