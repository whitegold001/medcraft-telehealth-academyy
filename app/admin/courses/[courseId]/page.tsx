
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  PlayCircle,
  FileText,
  Clock,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  Lock,
  CheckCircle2,
  Circle,
  Check,
  Award,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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
  content: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_type: string | null;
  lesson_number: number | null;
  duration_minutes: number | null;
  status: string | null;
};

type Course = {
  id: string;
  title: string;
};

type ProgressRecord = {
  lesson_id: string;
  is_completed: boolean;
  completed_at: string | null;
};

function StudentLearningContent() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.courseId as string;

  const supabase = createClient();

  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProgress, setSavingProgress] = useState(false);
  const [message, setMessage] = useState("");
  const [progressMessage, setProgressMessage] = useState("");

  const completedCount = completedLessons.length;

  const progressPercentage = useMemo(() => {
    if (lessons.length === 0) return 0;

    return Math.round((completedCount / lessons.length) * 100);
  }, [completedCount, lessons.length]);

  useEffect(() => {
    if (courseId) {
      loadLearningContent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  async function loadLearningContent() {
    setLoading(true);
    setMessage("");
    setProgressMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/student/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, role, programme, cohort_id, enrollment_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        setMessage("Student profile could not be found.");
        return;
      }

      if (
        profile.role !== "student" ||
        profile.enrollment_status?.toLowerCase() !== "active"
      ) {
        setMessage("Your student enrolment is not active.");
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, title")
        .eq("id", courseId)
        .single();

      if (courseError || !courseData) {
        setMessage("Course not found or unavailable.");
        return;
      }

      // Verify that this student is enrolled in the requested course.
      const { data: enrollment, error: enrollmentError } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("student_id", user.id)
        .eq("course_id", courseId)
        .limit(1)
        .maybeSingle();

      if (enrollmentError) {
        console.error("Enrollment verification:", enrollmentError);
        setMessage("Unable to verify your course enrolment.");
        return;
      }

      if (!enrollment) {
        setMessage("You are not enrolled in this course.");
        return;
      }

      let moduleQuery = supabase
        .from("course_modules")
        .select("*")
        .eq("course_id", courseId)
        .eq("status", "published")
        .order("module_order", { ascending: true });

      if (profile.cohort_id) {
        moduleQuery = moduleQuery.or(
          `cohort_id.is.null,cohort_id.eq.${profile.cohort_id}`
        );
      } else {
        moduleQuery = moduleQuery.is("cohort_id", null);
      }

      const { data: moduleData, error: moduleError } =
        await moduleQuery;

      if (moduleError) {
        setMessage("Unable to load modules: " + moduleError.message);
        return;
      }

      const availableModules = (moduleData || []) as Module[];

      const moduleIds = availableModules.map((item) => item.id);

      let availableLessons: Lesson[] = [];

      if (moduleIds.length > 0) {
        const { data: lessonData, error: lessonError } = await supabase
          .from("course_lessons")
          .select("*")
          .in("module_id", moduleIds)
          .eq("status", "published")
          .order("lesson_number", { ascending: true });

        if (lessonError) {
          setMessage("Unable to load lessons: " + lessonError.message);
          return;
        }

        availableLessons = (lessonData || []) as Lesson[];
      }

      setCourse(courseData);
      setModules(availableModules as Module[]);
      setLessons(availableLessons);

      // Retrieve saved progress through the protected API.
      const progressResponse = await fetch(
        "/api/student/lesson-progress",
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const progressData = await progressResponse.json();

      if (progressResponse.ok && progressData.success) {
        const records: ProgressRecord[] = progressData.progress || [];

        const completedIds = records
          .filter((item) => item.is_completed)
          .map((item) => item.lesson_id);

        const validCompletedIds = completedIds.filter((id) =>
          availableLessons.some((lesson) => lesson.id === id)
        );

        setCompletedLessons(validCompletedIds);

        const nextLesson =
          availableLessons.find(
            (lesson) => !validCompletedIds.includes(lesson.id)
          ) || availableLessons[0];

        if (nextLesson) {
          setSelectedLesson(nextLesson);
          setExpandedModules([nextLesson.module_id]);
        }
      } else {
        setProgressMessage(
          progressData.error || "Progress could not be loaded."
        );

        if (availableLessons.length > 0) {
          setSelectedLesson(availableLessons[0]);
          setExpandedModules([availableLessons[0].module_id]);
        }
      }
    } catch (error) {
      console.error("Learning portal error:", error);
      setMessage("An unexpected error occurred while loading your course.");
    } finally {
      setLoading(false);
    }
  }

  async function toggleLessonCompletion() {
    if (!selectedLesson || savingProgress) return;

    const wasCompleted = completedLessons.includes(selectedLesson.id);
    const newStatus = !wasCompleted;

    setSavingProgress(true);
    setProgressMessage("");

    try {
      const response = await fetch("/api/student/lesson-progress", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lesson_id: selectedLesson.id,
          is_completed: newStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setProgressMessage(
          result.error || "Unable to save your lesson progress."
        );
        return;
      }

      setCompletedLessons((previous) =>
        newStatus
          ? [...new Set([...previous, selectedLesson.id])]
          : previous.filter((id) => id !== selectedLesson.id)
      );

      setProgressMessage(
        newStatus
          ? "Lesson completed! Your progress has been saved."
          : "Lesson marked as incomplete."
      );
    } catch (error) {
      console.error("Progress save error:", error);
      setProgressMessage("Network error. Please try again.");
    } finally {
      setSavingProgress(false);
    }
  }

  function toggleModule(moduleId: string) {
    setExpandedModules((previous) =>
      previous.includes(moduleId)
        ? previous.filter((id) => id !== moduleId)
        : [...previous, moduleId]
    );
  }

  function selectLesson(lesson: Lesson) {
    setSelectedLesson(lesson);

    if (!expandedModules.includes(lesson.module_id)) {
      setExpandedModules((previous) => [
        ...previous,
        lesson.module_id,
      ]);
    }

    setProgressMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function getVideoEmbed(url: string) {
    try {
      const parsed = new URL(url);

      if (parsed.hostname.includes("youtu.be")) {
        return `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}`;
      }

      if (parsed.hostname.includes("youtube.com")) {
        const videoId = parsed.searchParams.get("v");

        if (videoId) {
          return `https://www.youtube-nocookie.com/embed/${videoId}`;
        }

        if (parsed.pathname.startsWith("/embed/")) {
          return `https://www.youtube-nocookie.com${parsed.pathname}`;
        }
      }

      if (parsed.hostname.includes("vimeo.com")) {
        const videoId = parsed.pathname.split("/").filter(Boolean).pop();

        if (videoId && /^\d+$/.test(videoId)) {
          return `https://player.vimeo.com/video/${videoId}`;
        }
      }

      return null;
    } catch {
      return null;
    }
  }

  function navigateLesson(direction: number) {
    if (!selectedLesson) return;

    const index = lessons.findIndex(
      (lesson) => lesson.id === selectedLesson.id
    );

    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= lessons.length) return;

    selectLesson(lessons[nextIndex]);
  }

  const selectedIndex = lessons.findIndex(
    (lesson) => lesson.id === selectedLesson?.id
  );

  const selectedCompleted = selectedLesson
    ? completedLessons.includes(selectedLesson.id)
    : false;

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-8">
        <div className="text-center">
          <RefreshCw
            className="mx-auto mb-4 animate-spin text-[#12B6AE]"
            size={36}
          />
          <p className="font-semibold text-gray-700">
            Loading your learning portal...
          </p>
        </div>
      </main>
    );
  }

  if (message) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-8">
        <div className="mx-auto max-w-xl rounded-xl border bg-white p-8 text-center">
          <Lock
            className="mx-auto mb-4 text-[#082C8B]"
            size={40}
          />
          <h1 className="text-xl font-bold text-[#082C8B]">
            Learning Portal
          </h1>
          <p className="mt-3 text-gray-600">{message}</p>

          <button
            onClick={loadLearningContent}
            className="mt-6 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white"
          >
            Try Again
          </button>

          <div>
            <Link
              href="/student/dashboard"
              className="mt-4 inline-block text-sm text-[#082C8B]"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-gray-900">
      <header className="border-b bg-white px-5 py-5">
        <div className="mx-auto max-w-7xl">
          <Link
            href="/student/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B]"
          >
            <ArrowLeft size={17} />
            Student Dashboard
          </Link>

          <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#082C8B] md:text-3xl">
            {course?.title}
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            Your online learning classroom
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-4 md:p-8">
        {/* COURSE PROGRESS */}
        <section className="mb-6 rounded-2xl bg-[#082C8B] p-6 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-teal-200">
                YOUR LEARNING PROGRESS
              </p>

              <h2 className="mt-2 text-3xl font-extrabold">
                {progressPercentage}%
              </h2>

              <p className="mt-1 text-sm text-blue-100">
                {completedCount} of {lessons.length} lessons completed
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              {progressPercentage === 100 && lessons.length > 0 ? (
                <Award size={38} className="text-yellow-300" />
              ) : (
                <BookOpen size={38} className="text-teal-300" />
              )}
            </div>
          </div>

          <div className="mt-5 h-3 overflow-hidden rounded-full bg-blue-950">
            <div
              className="h-full rounded-full bg-[#12B6AE] transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>

          <p className="mt-3 text-xs text-blue-100">
            {progressPercentage === 100 && lessons.length > 0
              ? "Congratulations! You have completed all published lessons."
              : "Keep learning. Your completed lessons are saved automatically."}
          </p>
        </section>

        {progressMessage && (
          <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
            {progressMessage}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-[1fr_340px]">
          <section className="min-w-0">
            {selectedLesson ? (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                {/* VIDEO PLAYER */}
                <div className="aspect-video bg-gray-950">
                  {selectedLesson.video_url &&
                  getVideoEmbed(selectedLesson.video_url) ? (
                    <iframe
                      src={getVideoEmbed(selectedLesson.video_url)!}
                      title={selectedLesson.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : selectedLesson.video_url ? (
                    <div className="flex h-full items-center justify-center">
                      <a
                        href={selectedLesson.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-white px-5 py-3 font-semibold text-[#082C8B]"
                      >
                        <PlayCircle className="mr-2 inline" size={20} />
                        Open Lesson Video
                      </a>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-white">
                      <BookOpen
                        size={48}
                        className="mb-3 text-[#12B6AE]"
                      />
                      <p>No video available for this lesson.</p>
                    </div>
                  )}
                </div>

                <div className="p-5 md:p-7">
                  <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                    <span className="rounded-full bg-teal-50 px-3 py-1 font-semibold text-teal-800">
                      {selectedLesson.lesson_type || "Lesson"}
                    </span>

                    {selectedLesson.duration_minutes && (
                      <span className="flex items-center gap-1">
                        <Clock size={15} />
                        {selectedLesson.duration_minutes} minutes
                      </span>
                    )}

                    {selectedCompleted && (
                      <span className="flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 font-semibold text-green-700">
                        <CheckCircle2 size={15} />
                        Completed
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-2xl font-bold text-[#082C8B]">
                    {selectedLesson.title}
                  </h2>

                  {selectedLesson.description && (
                    <p className="mt-3 leading-7 text-gray-600">
                      {selectedLesson.description}
                    </p>
                  )}

                  {selectedLesson.content && (
                    <div className="mt-6 whitespace-pre-wrap border-t pt-6 leading-8 text-gray-700">
                      {selectedLesson.content}
                    </div>
                  )}

                  {selectedLesson.pdf_url && (
                    <a
                      href={selectedLesson.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 inline-flex items-center gap-3 rounded-lg border border-teal-200 bg-teal-50 p-4 font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      <FileText size={23} />
                      Download Lesson PDF
                    </a>
                  )}

                  {/* COMPLETION BUTTON */}
                  <div className="mt-8 border-t pt-6">
                    <button
                      onClick={toggleLessonCompletion}
                      disabled={savingProgress}
                      className={`flex w-full items-center justify-center gap-3 rounded-xl px-6 py-4 font-bold text-white transition disabled:opacity-60 ${
                        selectedCompleted
                          ? "bg-green-600 hover:bg-green-700"
                          : "bg-[#12B6AE] hover:bg-teal-600"
                      }`}
                    >
                      {savingProgress ? (
                        <Loader2 size={20} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={20} />
                      )}

                      {savingProgress
                        ? "Saving Progress..."
                        : selectedCompleted
                          ? "Mark as Incomplete"
                          : "Mark Lesson as Completed"}
                    </button>
                  </div>

                  {/* PREVIOUS AND NEXT */}
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <button
                      onClick={() => navigateLesson(-1)}
                      disabled={selectedIndex <= 0}
                      className="rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 disabled:opacity-30"
                    >
                      Previous Lesson
                    </button>

                    <button
                      onClick={() => navigateLesson(1)}
                      disabled={selectedIndex >= lessons.length - 1}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white disabled:opacity-30"
                    >
                      Next Lesson
                      <ChevronRight size={17} />
                    </button>
                  </div>

                  <p className="mt-4 text-center text-xs text-gray-400">
                    Lesson {selectedIndex + 1} of {lessons.length}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border bg-white p-10 text-center">
                <BookOpen
                  size={45}
                  className="mx-auto mb-4 text-[#12B6AE]"
                />
                <h2 className="text-xl font-bold text-[#082C8B]">
                  No lessons available yet
                </h2>
                <p className="mt-2 text-gray-500">
                  Published lessons will appear here when your instructor adds them.
                </p>
              </div>
            )}
          </section>

          {/* COURSE CONTENTS */}
          <aside className="h-fit rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h2 className="text-lg font-bold text-[#082C8B]">
                Course Contents
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {modules.length} modules · {lessons.length} lessons
              </p>

              <div className="mt-4 flex justify-between text-xs font-semibold text-gray-500">
                <span>Course completion</span>
                <span>{progressPercentage}%</span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-[#12B6AE] transition-all"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {modules.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No published modules available.
              </p>
            ) : (
              <div className="space-y-3">
                {modules.map((module, index) => {
                  const moduleLessons = lessons.filter(
                    (lesson) => lesson.module_id === module.id
                  );

                  const moduleCompleted = moduleLessons.filter(
                    (lesson) => completedLessons.includes(lesson.id)
                  ).length;

                  const expanded = expandedModules.includes(module.id);

                  return (
                    <div
                      key={module.id}
                      className="overflow-hidden rounded-lg border border-gray-200"
                    >
                      <button
                        onClick={() => toggleModule(module.id)}
                        className="flex w-full items-center justify-between gap-3 bg-gray-50 p-4 text-left hover:bg-teal-50"
                      >
                        <div>
                          <p className="text-xs font-semibold uppercase text-teal-700">
                            Module {module.module_number ?? index + 1}
                          </p>

                          <p className="mt-1 font-bold text-gray-800">
                            {module.title}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {moduleCompleted} / {moduleLessons.length} completed
                          </p>
                        </div>

                        {expanded ? (
                          <ChevronDown size={19} />
                        ) : (
                          <ChevronRight size={19} />
                        )}
                      </button>

                      {expanded && (
                        <div className="divide-y">
                          {moduleLessons.map((lesson) => {
                            const active = selectedLesson?.id === lesson.id;
                            const completed = completedLessons.includes(lesson.id);

                            return (
                              <button
                                key={lesson.id}
                                onClick={() => selectLesson(lesson)}
                                className={`flex w-full items-start gap-3 p-4 text-left transition ${
                                  active
                                    ? "bg-teal-50 text-[#082C8B]"
                                    : "text-gray-700 hover:bg-gray-50"
                                }`}
                              >
                                {completed ? (
                                  <CheckCircle2
                                    size={19}
                                    className="mt-0.5 shrink-0 text-green-600"
                                  />
                                ) : (
                                  <Circle
                                    size={19}
                                    className="mt-0.5 shrink-0 text-gray-400"
                                  />
                                )}

                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold">
                                    {lesson.title}
                                  </span>

                                  {lesson.duration_minutes && (
                                    <span className="mt-1 block text-xs text-gray-500">
                                      {lesson.duration_minutes} min
                                    </span>
                                  )}

                                  {completed && (
                                    <span className="mt-1 block text-xs font-semibold text-green-600">
                                      Completed
                                    </span>
                                  )}
                                </span>
                              </button>
                            );
                          })}

                          {moduleLessons.length === 0 && (
                            <p className="p-4 text-xs text-gray-500">
                              No published lessons in this module.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <button
              onClick={loadLearningContent}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw size={16} />
              Refresh Course
            </button>
          </aside>
        </div>
      </div>

      <footer className="border-t bg-white p-5 text-center text-sm text-gray-500">
        MedCraft Telehealth Academy · Bridging Skills to Virtual Healthcare
      </footer>
    </main>
  );
}

// Keep useParams inside the component rendered beneath Suspense.
export default function StudentLearningPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-8">
          <div className="text-center">
            <RefreshCw
              className="mx-auto mb-4 animate-spin text-[#12B6AE]"
              size={36}
            />
            <p className="font-semibold text-gray-700">
              Loading your learning portal...
            </p>
          </div>
        </main>
      }
    >
      <StudentLearningContent />
    </Suspense>
  );
}

