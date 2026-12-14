
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Course = {
  id: string;
  title: string;
  description?: string | null;
  thumbnail_url?: string | null;
};

type Enrollment = {
  id: string;
  course_id: string;
  student_id: string;
  payment_status?: string | null;
  enrollment_status?: string | null;
};

type Module = {
  id: string;
  course_id: string;
  title: string;
  module_number?: number | null;
  module_order?: number | null;
  status?: string | null;
};

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  lesson_order?: number | null;
  status?: string | null;
};

type LessonProgress = {
  lesson_id: string;
  completed: boolean;
};

type CourseProgress = {
  course: Course;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
};

export default function StudentProgressPage() {
  const supabase = useMemo(() => createClient(), []);

  const [progress, setProgress] = useState<CourseProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in to view your learning progress.");
      }

      const { data: enrollments, error: enrollmentError } = await supabase
        .from("course_enrollments")
        .select("id, course_id, student_id, payment_status, enrollment_status")
        .eq("student_id", user.id);

      if (enrollmentError) throw enrollmentError;

      const activeEnrollments = (enrollments || []).filter((item: Enrollment) => {
        const payment = item.payment_status?.toLowerCase();
        const status = item.enrollment_status?.toLowerCase();

        return (
          (!payment || ["paid", "successful", "completed"].includes(payment)) &&
          (!status || ["active", "approved", "enrolled"].includes(status))
        );
      });

      const courseIds = [
        ...new Set(activeEnrollments.map((item: Enrollment) => item.course_id)),
      ];

      if (courseIds.length === 0) {
        setProgress([]);
        setLoading(false);
        return;
      }

      const { data: courses, error: coursesError } = await supabase
        .from("courses")
        .select("id, title, description, thumbnail_url")
        .in("id", courseIds);

      if (coursesError) throw coursesError;

      const { data: modules, error: modulesError } = await supabase
        .from("course_modules")
        .select("id, course_id, title, module_number, module_order, status")
        .in("course_id", courseIds);

      if (modulesError) throw modulesError;

      const moduleIds = (modules || []).map((item: Module) => item.id);

      let lessons: Lesson[] = [];

      if (moduleIds.length > 0) {
        const { data: lessonData, error: lessonsError } = await supabase
          .from("lessons")
          .select("id, module_id, title, lesson_order, status")
          .in("module_id", moduleIds);

        if (lessonsError) throw lessonsError;
        lessons = (lessonData || []) as Lesson[];
      }

      const lessonIds = lessons.map((lesson) => lesson.id);

      let completedProgress: LessonProgress[] = [];

      if (lessonIds.length > 0) {
        const { data: progressData, error: progressError } = await supabase
          .from("lesson_progress")
          .select("lesson_id, completed")
          .eq("student_id", user.id)
          .eq("completed", true)
          .in("lesson_id", lessonIds);

        if (progressError) throw progressError;
        completedProgress = (progressData || []) as LessonProgress[];
      }

      const completedIds = new Set(
        completedProgress.map((item) => item.lesson_id)
      );

      const courseProgress: CourseProgress[] = (courses || []).map(
        (course: Course) => {
          const courseModuleIds = new Set(
            (modules || [])
              .filter((module: Module) => module.course_id === course.id)
              .map((module: Module) => module.id)
          );

          const courseLessons = lessons.filter((lesson) =>
            courseModuleIds.has(lesson.module_id)
          );

          const completedLessons = courseLessons.filter((lesson) =>
            completedIds.has(lesson.id)
          ).length;

          const totalLessons = courseLessons.length;

          return {
            course,
            totalLessons,
            completedLessons,
            percentage:
              totalLessons > 0
                ? Math.round((completedLessons / totalLessons) * 100)
                : 0,
          };
        }
      );

      setProgress(courseProgress);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your learning progress."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const totalCourses = progress.length;
  const totalLessons = progress.reduce(
    (sum, item) => sum + item.totalLessons,
    0
  );
  const completedLessons = progress.reduce(
    (sum, item) => sum + item.completedLessons,
    0
  );
  const overallPercentage =
    totalLessons > 0
      ? Math.round((completedLessons / totalLessons) * 100)
      : 0;

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-slate-900 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} />
          Back to Student Dashboard
        </Link>

        <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-r from-[#082C8B] to-[#1055A8] p-7 text-white shadow-lg sm:p-10">
          <div className="flex flex-col justify-between gap-7 md:flex-row md:items-center">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-teal-200">
                Student Learning Centre
              </p>
              <h1 className="text-3xl font-bold sm:text-4xl">
                My Learning Progress
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                Track your lessons, monitor your course completion, and stay
                focused on your journey towards becoming a skilled Medical
                Virtual Assistant.
              </p>
            </div>

            <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-full border-4 border-white/30 bg-white/10">
              <TrendingUp size={23} className="mb-1 text-teal-200" />
              <span className="text-3xl font-bold">{overallPercentage}%</span>
              <span className="text-xs text-blue-100">Overall progress</span>
            </div>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <SummaryCard
            icon={<BookOpen size={22} />}
            label="Enrolled Courses"
            value={String(totalCourses)}
          />
          <SummaryCard
            icon={<CheckCircle2 size={22} />}
            label="Lessons Completed"
            value={String(completedLessons)}
          />
          <SummaryCard
            icon={<Clock size={22} />}
            label="Lessons Remaining"
            value={String(Math.max(totalLessons - completedLessons, 0))}
          />
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#082C8B]">
              Course Completion
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your progress across your enrolled courses.
            </p>
          </div>

          <button
            onClick={loadProgress}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#082C8B] shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center rounded-2xl border border-slate-100 bg-white">
            <div className="text-center">
              <Loader2 className="mx-auto mb-3 animate-spin text-[#12B6AE]" size={34} />
              <p className="text-sm text-slate-500">
                Loading your learning progress...
              </p>
            </div>
          </div>
        ) : progress.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white px-6 py-14 text-center shadow-sm">
            <GraduationCap className="mx-auto mb-4 text-[#12B6AE]" size={44} />
            <h3 className="text-lg font-bold text-[#082C8B]">
              No enrolled courses found
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Your course progress will appear here after your enrolment is
              available in your student account.
            </p>
            <Link
              href="/student/dashboard"
              className="mt-5 inline-flex rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0641A8]"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {progress.map((item) => (
              <article
                key={item.course.id}
                className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  {item.course.thumbnail_url ? (
                    <img
                      src={item.course.thumbnail_url}
                      alt={item.course.title}
                      className="h-24 w-full rounded-xl object-cover sm:w-32"
                    />
                  ) : (
                    <div className="flex h-24 w-full items-center justify-center rounded-xl bg-blue-50 text-[#082C8B] sm:w-32">
                      <BookOpen size={34} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-[#082C8B]">
                      {item.course.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                      {item.course.description || "Continue your learning journey."}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                      <span>
                        <strong className="text-slate-900">
                          {item.completedLessons}
                        </strong>{" "}
                        completed
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          {Math.max(item.totalLessons - item.completedLessons, 0)}
                        </strong>{" "}
                        remaining
                      </span>
                      <span>
                        <strong className="text-slate-900">
                          {item.totalLessons}
                        </strong>{" "}
                        total lessons
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-3xl font-bold text-[#082C8B]">
                      {item.percentage}%
                    </p>
                    <p className="text-xs text-slate-500">Course completed</p>
                  </div>
                </div>

                <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#082C8B] to-[#12B6AE] transition-all duration-500"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {item.percentage === 100
                      ? "Congratulations! You have completed all recorded lessons."
                      : item.totalLessons === 0
                        ? "Lessons have not been added to this course yet."
                        : "Keep going. Every completed lesson brings you closer to your goal."}
                  </p>
                  <Link
                    href="/student/dashboard"
                    className="text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
                  >
                    Continue learning →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#082C8B]">
        {icon}
      </div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-[#082C8B]">{value}</p>
    </div>
  );
}
