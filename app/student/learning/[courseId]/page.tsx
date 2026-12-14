"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  PlayCircle,
  Clock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  AlertCircle,
  Download,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  programme: string | null;
  cohort_id: string | null;
  enrollment_status: string | null;
};

type Course = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string | null;
};

type Module = {
  id: string;
  course_id: string;
  cohort_id: string | null;
  title: string;
  description: string | null;
  module_number: number | null;
  module_order: number | null;
  status: string | null;
};

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_type: string | null;
  lesson_number: number | null;
  duration_minutes: number | null;
  status: string | null;
};

function CourseDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.courseId as string;
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadCourse() {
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

      const { data: student, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, programme, cohort_id, enrollment_status")
        .eq("id", user.id)
        .single();

      if (profileError || !student) {
        setError("Your student profile could not be found.");
        return;
      }

      setProfile(student);

      if (student.enrollment_status?.toLowerCase() !== "active") {
        setError(
          "Your enrolment is not active. Contact MedCraft administration."
        );
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, title, description, thumbnail_url, status")
        .eq("id", courseId)
        .eq("status", "published")
        .single();

      if (courseError || !courseData) {
        setError("Course not found or not currently available.");
        return;
      }

      setCourse(courseData);

      let moduleQuery = supabase
        .from("course_modules")
        .select(
          "id, course_id, cohort_id, title, description, module_number, module_order, status"
        )
        .eq("course_id", courseId)
        .eq("status", "published");

      if (student.cohort_id) {
        moduleQuery = moduleQuery.or(
          `cohort_id.is.null,cohort_id.eq.${student.cohort_id}`
        );
      } else {
        moduleQuery = moduleQuery.is("cohort_id", null);
      }

      const { data: moduleData, error: moduleError } =
        await moduleQuery.order("module_order", { ascending: true });

      if (moduleError) {
        setError("Unable to load course modules: " + moduleError.message);
        return;
      }

      const availableModules: Module[] = moduleData || [];
      setModules(availableModules);

      if (availableModules.length === 0) {
        setLessons([]);
        setExpandedModules([]);
        return;
      }

      const moduleIds = availableModules.map((item) => item.id);

      const { data: lessonData, error: lessonError } = await supabase
        .from("course_lessons")
        .select(
          "id, module_id, title, description, video_url, pdf_url, lesson_type, lesson_number, duration_minutes, status"
        )
        .in("module_id", moduleIds)
        .eq("status", "published")
        .order("lesson_number", { ascending: true });

      if (lessonError) {
        setError("Unable to load lessons: " + lessonError.message);
        return;
      }

      setLessons(lessonData || []);
      setExpandedModules([availableModules[0].id]);
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred while loading this course.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (courseId) {
      loadCourse();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  function toggleModule(moduleId: string) {
    setExpandedModules((previous) =>
      previous.includes(moduleId)
        ? previous.filter((id) => id !== moduleId)
        : [...previous, moduleId]
    );
  }

  const totalDuration = lessons.reduce(
    (sum, lesson) => sum + (lesson.duration_minutes || 0),
    0
  );

  function getVideoUrl(lesson: Lesson) {
    return lesson.video_url || "";
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <div className="text-center">
          <RefreshCw
            size={35}
            className="mx-auto mb-4 animate-spin text-[#12B6AE]"
          />
          <p className="font-semibold text-gray-600">Loading your course...</p>
        </div>
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-5">
        <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <AlertCircle size={40} className="mx-auto mb-4 text-red-500" />
          <h2 className="text-xl font-bold text-gray-900">
            Unable to Open Course
          </h2>
          <p className="mt-3 text-sm text-gray-600">
            {error || "This course is unavailable."}
          </p>
          <Link
            href="/student/learning"
            className="mt-6 inline-flex rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white"
          >
            Back to Learning Portal
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-gray-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <Link
          href="/student/learning"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={18} />
          Back to My Courses
        </Link>

        {/* COURSE HEADER */}
        <section className="overflow-hidden rounded-2xl bg-[#082C8B] text-white shadow-sm">
          {course.thumbnail_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.thumbnail_url}
              alt={course.title}
              className="h-56 w-full object-cover"
            />
          )}

          <div className="p-7 sm:p-10">
            <div className="mb-4 flex items-center gap-2 text-[#12B6AE]">
              <GraduationCap size={25} />
              <span className="text-sm font-bold uppercase tracking-wider">
                MedCraft Telehealth Academy
              </span>
            </div>

            <h1 className="max-w-3xl text-3xl font-extrabold sm:text-4xl">
              {course.title}
            </h1>

            <p className="mt-4 max-w-3xl leading-7 text-blue-100">
              {course.description ||
                "Explore your learning materials and course lessons."}
            </p>

            <p className="mt-5 text-sm text-blue-100">
              Welcome, {profile?.full_name || "Student"}
            </p>
          </div>
        </section>

        {/* COURSE STATISTICS */}
        <section className="my-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <BookOpen className="mb-3 text-[#12B6AE]" size={25} />
            <p className="text-2xl font-bold text-[#082C8B]">
              {modules.length}
            </p>
            <p className="text-sm text-gray-500">Course Modules</p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <PlayCircle className="mb-3 text-[#12B6AE]" size={25} />
            <p className="text-2xl font-bold text-[#082C8B]">
              {lessons.length}
            </p>
            <p className="text-sm text-gray-500">Available Lessons</p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <Clock className="mb-3 text-[#12B6AE]" size={25} />
            <p className="text-2xl font-bold text-[#082C8B]">
              {totalDuration}
            </p>
            <p className="text-sm text-gray-500">Total Lesson Minutes</p>
          </div>
        </section>

        {/* COURSE CONTENT */}
        <section>
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold text-[#082C8B]">
              Course Curriculum
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Select a module to view its lessons and learning resources.
            </p>
          </div>

          {modules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
              <BookOpen size={40} className="mx-auto mb-4 text-gray-400" />
              <h3 className="font-bold text-gray-800">
                No Published Modules Yet
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Your course modules will appear here when the academy publishes
                them.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {modules.map((module, index) => {
                const moduleLessons = lessons.filter(
                  (lesson) => lesson.module_id === module.id
                );

                const expanded = expandedModules.includes(module.id);

                return (
                  <article
                    key={module.id}
                    className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleModule(module.id)}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-blue-50 sm:p-6"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold text-[#082C8B]">
                          {module.module_number || index + 1}
                        </div>

                        <div>
                          <h3 className="font-bold text-[#082C8B]">
                            {module.title}
                          </h3>
                          <p className="mt-1 text-sm text-gray-500">
                            {moduleLessons.length} lessons
                          </p>
                        </div>
                      </div>

                      {expanded ? (
                        <ChevronUp className="shrink-0 text-gray-500" />
                      ) : (
                        <ChevronDown className="shrink-0 text-gray-500" />
                      )}
                    </button>

                    {expanded && (
                      <div className="border-t border-gray-100 p-5 sm:p-6">
                        {module.description && (
                          <p className="mb-5 text-sm leading-6 text-gray-600">
                            {module.description}
                          </p>
                        )}

                        {moduleLessons.length === 0 ? (
                          <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                            No published lessons in this module yet.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {moduleLessons.map((lesson, lessonIndex) => (
                              <div
                                key={lesson.id}
                                className="rounded-xl border border-gray-200 p-4"
                              >
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                  <div className="flex items-start gap-3">
                                    <div className="rounded-lg bg-teal-50 p-3 text-[#12B6AE]">
                                      <PlayCircle size={22} />
                                    </div>

                                    <div>
                                      <h4 className="font-semibold text-gray-900">
                                        {lesson.lesson_number ||
                                          lessonIndex + 1}
                                        . {lesson.title}
                                      </h4>

                                      {lesson.description && (
                                        <p className="mt-1 text-sm text-gray-500">
                                          {lesson.description}
                                        </p>
                                      )}

                                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-500">
                                        {lesson.duration_minutes ? (
                                          <span className="flex items-center gap-1">
                                            <Clock size={13} />
                                            {lesson.duration_minutes} minutes
                                          </span>
                                        ) : null}

                                        {lesson.lesson_type && (
                                          <span className="capitalize">
                                            {lesson.lesson_type}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-2 sm:justify-end">
                                    {lesson.video_url && (
                                      <a
                                        href={getVideoUrl(lesson)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
                                      >
                                        <Video size={16} />
                                        Watch
                                      </a>
                                    )}

                                    {lesson.pdf_url && (
                                      <a
                                        href={lesson.pdf_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 rounded-lg border border-[#12B6AE] px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                                      >
                                        <Download size={16} />
                                        PDF
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="mt-12 border-t border-gray-200 py-7 text-center">
          <p className="font-semibold text-[#082C8B]">
            MedCraft Telehealth Academy
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Bridging Skills to Virtual Healthcare
          </p>
        </footer>
      </div>
    </main>
  );
}

export default function CourseDetailsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#12B6AE]" />
            <p className="font-semibold text-[#082C8B]">
              Loading your course...
            </p>
          </div>
        </main>
      }
    >
      <CourseDetailsContent />
    </Suspense>
  );
}