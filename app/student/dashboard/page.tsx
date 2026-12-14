
"use client";
import { Bell,
  Trophy,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import Link from "next/link";

import {
  BookOpen,
  Video,
  CalendarDays,
  Clock,
  CheckCircle2,
  Circle,
  GraduationCap,
  ClipboardList,
  Award,
  LogOut,
  RefreshCw,
  PlayCircle,
  ExternalLink,
  LayoutDashboard,
  AlertCircle,
  Menu,
  X,
  Loader2,
  FileText,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

// =====================================================
// TYPES
// =====================================================

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  programme: string | null;
  role: string;
};

type Enrollment = {
  id: string;
  course_id: string;
  cohort_id: string | null;
  payment_status: string;
  enrollment_status: string;
};

type CohortLiveClass = {
  id: string;
  title: string;
  description: string | null;
  course_id: string | null;
  cohort_id: string;
  join_url: string | null;
  scheduled_at: string | null;
  start_time: string | null;
  duration_minutes: number;
  timezone: string;
  status: string;
  live_started_at: string | null;
  live_ended_at: string | null;
};

type CohortClassResource = {
  id: string;
  live_class_id: string;
  class_title: string;
  title: string;
  description: string | null;
  resource_type: string;
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
  signed_url: string;
  download_url: string;
};

function formatCohortClassDate(value: string | null | undefined) {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(date);
}

type Course = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string;
};

type Module = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  module_number: number;
  module_order: number;
  status: string;
  cohort_id: string | null;
};

type CourseLesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_type: string;
  lesson_number: number;
  duration_minutes: number | null;
  status: string;
};

type LiveSession = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  duration_minutes: number | null;
  lesson_order: number;
  lesson_type: string;
  status: string;
  zoom_meeting_url: string | null;
  session_date: string | null;
  session_time: string | null;
  recording_url: string | null;
  recording_available: boolean | null;
};

type Assessment = {
  id: string;
  course_id: string | null;
  cohort_id: string | null;
  title: string;
  description: string | null;
  assessment_type: string | null;
  total_marks: number | null;
  pass_mark: number | null;
  duration_minutes: number | null;
  status: string | null;
};

type Result = {
  id: string;
  assessment_id: string;
  score: number | null;
  total_marks: number | null;
  percentage: number | null;
  result_status: string | null;
  submitted_at: string | null;
};

type Progress = {
  id: string;
  lesson_id: string;
  completed: boolean;
};

type Tab =
  | "overview"
  | "courses"
  | "live"
  | "zoom"
  | "recordings"
  | "materials"
  | "assessments"
  | "results";

// =====================================================
// DASHBOARD
// =====================================================

export default function StudentDashboard() {
  const [supabase] = useState(() => createClient());

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [liveSessions, setLiveSessions] =
    useState<LiveSession[]>([]);

  const [cohortLiveClasses, setCohortLiveClasses] =
    useState<CohortLiveClass[]>([]);
  const [cohortLiveClassesError, setCohortLiveClassesError] = useState("");
  const [classResources, setClassResources] =
    useState<CohortClassResource[]>([]);
  const [classResourcesError, setClassResourcesError] = useState("");
  const [classResourcesMessage, setClassResourcesMessage] = useState("");

  const [assessments, setAssessments] =
    useState<Assessment[]>([]);

  const [results, setResults] = useState<Result[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);

  const [enrollments, setEnrollments] =
    useState<Enrollment[]>([]);

  const [studentId, setStudentId] = useState("");

  const [activeTab, setActiveTab] =
    useState<Tab>("overview");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // Avoid evaluating the current time during prerendering.
  const [currentTime, setCurrentTime] =
    useState<number | null>(null);

  // ===================================================
  // NAVIGATION
  // ===================================================

  const navigation = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard,
    },
    {
      id: "courses",
      label: "My Courses",
      icon: BookOpen,
    },
    {
      id: "live",
      label: "Course Sessions",
      icon: Video,
    },
    {
      id: "zoom",
      label: "Zoom Live Classes",
      icon: CalendarDays,
    },
    {
      id: "recordings",
      label: "Recordings",
      icon: PlayCircle,
    },
    {
      id: "materials",
      label: "Class Materials",
      icon: FileText,
    },
    {
      id: "assessments",
      label: "Assessments",
      icon: ClipboardList,
    },
    {
      id: "results",
      label: "My Results",
      icon: Award,
    },
  ] as const;

  // ===================================================
  // LOAD STUDENT DASHBOARD
  // ===================================================

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/student/login";
        return;
      }

      setStudentId(user.id);

      // -----------------------------------------------
      // LOAD STUDENT PROFILE
      // -----------------------------------------------

      const {
        data: profileData,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profileData) {
        setProfile(null);

        setMessage(
          "Your student profile has not been created. Please contact the academy."
        );

        return;
      }

      if (
        String(profileData.role).toLowerCase() !== "student"
      ) {
        await supabase.auth.signOut();

        window.location.href = "/student/login";
        return;
      }

      setProfile(profileData as Profile);

      // -----------------------------------------------
      // LOAD COHORT ZOOM CLASSES AND PUBLISHED RESOURCES
      // These APIs use the paid/active profile cohort as the primary access
      // source, so the student dashboard still works even if a duplicate
      // course_enrollments row does not exist.
      // -----------------------------------------------
      setCohortLiveClassesError("");
      setClassResourcesError("");
      setClassResourcesMessage("");

      const {
        data: { session: studentSession },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        throw sessionError;
      }

      if (!studentSession?.access_token) {
        window.location.href = "/student/login";
        return;
      }

      const studentApiHeaders = {
        Authorization: `Bearer ${studentSession.access_token}`,
      };

      // Keep both requests independent: a live timetable error must not hide
      // uploaded recordings or PDFs, and vice versa.
      const [liveClassesResponse, resourcesResponse] = await Promise.allSettled([
        fetch("/api/student/live-classes", {
          method: "GET",
          headers: studentApiHeaders,
          cache: "no-store",
        }),
        fetch("/api/student/live-class-resources", {
          method: "GET",
          headers: studentApiHeaders,
          cache: "no-store",
        }),
      ]);

      if (liveClassesResponse.status === "fulfilled") {
        try {
          const response = liveClassesResponse.value;
          const result = await response.json().catch(() => ({}));
          if (response.status === 401) {
            window.location.href = "/student/login";
            return;
          }
          if (!response.ok || !result.success) {
            throw new Error(result.error || "Unable to load cohort Zoom classes.");
          }
          setCohortLiveClasses(
            Array.isArray(result.liveClasses) ? result.liveClasses : []
          );
        } catch (portalError) {
          setCohortLiveClasses([]);
          setCohortLiveClassesError(
            portalError instanceof Error
              ? portalError.message
              : "Unable to load your cohort Zoom classes."
          );
        }
      } else {
        setCohortLiveClasses([]);
        setCohortLiveClassesError("Unable to connect to the Zoom class service.");
      }

      if (resourcesResponse.status === "fulfilled") {
        try {
          const response = resourcesResponse.value;
          const result = await response.json().catch(() => ({}));
          if (response.status === 401) {
            window.location.href = "/student/login";
            return;
          }
          if (!response.ok || !result.success) {
            throw new Error(result.error || "Unable to load class recordings and materials.");
          }
          setClassResources(
            Array.isArray(result.resources) ? result.resources : []
          );
          setClassResourcesMessage(String(result.message || ""));
        } catch (portalError) {
          setClassResources([]);
          setClassResourcesError(
            portalError instanceof Error
              ? portalError.message
              : "Unable to load your class recordings and materials."
          );
        }
      } else {
        setClassResources([]);
        setClassResourcesError("Unable to connect to the class materials service.");
      }

      // -----------------------------------------------
      // LOAD PAID AND ACTIVE ENROLMENTS
      // -----------------------------------------------

      const {
        data: enrollmentData,
        error: enrollmentError,
      } = await supabase
        .from("course_enrollments")
        .select("*")
        .eq("student_id", user.id)
        .eq("payment_status", "paid")
        .eq("enrollment_status", "active");

      if (enrollmentError) throw enrollmentError;

      const activeEnrollments =
        (enrollmentData || []) as Enrollment[];

      setEnrollments(activeEnrollments);

      if (activeEnrollments.length === 0) {
        setCourses([]);
        setModules([]);
        setLessons([]);
        setLiveSessions([]);
        setAssessments([]);
        setResults([]);
        setProgress([]);

        return;
      }

      const courseIds = [
        ...new Set(
          activeEnrollments.map(
            (item) => item.course_id
          )
        ),
      ];

      const cohortIds = [
        ...new Set(
          activeEnrollments
            .map((item) => item.cohort_id)
            .filter(
              (id): id is string => Boolean(id)
            )
        ),
      ];

      // -----------------------------------------------
      // LOAD PUBLISHED COURSES
      // -----------------------------------------------

      const {
        data: courseData,
        error: courseError,
      } = await supabase
        .from("courses")
        .select("*")
        .in("id", courseIds)
        .eq("status", "published");

      if (courseError) throw courseError;

      setCourses((courseData || []) as Course[]);

      // -----------------------------------------------
      // LOAD PUBLISHED MODULES
      // -----------------------------------------------

      let moduleQuery = supabase
        .from("course_modules")
        .select("*")
        .in("course_id", courseIds)
        .eq("status", "published");

      if (cohortIds.length > 0) {
        moduleQuery = moduleQuery.or(
          `cohort_id.is.null,cohort_id.in.(${cohortIds.join(",")})`
        );
      } else {
        moduleQuery = moduleQuery.is(
          "cohort_id",
          null
        );
      }

      const {
        data: moduleData,
        error: moduleError,
      } = await moduleQuery.order("module_order");

      if (moduleError) throw moduleError;

      const moduleList =
        (moduleData || []) as Module[];

      setModules(moduleList);

      const moduleIds = moduleList.map(
        (item) => item.id
      );

      // -----------------------------------------------
      // LOAD COURSE LESSONS
      // -----------------------------------------------

      let lessonList: CourseLesson[] = [];

      if (moduleIds.length > 0) {
        const {
          data: lessonData,
          error: lessonError,
        } = await supabase
          .from("course_lessons")
          .select("*")
          .in("module_id", moduleIds)
          .eq("status", "published")
          .order("lesson_number");

        if (lessonError) throw lessonError;

        lessonList =
          (lessonData || []) as CourseLesson[];
      }

      setLessons(lessonList);

      // -----------------------------------------------
      // LOAD EXISTING COURSE LIVE SESSIONS
      // -----------------------------------------------

      let sessionList: LiveSession[] = [];

      if (moduleIds.length > 0) {
        const {
          data: sessionData,
          error: sessionError,
        } = await supabase
          .from("lessons")
          .select("*")
          .in("module_id", moduleIds)
          .eq("status", "published")
          .order("lesson_order");

        if (sessionError) throw sessionError;

        sessionList =
          (sessionData || []) as LiveSession[];
      }

      setLiveSessions(sessionList);

      // -----------------------------------------------
      // LOAD PUBLISHED ASSESSMENTS
      // -----------------------------------------------

      let assessmentQuery = supabase
        .from("assessments")
        .select("*")
        .in("course_id", courseIds)
        .eq("status", "published");

      if (cohortIds.length > 0) {
        assessmentQuery = assessmentQuery.or(
          `cohort_id.is.null,cohort_id.in.(${cohortIds.join(",")})`
        );
      } else {
        assessmentQuery = assessmentQuery.is(
          "cohort_id",
          null
        );
      }

      const {
        data: assessmentData,
        error: assessmentError,
      } = await assessmentQuery;

      if (assessmentError) throw assessmentError;

      setAssessments(
        (assessmentData || []) as Assessment[]
      );

      // -----------------------------------------------
      // LOAD STUDENT ASSESSMENT RESULTS
      // -----------------------------------------------

      const {
        data: resultData,
        error: resultError,
      } = await supabase
        .from("assessment_results")
        .select("*")
        .eq("student_id", user.id)
        .order("submitted_at", {
          ascending: false,
        });

      if (resultError) throw resultError;

      setResults((resultData || []) as Result[]);

      // -----------------------------------------------
      // LOAD LESSON PROGRESS
      // -----------------------------------------------

      if (lessonList.length > 0) {
        const lessonIds = lessonList.map(
          (item) => item.id
        );

        const {
          data: progressData,
          error: progressError,
        } = await supabase
          .from("lesson_progress")
          .select("id, lesson_id, completed")
          .eq("student_id", user.id)
          .in("lesson_id", lessonIds);

        if (progressError) throw progressError;

        setProgress(
          (progressData || []) as Progress[]
        );
      } else {
        setProgress([]);
      }

    } catch (error: unknown) {
      console.error(
        "Student dashboard loading error:",
        error
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";

      setMessage(
        "Unable to load your dashboard: " + errorMessage
      );

    } finally {
      setLoading(false);
    }
  }, [supabase]);

  // ===================================================
  // INITIALIZE DASHBOARD
  // ===================================================

  useEffect(() => {
    setCurrentTime(Date.now());
    void loadDashboard();
  }, [loadDashboard]);

  // Keep cohort Zoom links and signed resource URLs current while the student
  // leaves the dashboard open. Newly published recordings/PDFs appear without
  // requiring a full page reload.
  useEffect(() => {
    if (!studentId) return;

    const refreshCohortContent = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;

        const headers = { Authorization: `Bearer ${session.access_token}` };
        const [classesResponse, resourcesResponse] = await Promise.allSettled([
          fetch("/api/student/live-classes", { headers, cache: "no-store" }),
          fetch("/api/student/live-class-resources", { headers, cache: "no-store" }),
        ]);

        if (classesResponse.status === "fulfilled") {
          const response = classesResponse.value;
          const result = await response.json().catch(() => ({}));
          if (response.ok && result.success) {
            setCohortLiveClasses(Array.isArray(result.liveClasses) ? result.liveClasses : []);
            setCohortLiveClassesError("");
          }
        }

        if (resourcesResponse.status === "fulfilled") {
          const response = resourcesResponse.value;
          const result = await response.json().catch(() => ({}));
          if (response.ok && result.success) {
            setClassResources(Array.isArray(result.resources) ? result.resources : []);
            setClassResourcesMessage(String(result.message || ""));
            setClassResourcesError("");
          }
        }
      } catch (refreshError) {
        console.warn("MedCraft cohort dashboard refresh failed:", refreshError);
      }
    };

    const intervalId = window.setInterval(() => {
      void refreshCohortContent();
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [studentId, supabase]);

  // ===================================================
  // MARK LESSON COMPLETE / INCOMPLETE
  // ===================================================

  async function toggleLesson(
    lesson: CourseLesson
  ) {
    if (!studentId || saving) return;

    setSaving(lesson.id);
    setMessage("");

    try {
      const existing = progress.find(
        (item) => item.lesson_id === lesson.id
      );

      const completed = !existing?.completed;
      const now = new Date().toISOString();

      const { error } = await supabase
        .from("lesson_progress")
        .upsert(
          {
            student_id: studentId,
            lesson_id: lesson.id,
            completed,
            completed_at: completed ? now : null,
            last_accessed_at: now,
          },
          {
            onConflict: "student_id,lesson_id",
          }
        );

      if (error) throw error;

      await loadDashboard();

    } catch (error: unknown) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update lesson progress."
      );

    } finally {
      setSaving(null);
    }
  }

  // ===================================================
  // LOGOUT
  // ===================================================

  async function logout() {
    await supabase.auth.signOut();
    window.location.href = "/student/login";
  }

  // ===================================================
  // LEARNING PROGRESS
  // ===================================================

  const completedLessonIds = useMemo(
    () =>
      new Set(
        progress
          .filter((item) => item.completed)
          .map((item) => item.lesson_id)
      ),
    [progress]
  );

  const completedLessons =
    completedLessonIds.size;

  const totalLessons = lessons.length;

  const progressPercentage =
    totalLessons > 0
      ? Math.round(
          (completedLessons / totalLessons) * 100
        )
      : 0;

  // ===================================================
  // RECORDED SESSIONS
  // ===================================================

  const recordedLessons = liveSessions.filter(
    (lesson) =>
      lesson.recording_available &&
      Boolean(lesson.recording_url)
  );

  const cohortRecordings = classResources.filter(
    (resource) => String(resource.resource_type).toLowerCase() === "recording"
  );

  const cohortMaterials = classResources.filter(
    (resource) => String(resource.resource_type).toLowerCase() !== "recording"
  );

  // ===================================================
  // UPCOMING LEGACY COURSE SESSIONS
  // ===================================================

  const upcomingSessions = liveSessions
    .filter((lesson) => {
      if (
        !lesson.zoom_meeting_url ||
        !lesson.session_date ||
        currentTime === null
      ) {
        return false;
      }

      const timestamp = new Date(
        `${lesson.session_date}T${lesson.session_time || "00:00"}`
      ).getTime();

      return (
        Number.isFinite(timestamp) &&
        timestamp >= currentTime
      );
    })
    .sort((a, b) =>
      `${a.session_date} ${a.session_time || ""}`.localeCompare(
        `${b.session_date} ${b.session_time || ""}`
      )
    );

  // ===================================================
  // LOADING SCREEN
  // ===================================================

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">

        <div className="text-center">

          <Loader2
            size={42}
            className="mx-auto animate-spin text-[#082C8B]"
          />

          <p className="mt-4 font-semibold text-[#082C8B]">
            Loading your learning portal...
          </p>

        </div>

      </main>
    );
  }

  // ===================================================
  // PROFILE ERROR
  // ===================================================

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-6">

        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow">

          <AlertCircle
            className="mx-auto mb-4 text-amber-500"
            size={40}
          />

          <h1 className="text-xl font-bold text-[#082C8B]">
            Student Profile Required
          </h1>

          <p className="mt-3 text-sm text-slate-600">
            {message}
          </p>

          <button
            onClick={logout}
            className="mt-6 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white"
          >
            Sign Out
          </button>
            <Link
              href="/student/account-settings"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-50"
            >
              Profile & Settings
            </Link>

        </div>

      </main>
    );
  }

  // ===================================================
  // MAIN DASHBOARD
  // ===================================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-slate-900">

      {/* =================================================
          HEADER
      ================================================= */}

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-8">

          <div>

            <h1 className="text-xl font-extrabold text-[#082C8B]">
              MedCraft
            </h1>

            <p className="text-xs text-[#12B6AE]">
              Telehealth Academy
            </p>

          </div>

          <div className="hidden items-center gap-5 md:flex">

            <span className="text-sm font-medium text-slate-600">
              Welcome, {profile.full_name || "Student"}
            </span>

            <button
              onClick={logout}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              <LogOut size={16} />
              Sign Out
            </button>

          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="rounded-lg border p-2 md:hidden"
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

        </div>

        {/* =================================================
            MOBILE NAVIGATION
        ================================================= */}
 <Link href="/student/notifications" className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 font-semibold hover:border-[#12B6AE] hover:bg-teal-50">
    <Bell className="text-[#082C8B]" size={21} />
    <span className="text-sm">Notification Centre</span>
  </Link>
        {menuOpen && (
          <div className="border-t bg-white p-4 md:hidden">

            <div className="space-y-1">

              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold ${
                      activeTab === item.id
                        ? "bg-blue-50 text-[#082C8B]"
                        : "text-slate-600 hover:bg-blue-50"
                    }`}
                  >
                    <Icon size={18} />
                    {item.label}
                  </button>
                );
              })}

              <Link
                href="/student/assessments"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-blue-50"
              >
                <ClipboardList size={18} />
                Examinations
                <ExternalLink size={14} className="ml-auto" />
              </Link>

              <Link
                href="/student/exam-results"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-blue-50"
              >
                <Award size={18} />
                Examination Results
                <ExternalLink size={14} className="ml-auto" />
              </Link>

              <Link
                href="/student/certificates"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-blue-50"
              >
                <GraduationCap size={18} />
                My Certificates
                <ExternalLink size={14} className="ml-auto" />
              </Link>

              {/* NEW ZOOM LIVE CLASSES LINK */}

              <Link
                href="/student/live-classes"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-lg bg-teal-50 px-4 py-3 text-sm font-bold text-[#082C8B] hover:bg-teal-100"
              >
                <Video size={19} className="text-[#12B6AE]" />
                Full Zoom Timetable
                <ExternalLink size={14} className="ml-auto" />
              </Link>

            </div>

            <div className="my-4 border-t border-slate-100" />

            <button
              onClick={logout}
              className="mt-2 flex w-full items-center gap-3 px-4 py-3 text-red-600"
            >
              <LogOut size={18} />
              Sign Out
            </button>

          </div>
        )}

      </header>

      {/* =================================================
          DASHBOARD BODY
      ================================================= */}

      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8 md:px-8">

        {/* =================================================
            DESKTOP SIDEBAR
        ================================================= */}

        <aside className="hidden w-64 shrink-0 md:block">

          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

            <p className="mb-4 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Student Portal
            </p>

            <nav className="space-y-2">

              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                      activeTab === item.id
                        ? "bg-[#082C8B] text-white"
                        : "text-slate-600 hover:bg-blue-50 hover:text-[#082C8B]"
                    }`}
                  >
                    <Icon size={19} />
                    {item.label}
                  </button>
                );
              })}

              <Link
                href="/student/assessments"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-[#082C8B]"
              >
                <ClipboardList size={19} />
                <span className="flex-1">Examinations</span>
                <ExternalLink size={14} />
              </Link>

              <Link
                href="/student/exam-results"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-[#082C8B]"
              >
                <Award size={19} />
                <span className="flex-1">Examination Results</span>
                <ExternalLink size={14} />
              </Link>

              <Link
                href="/student/certificates"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-[#082C8B]"
              >
                <GraduationCap size={19} />
                <span className="flex-1">My Certificates</span>
                <ExternalLink size={14} />
              </Link>

              {/* NEW ZOOM LIVE CLASSES SIDEBAR LINK */}

              <Link
                href="/student/live-classes"
                className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-bold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-100"
              >
                <Video
                  size={19}
                  className="text-[#12B6AE]"
                />

                <span className="flex-1">
                  Full Zoom Timetable
                </span>

                <ExternalLink size={14} />
              </Link>

            </nav>

            {/* LEARNING REMINDER */}

            <div className="mt-8 rounded-xl bg-blue-50 p-4">

              <GraduationCap
                className="mb-2 text-[#082C8B]"
                size={25}
              />

              <p className="text-sm font-bold text-[#082C8B]">
                Keep Learning!
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-600">
                Complete your lessons and stay on track with your training.
              </p>

            </div>

            {/* LIVE CLASS SHORTCUT */}

            <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-4">

              <Video
                className="mb-2 text-[#12B6AE]"
                size={25}
              />

              <p className="text-sm font-bold text-[#082C8B]">
                Attend Live Classes
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-600">
                View your scheduled Zoom classes and join your instructor online.
              </p>

              <Link
                href="/student/live-classes"
                className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-3 py-2 text-xs font-bold text-white hover:bg-blue-900"
              >
                Open Zoom Classes
                <ExternalLink size={14} />
              </Link>

            </div>

          </div>

        </aside>

        {/* =================================================
            MAIN CONTENT
        ================================================= */}

        <section className="min-w-0 flex-1">

          {/* =================================================
              HERO
          ================================================= */}

          <div
            className="relative mb-8 min-h-[300px] overflow-hidden rounded-3xl bg-[#082C8B] bg-cover bg-center shadow-xl md:min-h-[340px]"
            style={{
              backgroundImage:
                "linear-gradient(90deg, rgba(8,44,139,0.94), rgba(8,44,139,0.65)), url('/images/medva-background.jpg')",
            }}
          >

            <div className="flex min-h-[300px] flex-col justify-center p-7 md:min-h-[340px] md:p-12">

              <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-teal-200">
                <GraduationCap size={16} />
                MEDCRAFT TELEHEALTH ACADEMY
              </div>

              <h2 className="max-w-2xl text-3xl font-extrabold leading-tight text-white md:text-5xl">
                Welcome back, {profile.full_name?.split(" ")[0] || "Student"}!
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100 md:text-base">
                Continue your journey towards becoming a skilled Medical Virtual Assistant. Access your classes, complete lessons and build your future in virtual healthcare.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">

                <button
                  onClick={() => setActiveTab("courses")}
                  className="flex items-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-3 text-sm font-bold text-white"
                >
                  <BookOpen size={18} />
                  Continue Learning
                </button>

                {/* HERO ZOOM BUTTON */}

                <Link
                  href="/student/live-classes"
                  className="flex items-center gap-2 rounded-xl border border-white/50 bg-white/10 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <Video size={18} />
                  View Zoom Live Classes
                  <ExternalLink size={15} />
                </Link>

              </div>

            </div>

          </div>

          {/* =================================================
              DASHBOARD NOTIFICATIONS
          ================================================= */}

          {message && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">

              <AlertCircle
                size={19}
                className="shrink-0"
              />

              <p>{message}</p>

            </div>
          )}

          {/* =================================================
              OVERVIEW TAB
          ================================================= */}

          {activeTab === "overview" && (

            <div className="space-y-7">

              {/* STATISTICS */}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">

                {[
                  {
                    label: "My Courses",
                    value: courses.length,
                    icon: BookOpen,
                  },
                  {
                    label: "Total Lessons",
                    value: totalLessons,
                    icon: GraduationCap,
                  },
                  {
                    label: "Completed Lessons",
                    value: completedLessons,
                    icon: CheckCircle2,
                  },
                  {
                    label: "Cohort Zoom Classes",
                    value: cohortLiveClasses.length,
                    icon: Video,
                  },
                  {
                    label: "Recordings & Materials",
                    value: classResources.length + recordedLessons.length,
                    icon: FileText,
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >

                      <div className="flex items-center justify-between">

                        <div>

                          <p className="text-sm text-slate-500">
                            {item.label}
                          </p>

                          <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                            {item.value}
                          </p>

                        </div>

                        <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                          <Icon size={24} />
                        </div>

                      </div>

                    </div>
                  );
                })}

              </div>

              {/* EXAMINATIONS AND CERTIFICATES QUICK ACCESS */}
              <div className="grid gap-4 md:grid-cols-3">
                <Link
                  href="/student/assessments"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md"
                >
                  <div className="mb-3 inline-flex rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                    <ClipboardList size={23} />
                  </div>
                  <h3 className="font-extrabold text-[#082C8B]">Examinations</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">View available examinations and complete your assessments.</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#12B6AE]">Open examinations <ExternalLink size={14} /></span>
                </Link>

                <Link
                  href="/student/exam-results"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md"
                >
                  <div className="mb-3 inline-flex rounded-xl bg-teal-50 p-3 text-[#12B6AE]">
                    <Award size={23} />
                  </div>
                  <h3 className="font-extrabold text-[#082C8B]">Examination Results</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Review your examination performance and published scores.</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#12B6AE]">View results <ExternalLink size={14} /></span>
                </Link>

                <Link
                  href="/student/certificates"
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md"
                >
                  <div className="mb-3 inline-flex rounded-xl bg-amber-50 p-3 text-amber-700">
                    <GraduationCap size={23} />
                  </div>
                  <h3 className="font-extrabold text-[#082C8B]">My Certificates</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Access issued certificates, download them and share verification links.</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#12B6AE]">View certificates <ExternalLink size={14} /></span>
                </Link>
              </div>

              {/* LEARNING PROGRESS */}

              <div className="rounded-2xl bg-[#082C8B] p-6 text-white md:p-8">

                <p className="text-sm font-semibold text-teal-200">
                  YOUR LEARNING JOURNEY
                </p>

                <div className="mt-2 flex flex-col justify-between gap-5 md:flex-row md:items-center">

                  <div>

                    <h2 className="text-2xl font-bold">
                      Track Your Progress
                    </h2>

                    <p className="mt-2 text-sm text-blue-100">
                      You have completed {completedLessons} of {totalLessons} lessons.
                    </p>

                  </div>

                  <div>

                    <p className="text-4xl font-extrabold">
                      {progressPercentage}%
                    </p>

                    <p className="text-sm text-blue-100">
                      Course Progress
                    </p>

                  </div>

                </div>

                <div className="mt-6 h-3 overflow-hidden rounded-full bg-blue-950">

                  <div
                    className="h-full rounded-full bg-[#12B6AE] transition-all"
                    style={{
                      width: `${progressPercentage}%`,
                    }}
                  />

                </div>

                <button
                  onClick={() => setActiveTab("courses")}
                  className="mt-6 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#082C8B]"
                >
                  Continue Learning
                </button>

              </div>

              {/* PROGRAMME AND LIVE CLASSES */}

              <div className="grid gap-6 lg:grid-cols-2">

                {/* MY PROGRAMME */}

                <div className="rounded-2xl border border-slate-200 bg-white p-6">

                  <h2 className="mb-5 font-bold text-[#082C8B]">
                    My Programme
                  </h2>

                  {courses.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No active programme available.
                    </p>
                  ) : (
                    courses.map((course) => {

                      const courseModules = modules.filter(
                        (item) =>
                          item.course_id === course.id
                      );

                      const courseModuleIds =
                        courseModules.map(
                          (item) => item.id
                        );

                      const courseLessons = lessons.filter(
                        (item) =>
                          courseModuleIds.includes(
                            item.module_id
                          )
                      );

                      const courseCompleted =
                        courseLessons.filter(
                          (item) =>
                            completedLessonIds.has(item.id)
                        ).length;

                      const coursePercentage =
                        courseLessons.length > 0
                          ? Math.round(
                              (courseCompleted /
                                courseLessons.length) * 100
                            )
                          : 0;

                      return (
                        <div
                          key={course.id}
                          className="mb-4 rounded-xl bg-slate-50 p-4"
                        >

                          <h3 className="font-bold text-slate-800">
                            {course.title}
                          </h3>

                          <p className="mt-2 text-sm text-slate-500">
                            {course.description ||
                              "Your enrolled training programme."}
                          </p>

                          <span className="mt-3 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                            Active Enrolment
                          </span>

                          <div className="mt-4 flex items-center justify-between text-xs font-semibold text-slate-600">

                            <span>
                              {courseCompleted} of {courseLessons.length} lessons completed
                            </span>

                            <span>{coursePercentage}%</span>

                          </div>

                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">

                            <div
                              className="h-full rounded-full bg-[#12B6AE]"
                              style={{
                                width: `${coursePercentage}%`,
                              }}
                            />

                          </div>

                          <Link
                            href={`/student/learn/${course.id}`}
                            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"
                          >
                            <BookOpen size={18} />
                            Continue Learning
                          </Link>

                        </div>
                      );
                    })
                  )}

                  <p className="mt-3 text-xs text-slate-500">
                    {profile.programme ||
                      "Medical Virtual Assistant Training"}
                  </p>

                </div>

                {/* EXISTING COURSE LIVE SESSIONS */}

                <div className="rounded-2xl border border-slate-200 bg-white p-6">

                  <div className="mb-5 flex items-center justify-between">

                    <h2 className="font-bold text-[#082C8B]">
                      Course Live Sessions
                    </h2>

                    <CalendarDays className="text-[#12B6AE]" />

                  </div>

                  {upcomingSessions.length === 0 ? (

                    <p className="text-sm text-slate-500">
                      No course-linked sessions are available.
                    </p>

                  ) : (
                    upcomingSessions.slice(0, 3).map((lesson) => (

                      <div
                        key={lesson.id}
                        className="mb-4 rounded-xl border border-slate-100 p-4"
                      >

                        <h3 className="font-bold">
                          {lesson.title}
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                          {lesson.session_date}
                          {lesson.session_time
                            ? ` • ${lesson.session_time}`
                            : ""}
                        </p>

                        <a
                          href={lesson.zoom_meeting_url || "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#12B6AE] px-4 py-2 text-sm font-bold text-white"
                        >
                          Join Course Session
                          <ExternalLink size={15} />
                        </a>

                      </div>
                    ))
                  )}

                  {/* NEW DEDICATED ZOOM SCHEDULE LINK */}

                  <div className="mt-5 rounded-xl border border-teal-100 bg-teal-50 p-4">

                    <h3 className="font-bold text-[#082C8B]">
                      Scheduled Zoom Classes
                    </h3>

                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      View all live classes scheduled for your assigned cohort.
                    </p>

                    <Link
                      href="/student/live-classes"
                      className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-3 text-sm font-bold text-white hover:bg-blue-900"
                    >
                      View Zoom Schedule
                      <Video size={17} />
                      <ExternalLink size={14} />
                    </Link>

                  </div>

                </div>

              </div>

              {/* COHORT ZOOM CLASSES - LIVE LINKS FROM THE COHORT API */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">Your cohort timetable</p>
                    <h2 className="mt-1 text-xl font-extrabold text-[#082C8B]">Zoom Live Classes</h2>
                    <p className="mt-1 text-sm text-slate-500">Your scheduled and currently running cohort sessions appear here.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("zoom")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-900"
                  >
                    View all classes <ExternalLink size={15}/>
                  </button>
                </div>

                {cohortLiveClassesError ? (
                  <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{cohortLiveClassesError}</div>
                ) : cohortLiveClasses.length === 0 ? (
                  <div className="p-8 text-center">
                    <Video size={34} className="mx-auto text-slate-300"/>
                    <p className="mt-3 font-bold text-slate-700">No cohort Zoom classes are scheduled right now.</p>
                    <p className="mt-1 text-sm text-slate-500">New classes created for your active cohort will appear here automatically.</p>
                  </div>
                ) : (
                  <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
                    {cohortLiveClasses.slice(0, 3).map((item) => {
                      const isLive = String(item.status).toLowerCase() === "live";
                      return (
                        <article key={item.id} className={`rounded-2xl border p-4 ${isLive ? "border-rose-200 bg-rose-50/70" : "border-slate-200 bg-slate-50"}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${isLive ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-blue-800"}`}>
                              {isLive ? "Live now" : "Scheduled"}
                            </span>
                            {isLive && <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500"/>}
                          </div>
                          <h3 className="mt-3 line-clamp-2 font-extrabold text-[#082C8B]">{item.title}</h3>
                          <p className="mt-2 flex items-center gap-2 text-xs leading-5 text-slate-500"><CalendarDays size={14}/>{formatCohortClassDate(item.start_time || item.scheduled_at)}</p>
                          <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><Clock size={14}/>{item.duration_minutes || 60} minutes</p>
                          {item.join_url ? (
                            <a href={item.join_url} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-white ${isLive ? "bg-rose-600 hover:bg-rose-700" : "bg-[#082C8B] hover:bg-blue-900"}`}>
                              <Video size={16}/>{isLive ? "Join live class" : "Open Zoom link"}<ExternalLink size={14}/>
                            </a>
                          ) : (
                            <p className="mt-4 rounded-lg bg-white p-3 text-xs text-slate-500">The joining link is not available yet.</p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* QUICK ACCESS */}

              <div className="rounded-2xl border border-slate-200 bg-white p-6">

                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

                  <h2 className="font-bold text-[#082C8B]">
                    Quick Access
                  </h2>

                  <Link
                    href="/student/certificates"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#082C8B] hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <Award size={18} />
                    My Certificates
                  </Link>

                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

                  {/* MY COURSES */}

                  <button
                    onClick={() => setActiveTab("courses")}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left font-semibold hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <BookOpen
                      className="text-[#082C8B]"
                      size={21}
                    />

                    <span className="text-sm">
                      My Courses
                    </span>
                  </button>

                  {/* NEW ZOOM LIVE CLASSES */}

                  <Link
                    href="/student/live-classes"
                    className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-left font-semibold text-[#082C8B] hover:border-[#12B6AE] hover:bg-teal-100"
                  >
                    <Video
                      className="text-[#12B6AE]"
                      size={21}
                    />

                    <span className="text-sm">
                      Zoom Live Classes
                    </span>

                  </Link>

                  {/* EXISTING COURSE SESSIONS */}

                  <button
                    onClick={() => setActiveTab("live")}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left font-semibold hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <CalendarDays
                      className="text-[#082C8B]"
                      size={21}
                    />

                    <span className="text-sm">
                      Course Sessions
                    </span>
                  </button>

                  {/* RECORDINGS */}

                  <button
                    onClick={() => setActiveTab("recordings")}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left font-semibold hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <PlayCircle
                      className="text-[#082C8B]"
                      size={21}
                    />

                    <span className="text-sm">
                      Class Recordings
                    </span>
                  </button>

                  {/* COHORT ZOOM CLASSES */}
                  <button
                    onClick={() => setActiveTab("zoom")}
                    className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-left font-semibold text-[#082C8B] hover:border-[#12B6AE] hover:bg-teal-100"
                  >
                    <Video className="text-[#12B6AE]" size={21}/>
                    <span className="text-sm">Zoom Live Classes</span>
                  </button>

                  {/* CLASS MATERIALS */}
                  <button
                    onClick={() => setActiveTab("materials")}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left font-semibold hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <FileText className="text-[#082C8B]" size={21}/>
                    <span className="text-sm">Class Materials</span>
                  </button>

                  {/* ASSESSMENTS */}

                  <button
                    onClick={() => setActiveTab("assessments")}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left font-semibold hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <ClipboardList
                      className="text-[#082C8B]"
                      size={21}
                    />

                    <span className="text-sm">
                      Assessments
                    </span>
                  </button>

                </div>

              </div>

            </div>
          )}

          {/* =================================================
              COURSES TAB
          ================================================= */}

          {activeTab === "courses" && (

            <div className="space-y-6">

              <h2 className="text-xl font-bold text-[#082C8B]">
                My Courses and Lessons
              </h2>

              {courses.length === 0 && (
                <div className="rounded-xl bg-white p-8 text-center text-slate-500">
                  No courses are currently available.
                </div>
              )}

              {courses.map((course) => {

                const courseModules = modules.filter(
                  (item) =>
                    item.course_id === course.id
                );

                return (
                  <div
                    key={course.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >

                    <div className="bg-blue-50 p-6">

                      <h3 className="text-xl font-bold text-[#082C8B]">
                        {course.title}
                      </h3>

                      <p className="mt-2 text-sm text-slate-600">
                        {course.description}
                      </p>

                    </div>

                    <div className="space-y-5 p-5">

                      {courseModules.length === 0 && (
                        <p className="text-sm text-slate-500">
                          No published modules available.
                        </p>
                      )}

                      {courseModules.map((module) => {

                        const moduleLessons = lessons.filter(
                          (lesson) =>
                            lesson.module_id === module.id
                        );

                        return (
                          <div key={module.id}>

                            <h4 className="mb-3 font-bold text-slate-800">
                              Module {module.module_number}: {module.title}
                            </h4>

                            <p className="mb-3 text-sm text-slate-500">
                              {module.description}
                            </p>

                            <div className="space-y-3">

                              {moduleLessons.length === 0 && (
                                <p className="text-sm text-slate-400">
                                  No published lessons in this module.
                                </p>
                              )}

                              {moduleLessons.map((lesson) => {

                                const isCompleted =
                                  completedLessonIds.has(lesson.id);

                                return (
                                  <div
                                    key={lesson.id}
                                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                                  >

                                    <div className="flex items-start gap-3">

                                      {isCompleted ? (
                                        <CheckCircle2 className="mt-1 shrink-0 text-green-600" />
                                      ) : (
                                        <Circle className="mt-1 shrink-0 text-slate-400" />
                                      )}

                                      <div>

                                        <h5 className="font-semibold">
                                          Lesson {lesson.lesson_number}: {lesson.title}
                                        </h5>

                                        <p className="mt-1 text-xs text-slate-500">
                                          {lesson.duration_minutes || 0} minutes
                                          {" • "}
                                          {lesson.lesson_type || "Lesson"}
                                        </p>

                                        {isCompleted && (
                                          <span className="mt-2 inline-block text-xs font-semibold text-green-700">
                                            Completed
                                          </span>
                                        )}

                                      </div>

                                    </div>

                                    <div className="flex flex-wrap gap-2">

                                      {lesson.video_url && (
                                        <a
                                          href={lesson.video_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-[#082C8B]"
                                        >
                                          Open Lesson
                                        </a>
                                      )}

                                      {lesson.pdf_url && (
                                        <a
                                          href={lesson.pdf_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
                                        >
                                          <FileText size={14} />
                                          PDF
                                        </a>
                                      )}

                                      <button
                                        disabled={
                                          saving === lesson.id ||
                                          saving !== null
                                        }
                                        onClick={() =>
                                          toggleLesson(lesson)
                                        }
                                        className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 disabled:opacity-50"
                                      >
                                        {saving === lesson.id
                                          ? "Saving..."
                                          : isCompleted
                                            ? "Mark Incomplete"
                                            : "Mark Complete"}
                                      </button>

                                    </div>

                                  </div>
                                );
                              })}

                            </div>

                          </div>
                        );
                      })}

                    </div>

                  </div>
                );
              })}

            </div>
          )}

          {/* =================================================
              COHORT ZOOM LIVE CLASSES TAB
          ================================================= */}
          {activeTab === "zoom" && (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">Your active cohort</p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#082C8B]">Zoom Live Classes</h2>
                  <p className="mt-2 text-sm text-slate-500">Join the same cohort Zoom meeting link shared by your instructor.</p>
                </div>
                <Link href="/student/live-classes" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:border-[#12B6AE]">
                  Open full timetable <ExternalLink size={15}/>
                </Link>
              </div>

              {cohortLiveClassesError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{cohortLiveClassesError}</div>}

              {cohortLiveClasses.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <Video size={42} className="mx-auto text-slate-300"/>
                  <h3 className="mt-3 font-bold text-[#082C8B]">No Zoom classes available yet</h3>
                  <p className="mt-2 text-sm text-slate-500">When an administrator schedules a class for your cohort, its joining link and timetable will appear here.</p>
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {cohortLiveClasses.map((item) => {
                    const isLive = String(item.status).toLowerCase() === "live";
                    return (
                      <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className={`flex items-center justify-between gap-3 px-5 py-4 ${isLive ? "bg-rose-600 text-white" : "bg-[#082C8B] text-white"}`}>
                          <span className="text-xs font-extrabold uppercase tracking-wider">{isLive ? "Instructor online" : "Upcoming session"}</span>
                          <span className={`rounded-full px-3 py-1 text-[10px] font-extrabold ${isLive ? "bg-white text-rose-700" : "bg-white/15 text-white"}`}>{isLive ? "LIVE NOW" : "SCHEDULED"}</span>
                        </div>
                        <div className="p-5">
                          <h3 className="text-lg font-extrabold text-[#082C8B]">{item.title}</h3>
                          {item.description && <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>}
                          <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                            <div className="flex items-start gap-2 text-sm text-slate-600"><CalendarDays size={17} className="mt-0.5 shrink-0 text-[#12B6AE]"/><span>{formatCohortClassDate(item.start_time || item.scheduled_at)}</span></div>
                            <div className="flex items-center gap-2 text-sm text-slate-600"><Clock size={17} className="shrink-0 text-[#12B6AE]"/><span>{item.duration_minutes || 60} minutes</span></div>
                          </div>
                          {item.join_url ? (
                            <a href={item.join_url} target="_blank" rel="noopener noreferrer" className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-extrabold text-white transition ${isLive ? "bg-rose-600 hover:bg-rose-700" : "bg-[#082C8B] hover:bg-blue-900"}`}>
                              <Video size={19}/>{isLive ? "Join Zoom class now" : "Open cohort Zoom link"}<ExternalLink size={16}/>
                            </a>
                          ) : <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">The joining link has not been made available. Please contact the academy.</p>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =================================================
              RECORDED PDF / SLIDE MATERIALS TAB
          ================================================= */}
          {activeTab === "materials" && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#12B6AE]">Your learning library</p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#082C8B]">Class Materials</h2>
                <p className="mt-2 text-sm text-slate-500">PDF notes, slide decks and other materials shared for your cohort's classes.</p>
              </div>

              {classResourcesError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{classResourcesError}</div>}

              {cohortMaterials.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <FileText size={42} className="mx-auto text-slate-300"/>
                  <h3 className="mt-3 font-bold text-[#082C8B]">No class materials available yet</h3>
                  <p className="mt-2 text-sm text-slate-500">PDF notes and slides published by your instructor will appear here automatically.</p>
                  {classResourcesMessage && <p className="mx-auto mt-3 max-w-2xl text-xs leading-5 text-slate-400">{classResourcesMessage}</p>}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {cohortMaterials.map((resource) => (
                    <article key={resource.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-start gap-4">
                        <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]"><FileText size={25}/></div>
                        <div className="min-w-0 flex-1">
                          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-800">{resource.resource_type === "slides" ? "Slides" : "PDF / Class Material"}</span>
                          <h3 className="mt-3 font-extrabold text-[#082C8B]">{resource.title}</h3>
                          <p className="mt-1 text-xs text-slate-500">{resource.class_title}</p>
                          {resource.description && <p className="mt-2 text-sm leading-6 text-slate-600">{resource.description}</p>}
                          <p className="mt-2 text-xs text-slate-400">{resource.original_file_name}</p>
                        </div>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <a href={resource.signed_url} target="_blank" rel="noopener noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white hover:bg-blue-900"><FileText size={16}/> Open material</a>
                        <a href={resource.download_url} download={resource.original_file_name} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#082C8B] hover:border-[#12B6AE]"><ExternalLink size={15}/> Download</a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =================================================
              EXISTING COURSE SESSIONS TAB
          ================================================= */}

          {activeTab === "live" && (

            <div className="space-y-5">

              <h2 className="text-xl font-bold text-[#082C8B]">
                Your Live Sessions
              </h2>

              <div className="rounded-xl border border-teal-100 bg-teal-50 p-5">

                <h3 className="font-bold text-teal-900">
                  Attend Your Cohort and Course Sessions
                </h3>

                <p className="mt-2 text-sm text-teal-800">
                  Zoom meetings scheduled for your cohort and any course-module sessions are shown below. Your cohort Zoom link is shared with eligible students in your class.
                </p>

                <Link
                  href="/student/live-classes"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
                >
                  View Zoom Live Classes
                  <ExternalLink size={16} />
                </Link>

              </div>

              {cohortLiveClassesError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{cohortLiveClassesError}</div>
              )}

              {cohortLiveClasses.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-extrabold text-[#082C8B]">Cohort Zoom Timetable</h3>
                  {cohortLiveClasses.map((item) => {
                    const isLive = String(item.status).toLowerCase() === "live";
                    return (
                      <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-[#082C8B]">{item.title}</h4>
                            {item.description && <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>}
                            <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><CalendarDays size={16}/>{formatCohortClassDate(item.start_time || item.scheduled_at)}</p>
                            <p className="mt-1 flex items-center gap-2 text-sm text-slate-500"><Clock size={16}/>{item.duration_minutes || 60} minutes</p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${isLive ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-blue-800"}`}>{isLive ? "LIVE NOW" : "SCHEDULED"}</span>
                        </div>
                        {item.join_url && (
                          <a href={item.join_url} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold text-white sm:w-auto ${isLive ? "bg-rose-600 hover:bg-rose-700" : "bg-[#082C8B] hover:bg-blue-900"}`}>
                            <Video size={17}/>{isLive ? "Join Zoom Class Now" : "Open Zoom Joining Link"}<ExternalLink size={15}/>
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {liveSessions.filter(
                (lesson) => lesson.zoom_meeting_url
              ).length === 0 ? (
                cohortLiveClasses.length === 0 && (
                <div className="rounded-xl border bg-white p-8 text-center">

                  <Video
                    className="mx-auto mb-3 text-slate-300"
                    size={40}
                  />

                  <p className="font-semibold">
                    No Zoom or course-module sessions are available for your cohort yet.
                  </p>

                </div>
                )
              ) : (

                liveSessions
                  .filter(
                    (lesson) => lesson.zoom_meeting_url
                  )
                  .map((lesson) => (

                    <div
                      key={lesson.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6"
                    >

                      <h3 className="font-bold text-[#082C8B]">
                        {lesson.title}
                      </h3>

                      <p className="mt-2 text-sm text-slate-500">
                        {lesson.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">

                        <span className="flex items-center gap-2">
                          <CalendarDays size={16} />
                          {lesson.session_date || "Date to be announced"}
                        </span>

                        <span className="flex items-center gap-2">
                          <Clock size={16} />
                          {lesson.session_time || "Time to be announced"}
                        </span>

                      </div>

                      <a
                        href={lesson.zoom_meeting_url || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
                      >
                        Join Live Zoom Session
                        <ExternalLink size={16} />
                      </a>

                    </div>
                  ))
              )}

            </div>
          )}

          {/* =================================================
              RECORDINGS TAB
          ================================================= */}

          {activeTab === "recordings" && (

            <div className="space-y-5">

              <h2 className="text-xl font-bold text-[#082C8B]">
                Recorded Training Sessions
              </h2>

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-5">

                <p className="text-sm leading-6 text-blue-900">
                  Missed a live Zoom class? Watch your recorded sessions here and catch up at your convenience.
                </p>

              </div>

              {classResourcesError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{classResourcesError}</div>}

              {recordedLessons.length === 0 && cohortRecordings.length === 0 ? (

                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">

                  <PlayCircle
                    className="mx-auto mb-3 text-slate-300"
                    size={45}
                  />

                  <h3 className="font-bold">
                    No recordings available yet
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {classResourcesMessage || "Your recorded Zoom sessions will appear here once the academy publishes them for your cohort."}
                  </p>

                </div>

              ) : (
                <>
                  {cohortRecordings.map((resource) => (
                    <article key={resource.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                      <div className="flex flex-col justify-between gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-start">
                        <div>
                          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-800">Published cohort recording</span>
                          <h3 className="mt-3 text-lg font-extrabold text-[#082C8B]">{resource.title}</h3>
                          <p className="mt-1 text-sm text-slate-500">{resource.class_title}</p>
                          {resource.description && <p className="mt-2 text-sm leading-6 text-slate-600">{resource.description}</p>}
                        </div>
                        <span className="text-xs text-slate-400">{formatCohortClassDate(resource.created_at)}</span>
                      </div>
                      <div className="bg-black">
                        <video key={resource.id} controls playsInline preload="metadata" className="block aspect-video w-full bg-black" src={resource.signed_url}>
                          Your browser does not support embedded video playback.
                        </video>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <span className="text-xs text-slate-500">{resource.original_file_name}</span>
                        <a href={resource.download_url} download={resource.original_file_name} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:border-[#12B6AE]"><ExternalLink size={15}/> Download recording</a>
                      </div>
                    </article>
                  ))}

                  {recordedLessons.map((lesson) => (

                  <div
                    key={lesson.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
                  >

                    <div className="flex items-start gap-3">

                      <div className="rounded-xl bg-teal-50 p-3 text-[#12B6AE]">
                        <PlayCircle size={25} />
                      </div>

                      <div>

                        <h3 className="font-bold text-slate-800">
                          {lesson.title}
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                          {lesson.duration_minutes || 0} minutes
                        </p>

                        <span className="mt-2 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                          Recording Available
                        </span>

                      </div>

                    </div>

                    <a
                      href={lesson.recording_url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#12B6AE] px-5 py-3 text-sm font-bold text-white"
                    >
                      Watch Recording
                      <PlayCircle size={17} />
                    </a>

                  </div>
                  ))}
                </>
              )}

            </div>
          )}

          {/* =================================================
              ASSESSMENTS TAB
          ================================================= */}

          {activeTab === "assessments" && (

            <div className="space-y-6">

              <div>

                <p className="text-sm font-semibold text-[#12B6AE]">
                  TEST YOUR KNOWLEDGE
                </p>

                <h2 className="mt-2 text-2xl font-extrabold text-[#082C8B]">
                  My Assessments
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Complete your assessments and track your academic performance.
                </p>

              </div>

              {assessments.length === 0 ? (

                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">

                  <ClipboardList
                    className="mx-auto mb-3 text-slate-300"
                    size={45}
                  />

                  <h3 className="font-bold text-[#082C8B]">
                    No Assessments Available
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Published assessments will appear here when available.
                  </p>

                </div>

              ) : (

                <div className="grid gap-5 md:grid-cols-2">

                  {assessments.map((assessment) => {

                    const existingResult = results.find(
                      (result) =>
                        result.assessment_id === assessment.id
                    );

                    return (
                      <div
                        key={assessment.id}
                        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                      >

                        <div className="mb-5 flex items-start justify-between">

                          <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                            <ClipboardList size={25} />
                          </div>

                          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                            Published
                          </span>

                        </div>

                        <h3 className="text-lg font-bold text-[#082C8B]">
                          {assessment.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {assessment.description ||
                            "Complete this assessment to evaluate your understanding of the training."}
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-3">

                          <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Total Marks
                            </p>
                            <p className="mt-1 font-bold">
                              {assessment.total_marks ?? 0}
                            </p>
                          </div>

                          <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Duration
                            </p>
                            <p className="mt-1 font-bold">
                              {assessment.duration_minutes ?? 0} minutes
                            </p>
                          </div>

                          <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Pass Mark
                            </p>
                            <p className="mt-1 font-bold">
                              {assessment.pass_mark ?? 0}
                            </p>
                          </div>

                          <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Type
                            </p>
                            <p className="mt-1 font-bold">
                              {assessment.assessment_type || "General"}
                            </p>
                          </div>

                        </div>

                        {existingResult && (

                          <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3">

                            <p className="text-xs font-semibold text-teal-800">
                              Previous Submission
                            </p>

                            <p className="mt-1 text-sm font-bold text-teal-900">
                              Score: {existingResult.score ?? 0} / {existingResult.total_marks ?? assessment.total_marks ?? 0}
                            </p>

                            <p className="mt-1 text-sm text-teal-800">
                              Result: {existingResult.result_status || "Pending"}
                            </p>

                          </div>
                        )}

                        <Link
                          href={`/student/assessments/${assessment.id}`}
                          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"
                        >
                          {existingResult
                            ? "View Assessment"
                            : "Start Assessment"}

                          <ExternalLink size={16} />
                        </Link>

                      </div>
                    );
                  })}

                </div>
              )}

            </div>
          )}

          {/* =================================================
              RESULTS TAB
          ================================================= */}

          {activeTab === "results" && (

            <div className="space-y-6">

              <h2 className="text-2xl font-extrabold text-[#082C8B]">
                My Assessment Results
              </h2>

              <p className="text-sm text-slate-500">
                Review your submitted assessments and academic performance.
              </p>

              {results.length === 0 ? (

                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">

                  <Award
                    className="mx-auto mb-3 text-slate-300"
                    size={45}
                  />

                  <h3 className="font-bold text-[#082C8B]">
                    No Results Available
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Your assessment results will appear here after submission.
                  </p>

                </div>

              ) : (

                results.map((result) => {

                  const assessment = assessments.find(
                    (item) =>
                      item.id === result.assessment_id
                  );

                  const passed = [
                    "passed",
                    "pass",
                  ].includes(
                    (result.result_status || "").toLowerCase()
                  );

                  return (
                    <div
                      key={result.id}
                      className="rounded-xl border border-slate-200 bg-white p-5"
                    >

                      <h3 className="font-bold text-[#082C8B]">
                        {assessment?.title || "Assessment"}
                      </h3>

                      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">

                        <div>
                          <p className="text-xs text-slate-500">
                            Score
                          </p>

                          <p className="mt-1 font-bold">
                            {result.score ?? 0} / {result.total_marks ?? 0}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">
                            Percentage
                          </p>

                          <p className="mt-1 font-bold">
                            {Number(
                              result.percentage || 0
                            ).toFixed(1)}%
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">
                            Result
                          </p>

                          <span
                            className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                              passed
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {result.result_status || "Pending"}
                          </span>

                        </div>

                      </div>

                      {result.submitted_at && (
                        <p className="mt-4 text-xs text-slate-400">
                          Submitted:{" "}
                          {new Date(
                            result.submitted_at
                          ).toLocaleString()}
                        </p>
                      )}

                    </div>
                  );
                })
              )}

            </div>
          )}

          {/* =================================================
              FOOTER
          ================================================= */}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">

            <p className="text-xs text-slate-500">
              ©{" "}
              {currentTime !== null
                ? new Date(currentTime).getFullYear()
                : 2026}{" "}
              MedCraft Telehealth Academy. All rights reserved.
            </p>

            <button
              onClick={() => {
                setCurrentTime(Date.now());
                void loadDashboard();
              }}
              disabled={loading}
              className="flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />

              Refresh Dashboard
            </button>

          </div>

        </section>

      </div>

    
      <div className="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link href="/student/skills-lab" className="group flex items-center justify-between gap-4 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md">
          <div>
            <p className="font-extrabold text-[#082C8B]">Interactive Medical Skills Lab</p>
            <p className="mt-1 text-xs text-slate-500">Practise fictional patient-intake, EHR documentation and telehealth support scenarios.</p>
          </div>
          <span className="shrink-0 text-sm font-bold text-[#12B6AE] group-hover:translate-x-1">Explore Skills Lab â†’</span>
        </Link>
      </div>
      <div className="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link href="/student/career" className="group flex items-center justify-between gap-4 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md">
          <div>
            <p className="font-extrabold text-[#082C8B]">Career Launch & Job Board</p>
            <p className="mt-1 text-xs text-slate-500">Explore academy-approved opportunities and track your job applications.</p>
          </div>
          <span className="shrink-0 text-sm font-bold text-[#12B6AE] group-hover:translate-x-1">Explore &rarr;</span>
        </Link>
      </div>
      <div className="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-8">
        <Link
          href="/student/achievements"
          className="group flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-100 p-3 text-amber-700">
              <Trophy size={23} />
            </div>
            <div>
              <p className="font-extrabold text-[#082C8B]">My Learning Achievements</p>
              <p className="mt-1 text-xs text-slate-500">Earn XP, build learning streaks and unlock badges.</p>
            </div>
          </div>
          <span className="text-sm font-bold text-[#12B6AE] transition group-hover:translate-x-1">Explore →</span>
        </Link>
      </div></main>
  );
}
