"use client";

import SecureR2Player from "@/components/student/SecureR2Player";
import SecureCloudflarePlayer from "@/components/student/SecureCloudflarePlayer";


import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Bell,
  Trophy,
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
  cohort_id?: string | null;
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
  live_class_id?: string | null;
  class_title?: string | null;
  live_class_title?: string | null;

  title: string;
  name?: string;
  description: string | null;

  resource_type: string;

  original_file_name?: string | null;
  mime_type?: string | null;
  file_type?: string | null;

  file_size_bytes?: number;
  file_size?: number;

  created_at: string;

  signed_url: string | null;
  download_url: string | null;

  resource_provider?: "r2" | "supabase" | string | null;

  playback_url?: string | null;
  video_status?: string | null;

  storage_path?: string | null;
  folder_id?: string | null;
  cohort_id?: string | null;
};

<<<<<<< HEAD
type DriveRecording = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime?: string;
  folderName?: string;
  playbackUrl: string;
};
=======

// =====================================================
// RESTORED ORIGINAL TYPES AND DATE HELPER
// =====================================================
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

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

  const [profile, setProfile] = useState<Profile | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);

  const [cohortLiveClasses, setCohortLiveClasses] =
    useState<CohortLiveClass[]>([]);

  const [cohortLiveClassesError, setCohortLiveClassesError] =
    useState("");

  const [classResources, setClassResources] =
    useState<CohortClassResource[]>([]);
<<<<<<< HEAD
    const [driveVideosByWeek, setDriveVideosByWeek] = useState<
  Record<number, DriveRecording[]>
>({});

const [driveLoadingWeek, setDriveLoadingWeek] = useState<number | null>(null);

const [driveErrorsByWeek, setDriveErrorsByWeek] = useState<
  Record<number, string>
>({});

const [openDriveWeek, setOpenDriveWeek] = useState<number | null>(null);

const [selectedDriveVideo, setSelectedDriveVideo] =
  useState<DriveRecording | null>(null);
  const [classResourcesError, setClassResourcesError] = useState("");
  const [classResourcesMessage, setClassResourcesMessage] = useState("");
  const [driveRecordings, setDriveRecordings] = useState<Record<number, DriveRecording[]>>({});
  const [driveRecordingsLoading, setDriveRecordingsLoading] = useState(false);
  const [driveRecordingsError, setDriveRecordingsError] = useState("");
  const [activeDriveVideo, setActiveDriveVideo] = useState<DriveRecording | null>(null);
  const [lessonDrivePlaybackUrls, setLessonDrivePlaybackUrls] = useState<Record<string, string>>({});
  const [lessonDrivePlaybackLoading, setLessonDrivePlaybackLoading] = useState(false);
=======
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

  const [classResourcesError, setClassResourcesError] =
    useState("");

  const [classResourcesMessage, setClassResourcesMessage] =
    useState("");

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const [studentId, setStudentId] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);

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
  // LOAD COHORT CONTENT
  // ===================================================

  const refreshCohortContent = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) return;

      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [classesResponse, resourcesResponse] =
        await Promise.allSettled([
          fetch("/api/student/live-classes", {
            method: "GET",
            headers,
            cache: "no-store",
          }),
          fetch("/api/student/live-class-resources", {
            method: "GET",
            headers,
            cache: "no-store",
          }),
        ]);

      if (classesResponse.status === "fulfilled") {
        const response = classesResponse.value;
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.success) {
          setCohortLiveClasses(
            Array.isArray(result.liveClasses)
              ? result.liveClasses
              : []
          );
          setCohortLiveClassesError("");
        } else {
          setCohortLiveClassesError(
            result.error || "Unable to refresh cohort Zoom classes."
          );
        }
      }

      if (resourcesResponse.status === "fulfilled") {
        const response = resourcesResponse.value;
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.success) {
          setClassResources(
            Array.isArray(result.resources)
              ? result.resources
              : []
          );

          setClassResourcesMessage(String(result.message || ""));
          setClassResourcesError("");
        } else {
          setClassResourcesError(
            result.error || "Unable to refresh class materials."
          );
        }
      }
    } catch (error) {
      console.warn("Cohort content refresh failed:", error);
    }
  }, [supabase]);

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
      // STUDENT PROFILE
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
      // COHORT ZOOM CLASSES AND RESOURCES
      // -----------------------------------------------

      setCohortLiveClassesError("");
      setClassResourcesError("");
      setClassResourcesMessage("");

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        window.location.href = "/student/login";
        return;
      }

      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [classesResponse, resourcesResponse] =
        await Promise.allSettled([
          fetch("/api/student/live-classes", {
            method: "GET",
            headers,
            cache: "no-store",
          }),
          fetch("/api/student/live-class-resources", {
            method: "GET",
            headers,
            cache: "no-store",
          }),
        ]);

      if (classesResponse.status === "fulfilled") {
        try {
          const response = classesResponse.value;
          const data = await response.json().catch(() => ({}));

          if (response.status === 401) {
            window.location.href = "/student/login";
            return;
          }

          if (!response.ok || !data.success) {
            throw new Error(
              data.error || "Unable to load cohort Zoom classes."
            );
          }

          setCohortLiveClasses(
            Array.isArray(data.liveClasses)
              ? data.liveClasses
              : []
          );
        } catch (error) {
          setCohortLiveClasses([]);

          setCohortLiveClassesError(
            error instanceof Error
              ? error.message
              : "Unable to load your cohort Zoom classes."
          );
        }
      } else {
        setCohortLiveClasses([]);
        setCohortLiveClassesError(
          "Unable to connect to the Zoom class service."
        );
      }

      if (resourcesResponse.status === "fulfilled") {
        try {
          const response = resourcesResponse.value;
          const data = await response.json().catch(() => ({}));

          if (response.status === 401) {
            window.location.href = "/student/login";
            return;
          }

          if (!response.ok || !data.success) {
            throw new Error(
              data.error ||
                "Unable to load class recordings and materials."
            );
          }

          setClassResources(
            Array.isArray(data.resources)
              ? data.resources
              : []
          );

          setClassResourcesMessage(String(data.message || ""));
        } catch (error) {
          setClassResources([]);

          setClassResourcesError(
            error instanceof Error
              ? error.message
              : "Unable to load your class materials."
          );
        }
      } else {
        setClassResources([]);
        setClassResourcesError(
          "Unable to connect to the class materials service."
        );
      }

      // -----------------------------------------------
      // STUDENT COURSE AND COHORT ASSIGNMENT
      // -----------------------------------------------
<<<<<<< HEAD
     
const db = supabase as any;

const { data: studentRecord, error: studentRecordError } = await db
  .from("students")
  .select(`
    id,
    course_id,
    cohort_id,
    cohort,
    enrollment_status,
    payment_status
  `)
  .or(
    `user_id.eq.${user.id},auth_user_id.eq.${user.id},id.eq.${user.id}`
  )
  .maybeSingle();

if (studentRecordError) {
  throw studentRecordError;
}

if (!studentRecord) {
  throw new Error(
    "Your student record is not linked to your login."
  );
}

setStudentId(studentRecord.id);

const { data: enrollmentData, error: enrollmentError } = await db
  .from("course_enrollments")
  .select("id, course_id, cohort_id, payment_status, enrollment_status")
  .eq("student_id", studentRecord.id)
  .eq("payment_status", "paid")
  .eq("enrollment_status", "active");

if (enrollmentError) throw enrollmentError;

const activeEnrollments = enrollmentData || [];

setEnrollments(activeEnrollments);

const courseIds = [
  ...new Set([
    ...activeEnrollments.map((item: any) => item.course_id).filter(Boolean),
    ...(studentRecord.course_id ? [studentRecord.course_id] : []),
  ]),
];

const cohortIds = [
  ...new Set([
    ...activeEnrollments.map((item: any) => item.cohort_id).filter(Boolean),
    ...(studentRecord.cohort_id ? [studentRecord.cohort_id] : []),
    ...(profileData.cohort_id ? [profileData.cohort_id] : []),
  ]),
];

const assignmentFilters: string[] = [];

if (courseIds.length) {
  assignmentFilters.push(
    `course_id.in.(${courseIds.join(",")})`
  );
}

if (cohortIds.length) {
  assignmentFilters.push(
    `cohort_id.in.(${cohortIds.join(",")})`
  );
}

if (assignmentFilters.length) {
  const { data: assessmentData, error: assessmentError } = await db
    .from("assessments")
    .select(`
      id,
      course_id,
      cohort_id,
      title,
      description,
      assessment_type,
      total_marks,
      pass_mark,
      duration_minutes,
      status
    `)
    .eq("status", "published")
    .or(assignmentFilters.join(","))
    .order("created_at", { ascending: false });

  if (assessmentError) throw assessmentError;

  setAssessments(assessmentData || []);

  const { data: resultData, error: resultError } = await db
    .from("assessment_results")
    .select(`
      id,
      assessment_id,
      score,
      total_marks,
      percentage,
      result_status,
      submitted_at
    `)
    .eq("student_id", studentRecord.id)
    .order("submitted_at", { ascending: false });

  if (resultError) throw resultError;

  setResults(resultData || []);
} else {
  setAssessments([]);
  setResults([]);
}

=======

      const db = supabase as any;

      const [
        { data: studentRecord, error: studentRecordError },
        { data: enrollmentData, error: enrollmentError },
      ] = await Promise.all([
        db.from("students")
          .select(
            "id, course_id, cohort_id, cohort, enrollment_status, payment_status"
          )
          .eq("id", user.id)
          .maybeSingle(),

        db.from("course_enrollments")
          .select(
            "id, course_id, cohort_id, payment_status, enrollment_status"
          )
          .eq("student_id", user.id)
          .eq("payment_status", "paid")
          .eq("enrollment_status", "active"),
      ]);

      if (
        studentRecordError &&
        studentRecordError.code !== "PGRST116"
      ) {
        console.warn(
          "Student assignment lookup:",
          studentRecordError.message
        );
      }

      if (enrollmentError) throw enrollmentError;

      const activeEnrollments =
        (enrollmentData || []) as Enrollment[];

      setEnrollments(activeEnrollments);

      const courseIds = [
        ...new Set<string>([
          ...activeEnrollments
            .map((item) => item.course_id)
            .filter(Boolean),

          ...(studentRecord?.course_id
            ? [studentRecord.course_id]
            : []),
        ]),
      ];

      const cohortIds = [
        ...new Set<string>([
          ...activeEnrollments
            .map((item) => item.cohort_id)
            .filter((id: string | null): id is string =>
              Boolean(id)
            ),

          ...(studentRecord?.cohort_id
            ? [studentRecord.cohort_id]
            : []),

          ...(profileData.cohort_id
            ? [profileData.cohort_id]
            : []),
        ]),
      ];

      // -----------------------------------------------
      // ASSESSMENTS
      // -----------------------------------------------

      const assignmentFilters: string[] = [];

      if (courseIds.length) {
        assignmentFilters.push(
          `course_id.in.(${courseIds.join(",")})`
        );
      }

      if (cohortIds.length) {
        assignmentFilters.push(
          `cohort_id.in.(${cohortIds.join(",")})`
        );
      }

      if (assignmentFilters.length) {
        const {
          data: assessmentData,
          error: assessmentError,
        } = await db
          .from("assessments")
          .select(
            "id, course_id, cohort_id, title, description, assessment_type, total_marks, pass_mark, duration_minutes, status, created_at"
          )
          .eq("status", "published")
          .or(assignmentFilters.join(","))
          .order("created_at", { ascending: false });

        if (assessmentError) throw assessmentError;

        setAssessments(
          (assessmentData || []) as Assessment[]
        );
      } else {
        setAssessments([]);
      }
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

      // -----------------------------------------------
      // ASSESSMENT RESULTS
      // Load once, independently of assessment filters.
      // -----------------------------------------------

      const {
        data: resultData,
        error: resultError,
      } = await db
        .from("assessment_results")
        .select(
          "id, assessment_id, score, total_marks, percentage, result_status, submitted_at"
        )
        .eq("student_id", user.id)
        .order("submitted_at", { ascending: false });

      if (resultError) throw resultError;

      setResults((resultData || []) as Result[]);

      // -----------------------------------------------
      // LESSON PROGRESS
      // -----------------------------------------------

      const {
        data: progressData,
        error: progressError,
      } = await db
        .from("lesson_progress")
        .select("id, lesson_id, completed")
        .eq("student_id", user.id);

      if (progressError) throw progressError;

      setProgress((progressData || []) as Progress[]);

      // -----------------------------------------------
      // COURSES, MODULES AND LESSONS
      // -----------------------------------------------

      if (courseIds.length === 0) {
        setCourses([]);
        setModules([]);
        setLessons([]);
        setLiveSessions([]);
      } else {
        const {
          data: courseData,
          error: courseError,
        } = await db
          .from("courses")
          .select("*")
          .in("id", courseIds)
          .eq("status", "published");

        if (courseError) throw courseError;

        setCourses((courseData || []) as Course[]);

        let moduleQuery = db
          .from("course_modules")
          .select("*")
          .in("course_id", courseIds)
          .eq("status", "published");

        if (cohortIds.length) {
          moduleQuery = moduleQuery.or(
            `cohort_id.is.null,cohort_id.in.(${cohortIds.join(",")})`
          );
        } else {
          moduleQuery = moduleQuery.is("cohort_id", null);
        }

        const {
          data: moduleData,
          error: moduleError,
        } = await moduleQuery.order("module_order");

        if (moduleError) throw moduleError;

        const moduleList = (moduleData || []) as Module[];

        setModules(moduleList);

        const moduleIds = moduleList.map(
          (item: Module) => item.id
        );

        let lessonList: CourseLesson[] = [];
        let sessionList: LiveSession[] = [];

        if (moduleIds.length) {
          const [
            { data: lessonData, error: lessonError },
            { data: sessionData, error: sessionError },
          ] = await Promise.all([
            db.from("course_lessons")
              .select("*")
              .in("module_id", moduleIds)
              .eq("status", "published")
              .order("lesson_number"),

            db.from("lessons")
              .select("*")
              .in("module_id", moduleIds)
              .eq("status", "published")
              .order("lesson_order"),
          ]);

          if (lessonError) throw lessonError;
          if (sessionError) throw sessionError;

          lessonList = (lessonData || []) as CourseLesson[];
          sessionList = (sessionData || []) as LiveSession[];
        }

        setLessons(lessonList);
        setLiveSessions(sessionList);
      }
    } catch (error: unknown) {
      console.error(
        "Unable to load the MedCraft student dashboard:",
        error
      );

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load your dashboard. Please refresh or contact the academy."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);
async function loadDriveWeek(week: number) {
  setOpenDriveWeek(week);

  // Do not fetch the same week's videos again unnecessarily.
  if (driveVideosByWeek[week]) return;

  setDriveLoadingWeek(week);

  setDriveErrorsByWeek((previous) => ({
    ...previous,
    [week]: "",
  }));

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session?.access_token) {
      window.location.href = "/student/login";
      return;
    }

    const response = await fetch(
      `/api/student/drive-recordings?week=${week}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({}));

    if (response.status === 401) {
      window.location.href = "/student/login";
      return;
    }

    if (!response.ok || !result.success) {
      throw new Error(
        result.error || `Unable to load Week ${week} recordings.`
      );
    }

    setDriveVideosByWeek((previous) => ({
      ...previous,
      [week]: Array.isArray(result.videos) ? result.videos : [],
    }));
  } catch (error) {
    setDriveErrorsByWeek((previous) => ({
      ...previous,
      [week]:
        error instanceof Error
          ? error.message
          : "Unable to load recordings. Please try again.",
    }));
  } finally {
    setDriveLoadingWeek(null);
  }
}
  // ===================================================
  // INITIALIZE DASHBOARD
  // ===================================================

  useEffect(() => {
    setCurrentTime(Date.now());
    void loadDashboard();
  }, [loadDashboard]);

  // ===================================================
  // AUTOMATIC COHORT CONTENT REFRESH
  // ===================================================

  useEffect(() => {
    if (!studentId) return;

    const intervalId = window.setInterval(() => {
      void refreshCohortContent();
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [studentId, refreshCohortContent]);

  // Load Google Drive videos only when the student opens Recordings.
  // The browser receives short-lived, signed playback URLs, never Google credentials.
  useEffect(() => {
    if (activeTab !== "recordings" || !studentId) return;

    let cancelled = false;

    const loadDriveRecordings = async () => {
      setDriveRecordingsLoading(true);
      setDriveRecordingsError("");

      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session?.access_token) {
          window.location.href = "/student/login";
          return;
        }

        const headers = { Authorization: `Bearer ${session.access_token}` };
        const responses = await Promise.all(
          [1, 2, 3, 4].map(async (week) => {
            const response = await fetch(`/api/student/drive-recordings?week=${week}`, {
              method: "GET",
              headers,
              cache: "no-store",
            });
            const result = await response.json().catch(() => ({}));
            if (response.status === 401) {
              window.location.href = "/student/login";
              throw new Error("Your session has expired. Please sign in again.");
            }
            if (!response.ok || !result.success) {
              throw new Error(result.error || `Unable to load Week ${week} recordings.`);
            }
            return [week, Array.isArray(result.videos) ? result.videos : []] as const;
          })
        );

        if (!cancelled) {
          setDriveRecordings(Object.fromEntries(responses));
        }

        const driveLessons = liveSessions.filter(
          (lesson) => lesson.recording_url && /drive\.google\.com/i.test(lesson.recording_url)
        );
        if (driveLessons.length > 0) {
          if (!cancelled) setLessonDrivePlaybackLoading(true);
          const lessonResults = await Promise.allSettled(driveLessons.map(async (lesson) => {
            const fileId = lesson.recording_url?.match(/[-\w]{25,}/)?.[0];
            if (!fileId) return [lesson.id, ""] as const;
            const response = await fetch(`/api/student/drive-recordings?fileId=${encodeURIComponent(fileId)}`, {
              headers,
              cache: "no-store",
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.success || !result.video?.playbackUrl) {
              return [lesson.id, ""] as const;
            }
            return [lesson.id, String(result.video.playbackUrl)] as const;
          }));
          if (!cancelled) {
            const links = lessonResults
              .filter((item): item is PromiseFulfilledResult<readonly [string, string]> => item.status === "fulfilled")
              .map((item) => item.value)
              .filter((item) => Boolean(item[1]));
            setLessonDrivePlaybackUrls(Object.fromEntries(links));
          }
          if (!cancelled) setLessonDrivePlaybackLoading(false);
        } else if (!cancelled) {
          setLessonDrivePlaybackUrls({});
          setLessonDrivePlaybackLoading(false);
        }
      } catch (error) {
        if (!cancelled) {
          setDriveRecordingsError(
            error instanceof Error ? error.message : "Unable to load Google Drive recordings."
          );
        }
      } finally {
        if (!cancelled) setDriveRecordingsLoading(false);
      }
    };

    void loadDriveRecordings();
    return () => { cancelled = true; };
  }, [activeTab, studentId, supabase, liveSessions]);

  // ===================================================
  // MARK LESSON COMPLETE / INCOMPLETE
  // ===================================================

  async function toggleLesson(lesson: CourseLesson) {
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

  const completedLessons = completedLessonIds.size;
  const totalLessons = lessons.length;

  const progressPercentage =
    totalLessons > 0
      ? Math.round(
          (completedLessons / totalLessons) * 100
        )
      : 0;

  // ===================================================
  // RECORDINGS AND MATERIALS
  // ===================================================

  const recordedLessons = liveSessions.filter(
    (lesson) =>
      lesson.recording_available &&
      Boolean(lesson.recording_url)
  );
const cohortRecordings = classResources.filter((resource) => {
  const resourceType = String(
    resource.resource_type || ""
  ).trim().toLowerCase();

  const mimeType = String(
    resource.mime_type || resource.file_type || ""
  ).trim().toLowerCase();

  const fileName = String(
    resource.original_file_name || resource.title || ""
  ).trim().toLowerCase();

  const isVideo =
    mimeType.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v|ogv)$/i.test(fileName) ||
    [
      "recording",
      "video",
      "class_recording",
    ].includes(resourceType);

  return isVideo;
});

const cohortMaterials = classResources.filter((resource) => {
  return !cohortRecordings.some(
    (recording) => recording.id === resource.id
  );
});
  // ===================================================
  // UPCOMING COURSE SESSIONS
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

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={logout}
              className="rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white"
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
        </div>
      </main>
    );
  }

  // ===================================================
  // MAIN DASHBOARD
  // ===================================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-slate-900 selection:bg-teal-100">

      {/* HEADER */}

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-8">
          <div>
            <h1 className="text-xl font-extrabold text-[#082C8B]">
              MedCraft
            </h1>
            <p className="text-xs text-[#12B6AE]">
              Telehealth Academy
            </p>
          </div>

          <div className="hidden items-center gap-4 md:flex">
            <span className="text-sm font-medium text-slate-600">
              Welcome, {profile.full_name || "Student"}
            </span>

            <Link
              href="/student/notifications"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-50"
            >
              <Bell size={17} />
              Notifications
            </Link>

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

        {/* MOBILE NAVIGATION */}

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
                href="/student/notifications"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-bold text-[#082C8B] hover:bg-teal-50"
              >
                <Bell size={18} className="text-[#12B6AE]" />
                Notification Centre
              </Link>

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

      {/* DASHBOARD BODY */}

      <div className="mx-auto flex max-w-[1500px] gap-7 px-4 py-6 md:px-7 md:py-8">

        {/* DESKTOP SIDEBAR */}

        <aside className="hidden w-64 shrink-0 md:block">
          <div className="sticky top-24 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_30px_rgba(15,35,65,0.045)]">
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
                        ? "bg-gradient-to-br from-[#142D52] via-[#082C8B] to-[#205078] text-white"
                        : "text-slate-600 hover:bg-blue-50 hover:text-[#082C8B]"
                    }`}
                  >
                    <Icon size={19} />
                    {item.label}
                  </button>
                );
              })}

              <Link
                href="/student/notifications"
                className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-50"
              >
                <Bell size={19} className="text-[#12B6AE]" />
                <span className="flex-1">Notifications</span>
              </Link>

              <Link
                href="/student/live-classes"
                className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm font-bold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-100"
              >
                <Video size={19} className="text-[#12B6AE]" />
                <span className="flex-1">Full Zoom Timetable</span>
                <ExternalLink size={14} />
              </Link>
            </nav>

            <div className="mt-8 rounded-2xl border border-blue-100/80 bg-[#F0F5FC] p-4">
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

        {/* MAIN CONTENT */}

        <section className="min-w-0 flex-1">

          {/* HERO */}

          <div
            className="relative mb-8 min-h-[300px] overflow-hidden rounded-[30px] bg-[#082C8B] bg-cover bg-center shadow-2xl shadow-slate-900/15 md:min-h-[340px]"
            style={{
              backgroundImage:
                "linear-gradient(105deg, rgba(13,35,67,0.97) 0%, rgba(23,52,95,0.88) 55%, rgba(23,52,95,0.38) 100%), url('/images/medva-background.jpg')",
            }}
          >
            <div className="flex min-h-[300px] flex-col justify-center p-7 md:min-h-[340px] md:p-12">
              <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold tracking-[0.16em] text-teal-200 backdrop-blur-md">
                <GraduationCap size={16} />
                MEDCRAFT TELEHEALTH ACADEMY
              </div>

              <h2 className="max-w-2xl text-3xl font-extrabold leading-[1.08] tracking-tight text-white md:text-5xl lg:text-[3.4rem]">
                Welcome back, {profile.full_name?.split(" ")[0] || "Student"}!
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100 md:text-base">
                Continue your journey towards becoming a skilled Medical Virtual Assistant. Access your classes, complete lessons and build your future in virtual healthcare.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  onClick={() => setActiveTab("courses")}
                  className="flex items-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#219B92]"
                >
                  <BookOpen size={18} />
                  Continue Learning
                </button>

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

          {/* DASHBOARD NOTIFICATIONS */}

          {message && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              <AlertCircle size={19} className="shrink-0" />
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
                      className="rounded-[22px] border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,35,65,0.045)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgba(15,35,65,0.08)]"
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

              {/* LEARNING PROGRESS */}

              <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#142D52] via-[#082C8B] to-[#205078] p-7 text-white shadow-xl shadow-slate-900/10 md:p-9">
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
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>

                <button
                  onClick={() => setActiveTab("courses")}
                  className="mt-6 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#082C8B]"
                >
                  Continue Learning
                </button>
              </div>

              {/* PROGRAMME AND COURSE SESSIONS */}

              <div className="grid gap-6 lg:grid-cols-2">

                {/* MY PROGRAMME */}

                <div className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,35,65,0.045)]">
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
                        (item) => item.course_id === course.id
                      );

                      const courseModuleIds = courseModules.map(
                        (item) => item.id
                      );

                      const courseLessons = lessons.filter(
                        (item) =>
                          courseModuleIds.includes(item.module_id)
                      );

                      const courseCompleted = courseLessons.filter(
                        (item) =>
                          completedLessonIds.has(item.id)
                      ).length;

                      const coursePercentage =
                        courseLessons.length > 0
                          ? Math.round(
                              (courseCompleted / courseLessons.length) * 100
                            )
                          : 0;

                      return (
                        <div
                          key={course.id}
                          className="mb-4 rounded-2xl border border-slate-100 bg-[#F6F8FC] p-4"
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
                              style={{ width: `${coursePercentage}%` }}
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

                {/* COURSE LIVE SESSIONS */}

                <div className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,35,65,0.045)]">
                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="font-bold text-[#082C8B]">
                      Course Live Sessions
                    </h2>
                    <CalendarDays className="text-[#12B6AE]" />
                  </div>

                                    <div className="space-y-4">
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
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-bold text-slate-800">
                                {lesson.title}
                              </h3>
                              <p className="mt-1 text-sm text-slate-500">
                                {lesson.description || "Course live session"}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1">
                                  <CalendarDays size={14} />
                                  {formatCohortClassDate(lesson.session_date)}
                                </span>
                                {lesson.session_time && (
                                  <span className="flex items-center gap-1">
                                    <Clock size={14} />
                                    {lesson.session_time}
                                  </span>
                                )}
                                {lesson.duration_minutes && (
                                  <span>
                                    {lesson.duration_minutes} minutes
                                  </span>
                                )}
                              </div>
                            </div>

                            {lesson.zoom_meeting_url && (
                              <a
                                href={lesson.zoom_meeting_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900"
                              >
                                Join Session
                                <ExternalLink size={15} />
                              </a>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    onClick={() => setActiveTab("live")}
                    className="mt-3 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
                  >
                    View all course sessions
                  </button>
                </div>

                {/* COHORT LIVE CLASSES */}

                <div className="mt-6 rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,35,65,0.045)]">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-[#082C8B]">
                        Cohort Live Classes
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Live and scheduled classes for your cohort.
                      </p>
                    </div>
                    <Video className="text-[#12B6AE]" />
                  </div>

                  {cohortLiveClasses.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No cohort live classes are currently available.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {cohortLiveClasses.slice(0, 3).map((liveClass) => (
                        <div
                          key={liveClass.id}
                          className="rounded-xl border border-slate-100 p-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-bold text-slate-800">
                                {liveClass.title}
                              </h3>
                              {liveClass.description && (
                                <p className="mt-1 text-sm text-slate-500">
                                  {liveClass.description}
                                </p>
                              )}
                              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1">
                                  <CalendarDays size={14} />
                                  {formatCohortClassDate(
                                    liveClass.scheduled_at ||
                                      liveClass.start_time
                                  )}
                                </span>
                                {liveClass.duration_minutes && (
                                  <span>
                                    {liveClass.duration_minutes} minutes
                                  </span>
                                )}
                              </div>
                            </div>

                            {liveClass.join_url && (
                              <a
                                href={liveClass.join_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
                              >
                                Join Class
                                <ExternalLink size={15} />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => setActiveTab("zoom")}
                    className="mt-4 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
                  >
                    View all cohort classes
                  </button>
                </div>
              </div>
            )}

            {/* MY COURSES */}

            {activeTab === "courses" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    My Courses
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Access your enrolled courses and learning materials.
                  </p>
                </div>

                {courses.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <BookOpen
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <h3 className="font-bold text-slate-700">
                      No courses available
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      Your available courses will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {courses.map((course) => {
                      const courseModules = modules.filter(
                        (module) => module.course_id === course.id
                      );

                      const courseModuleIds = courseModules.map(
                        (module) => module.id
                      );

                      const courseLessons = lessons.filter((lesson) =>
                        courseModuleIds.includes(lesson.module_id)
                      );

                      const completedCourseLessons = courseLessons.filter(
                        (lesson) =>
                          completedLessonIds.has(lesson.id)
                      ).length;

                      const courseProgress =
                        courseLessons.length > 0
                          ? Math.round(
                              (completedCourseLessons /
                                courseLessons.length) *
                                100
                            )
                          : 0;

                      return (
                        <div
                          key={course.id}
                          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                        >
                          {course.thumbnail_url ? (
                            <img
                              src={course.thumbnail_url}
                              alt={course.title}
                              className="h-44 w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-44 items-center justify-center bg-gradient-to-br from-blue-50 to-teal-50">
                              <GraduationCap
                                size={48}
                                className="text-[#082C8B]"
                              />
                            </div>
                          )}

                          <div className="p-5">
                            <h3 className="font-bold text-slate-800">
                              {course.title}
                            </h3>

                            <p className="mt-2 line-clamp-3 text-sm text-slate-500">
                              {course.description ||
                                "Continue your learning journey with this course."}
                            </p>

                            <div className="mt-5">
                              <div className="mb-2 flex justify-between text-xs">
                                <span className="text-slate-500">
                                  Learning progress
                                </span>
                                <span className="font-bold text-[#082C8B]">
                                  {courseProgress}%
                                </span>
                              </div>

                              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-[#12B6AE] transition-all"
                                  style={{
                                    width: `${courseProgress}%`,
                                  }}
                                />
                              </div>
                            </div>

                            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                              <span>
                                {courseModules.length} modules
                              </span>
                              <span>
                                {completedCourseLessons}/
                                {courseLessons.length} lessons completed
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* COURSE SESSIONS */}

            {activeTab === "live" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Course Live Sessions
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Your scheduled course sessions and meeting links.
                  </p>
                </div>

                {upcomingSessions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <CalendarDays
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No upcoming course sessions
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      New sessions will appear here when scheduled.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {upcomingSessions.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h3 className="font-bold text-slate-800">
                              {lesson.title}
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                              {lesson.description || "Course live session"}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <CalendarDays size={14} />
                                {formatCohortClassDate(lesson.session_date)}
                              </span>
                              {lesson.session_time && (
                                <span className="flex items-center gap-1">
                                  <Clock size={14} />
                                  {lesson.session_time}
                                </span>
                              )}
                            </div>
                          </div>

                          {lesson.zoom_meeting_url && (
                            <a
                              href={lesson.zoom_meeting_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900"
                            >
                              Join Session
                              <ExternalLink size={15} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ZOOM LIVE CLASSES */}

            {activeTab === "zoom" && (
              <section>
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-[#082C8B]">
                      Zoom Live Classes
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Join classes scheduled for your cohort.
                    </p>
                  </div>

                  <button
                    onClick={refreshCohortContent}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <RefreshCw size={15} />
                    Refresh
                  </button>
                </div>

                {cohortLiveClasses.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <Video
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No live classes available
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Your scheduled cohort classes will appear here.
                    </p>
                    {cohortLiveClassesError && (
                      <p className="mt-3 text-xs text-red-500">
                        {cohortLiveClassesError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cohortLiveClasses.map((liveClass) => (
                      <div
                        key={liveClass.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-slate-800">
                                {liveClass.title}
                              </h3>

                              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                                {liveClass.status || "Scheduled"}
                              </span>
                            </div>

                            {liveClass.description && (
                              <p className="text-sm text-slate-500">
                                {liveClass.description}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <CalendarDays size={14} />
                                {formatCohortClassDate(
                                  liveClass.scheduled_at ||
                                    liveClass.start_time
                                )}
                              </span>

                              {liveClass.duration_minutes && (
                                <span className="flex items-center gap-1">
                                  <Clock size={14} />
                                  {liveClass.duration_minutes} minutes
                                </span>
                              )}
                            </div>
                          </div>

                          {liveClass.join_url && (
                            <a
                              href={liveClass.join_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700"
                            >
                              Join Live Class
                              <ExternalLink size={15} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* RECORDINGS */}

            {activeTab === "recordings" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Class Recordings
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Revisit recorded lessons and cohort classes.
                  </p>
                </div>

                {recordedLessons.length === 0 &&
                cohortRecordings.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <PlayCircle
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No recordings available yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Recordings will appear here when published.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {recordedLessons.length > 0 && (
                      <div>
                        <h3 className="mb-3 font-bold text-slate-800">
                          Course Recordings
                        </h3>

                        <div className="grid gap-4 md:grid-cols-2">
                          {recordedLessons.map((lesson) => (
                            <div
                              key={lesson.id}
                              className="rounded-2xl border border-slate-200 bg-white p-5"
                            >
                              <div className="flex items-start gap-3">
                                <div className="rounded-xl bg-blue-50 p-3">
                                  <PlayCircle
                                    className="text-[#082C8B]"
                                    size={22}
                                  />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h4 className="font-bold text-slate-800">
                                    {lesson.title}
                                  </h4>
                                  <p className="mt-1 text-sm text-slate-500">
                                    Course lesson recording
                                  </p>

                                  <a
                                    href={lesson.recording_url || "#"}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
                                  >
                                    Watch Recording
                                    <ExternalLink size={14} />
                                  </a>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {cohortRecordings.length > 0 && (
                      <div>
                        <h3 className="mb-3 font-bold text-slate-800">
                          Cohort Class Recordings
                        </h3>

                        <div className="grid gap-4 md:grid-cols-2">
                          {cohortRecordings.map((resource) => {
                            const provider = String(
                              resource.resource_provider || ""
                            ).trim().toLowerCase();
                            const title =
                              resource.title ||
                              resource.original_file_name ||
                              "Class recording";
                            const playbackUrl =
                              resource.playback_url || resource.signed_url;

                            return (
                              <div
                                key={resource.id}
                                className="rounded-2xl border border-slate-200 bg-white p-5"
                              >
                                <div className="mb-4 flex items-start gap-3">
                                  <div className="rounded-xl bg-teal-50 p-3">
                                    <Video
                                      className="text-[#12B6AE]"
                                      size={22}
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <h4 className="break-words font-bold text-slate-800">
                                      {title}
                                    </h4>

                                    {(resource.class_title || resource.live_class_title) && (
                                      <p className="mt-1 text-sm text-slate-500">
                                        {resource.class_title || resource.live_class_title}
                                      </p>
                                    )}

                                    {resource.description && (
                                      <p className="mt-2 text-sm text-slate-500">
                                        {resource.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {provider === "r2" ? (
                                  <SecureR2Player
                                    resourceId={String(resource.id)}
                                    title={title}
                                  />
                                ) : provider.includes("cloudflare") ? (
                                  playbackUrl ? (
                                    <SecureCloudflarePlayer
                                      title={title}
                                      playbackUrl={playbackUrl}
                                    />
                                  ) : (
                                    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                                      This recording is not ready yet.
                                    </p>
                                  )
                                ) : playbackUrl ? (
                                  <video
                                    controls
                                    playsInline
                                    preload="metadata"
                                    controlsList="nodownload"
                                    className="aspect-video w-full rounded-xl bg-black"
                                    src={playbackUrl}
                                  >
                                    Your browser does not support video playback.
                                  </video>
                                ) : (
                                  <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                                    This recording is not ready yet.
                                  </p>
                                )}

                                {resource.download_url && (
                                  <a
                                    href={resource.download_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
                                  >
                                    Download Recording
                                    <ExternalLink size={14} />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* CLASS MATERIALS */}

            {activeTab === "materials" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Class Materials
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Download presentations, PDFs, and other class resources.
                  </p>
                </div>

                {cohortMaterials.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <FileText
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No class materials available
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Published class resources will appear here.
                    </p>
                    {classResourcesError && (
                      <p className="mt-3 text-xs text-red-500">
                        {classResourcesError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {cohortMaterials.map((resource) => {
                      const fileUrl =
                        resource.download_url || resource.signed_url;

                      return (
                        <div
                          key={resource.id}
                          className="rounded-2xl border border-slate-200 bg-white p-5"
                        >
                          <div className="flex items-start gap-3">
                            <div className="rounded-xl bg-blue-50 p-3">
                              <FileText
                                size={22}
                                className="text-[#082C8B]"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <h3 className="break-words font-bold text-slate-800">
                                {resource.title ||
                                  resource.original_file_name ||
                                  "Class material"}
                              </h3>

                              {resource.class_title && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {resource.class_title}
                                </p>
                              )}

                              {resource.description && (
                                <p className="mt-2 text-sm text-slate-500">
                                  {resource.description}
                                </p>
                              )}

                              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-400">
                                {resource.resource_type && (
                                  <span>{resource.resource_type}</span>
                                )}

                                {resource.file_size && (
                                  <span>{resource.file_size}</span>
                                )}

                                {resource.file_size_bytes && (
                                  <span>
                                    {(
                                      resource.file_size_bytes /
                                      (1024 * 1024)
                                    ).toFixed(2)}{" "}
                                    MB
                                  </span>
                                )}
                              </div>

                              {fileUrl ? (
                                <a
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
                                >
                                  Download Material
                                  <ExternalLink size={14} />
                                </a>
                              ) : (
                                <p className="mt-3 text-xs text-amber-600">
                                  This resource is not available for download
                                  yet.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ASSESSMENTS */}

            {activeTab === "assessments" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    Assessments
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    View your published assessments and complete outstanding
                    tests.
                  </p>
                </div>

                {assessments.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <ClipboardList
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No assessments available
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Published assessments for your programme will appear
                      here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {assessments.map((assessment) => {
                      const existingResult = results.find(
                        (result) =>
                          result.assessment_id === assessment.id
                      );

                      return (
                        <div
                          key={assessment.id}
                          className="rounded-2xl border border-slate-200 bg-white p-5"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-bold text-slate-800">
                                {assessment.title}
                              </h3>

                              {assessment.description && (
                                <p className="mt-1 text-sm text-slate-500">
                                  {assessment.description}
                                </p>
                              )}

                              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                                <span>
                                  {assessment.assessment_type ||
                                    "Assessment"}
                                </span>

                                <span>
                                  {assessment.total_marks} total marks
                                </span>

                                <span>
                                  Pass mark: {assessment.pass_mark}
                                </span>

                                {assessment.duration_minutes && (
                                  <span>
                                    {assessment.duration_minutes} minutes
                                  </span>
                                )}
                              </div>

                              {existingResult && (
                                <p className="mt-3 text-sm font-semibold text-teal-700">
                                  Previous result: {existingResult.score}/
                                  {existingResult.total_marks}
                                </p>
                              )}
                            </div>

                            <Link
                              href={`/student/assessments/${assessment.id}`}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900"
                            >
                              {existingResult
                                ? "View Assessment"
                                : "Start Assessment"}
                              <ExternalLink size={15} />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* MY RESULTS */}

            {activeTab === "results" && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#082C8B]">
                    My Results
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review your assessment scores and performance.
                  </p>
<<<<<<< HEAD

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
                      className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,35,65,0.045)]"
                    >

                      <h3 className="font-bold text-[#17345F]">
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
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#17345F] px-5 py-3 text-sm font-bold text-white"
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
    ASSESSMENTS TAB
================================================= */}
{activeTab === "assessments" && (
  <div className="space-y-6">
    <div>
      <p className="text-sm font-semibold text-[#12B6AE]">
        MEDCRAFT TELEHEALTH ACADEMY
      </p>
      <h2 className="mt-2 text-2xl font-extrabold text-[#082C8B]">
        My Assessments
      </h2>
      <p className="mt-2 text-sm text-slate-500">
        View and complete your assigned assessments.
      </p>
    </div>

    {assessments.length === 0 ? (
      <div className="rounded-2xl border bg-white p-8 text-center">
        <ClipboardList
          size={42}
          className="mx-auto text-[#12B6AE]"
        />
        <h3 className="mt-4 font-bold text-[#082C8B]">
          No assessments available
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          Your published assessments will appear here once assigned to your course or cohort.
        </p>
      </div>
    ) : (
      <div className="grid gap-5 md:grid-cols-2">
        {assessments.map((assessment) => {
          const submitted = results.find(
            (r) => r.assessment_id === assessment.id
          );

          return (
            <div
              key={assessment.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <ClipboardList
                  size={30}
                  className="text-[#12B6AE]"
                />
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                  submitted
                    ? "bg-green-100 text-green-700"
                    : "bg-blue-100 text-blue-700"
                }`}>
                  {submitted ? "Completed" : "Available"}
                </span>
              </div>

              <h3 className="mt-5 text-lg font-bold text-[#082C8B]">
                {assessment.title}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {assessment.description || "Complete this assessment to evaluate your learning progress."}
              </p>

              <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-600">
                <span>Total marks: {assessment.total_marks ?? 0}</span>
                <span>
                  Duration: {assessment.duration_minutes ?? "N/A"} minutes
                </span>
              </div>

              {submitted ? (
                <div className="mt-5 rounded-xl bg-green-50 p-4">
                  <p className="font-bold text-green-800">
                    Assessment submitted
                  </p>
                  <p className="mt-2 text-sm text-green-700">
                    Score: {submitted.score} / {submitted.total_marks}
                  </p>
                  <p className="mt-1 text-sm text-green-700">
                    Result: {submitted.result_status}
                  </p>
                </div>
              ) : (
                <Link
                  href={`/student/assessments/${assessment.id}`}
                  className="mt-6 flex w-full items-center justify-center rounded-xl bg-[#082C8B] px-5 py-3 font-bold text-white hover:bg-[#12B6AE]"
                >
                  Start Assessment →
                </Link>
              )}
            </div>
          );
        })}
      </div>
    )}
  </div>
)}

{/* =================================================
    MY RESULTS TAB
================================================= */}
{activeTab === "results" && (
  <div className="space-y-6">
    <h2 className="text-2xl font-extrabold text-[#082C8B]">
      My Assessment Results
    </h2>

    {results.length === 0 ? (
      <div className="rounded-2xl border bg-white p-8 text-center">
        <Trophy
          size={42}
          className="mx-auto text-[#12B6AE]"
        />
        <h3 className="mt-4 font-bold text-[#082C8B]">
          No results yet
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          Your submitted assessment results will appear here.
        </p>
      </div>
    ) : (
      <div className="space-y-4">
        {results.map((result) => {
          const assessment = assessments.find(
            (a) => a.id === result.assessment_id
          );

          return (
            <div
              key={result.id}
              className="rounded-2xl border bg-white p-6 shadow-sm"
            >
              <h3 className="font-bold text-[#082C8B]">
                {assessment?.title || "Assessment"}
              </h3>

              <p className="mt-3 text-sm text-slate-600">
                Score: {result.score} / {result.total_marks}
              </p>

              <p className="mt-2 text-sm text-slate-600">
                Percentage: {result.percentage}%
              </p>

              <span className="mt-4 inline-block rounded-full bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700">
                {result.result_status}
              </span>
            </div>
          );
        })}
      </div>
    )}
  </div>
)}

          {/* =================================================
              RECORDINGS TAB
          ================================================= */}
          {/* =================================================
              RECORDINGS TAB
          ================================================= */}

          {activeTab === "recordings" && (
            <div className="space-y-6">

              <div>
                <p className="text-sm font-semibold text-[#28AFA5]">
                  MEDCRAFT TRAINING LIBRARY
                </p>

                <h2 className="mt-2 text-2xl font-extrabold text-[#17345F]">
                  Recorded Training Sessions
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Access your weekly training recordings. Select a week to view
                  its videos and play available sessions.
                </p>
              </div>

              {/* GOOGLE DRIVE WEEKLY RECORDINGS */}

              <section className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-[#17345F]">
                    Weekly Training Videos
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Open a week below to access its recorded lessons.
                  </p>
                </div>

                <div className="grid gap-4">
                  {[
                    {
                      title: "Week 1",
                      description: "Week 1 training recordings",
                      folderId: "1aRS01RHg7bjd0VjCKZSN3R-KZAMfGJOl",
                    },
                    {
                      title: "Week 2",
                      description: "Week 2 training recordings",
                      folderId: "15I7a2mvG8q6DdO1ex7tWCKdjTndCMa3V",
                    },
                    {
                      title: "Week 3",
                      description: "Week 3 training recordings",
                      folderId: "1MrBF5fOv7Cq6Wdr-xWBn7HOCkdzyZlzY",
                    },
                    {
                      title: "Week 4",
                      description: "Week 4 training recordings",
                      folderId: "11Gox9KNHerUxdgNdoLdQxVEp745znDBO",
                    },
                  ].map((week) => (
                    <details
                      key={week.folderId}
                      className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 transition hover:bg-slate-50">
                        <div className="flex min-w-0 items-center gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#28AFA5]">
                            <PlayCircle size={25} />
                          </div>

                          <div>
                            <h4 className="font-bold text-[#17345F]">
                              {week.title}
                            </h4>

                            <p className="mt-1 text-xs text-slate-500">
                              {week.description}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 text-sm font-semibold text-[#28AFA5] group-open:hidden">
                          Open
                        </span>

                        <span className="hidden shrink-0 text-sm font-semibold text-slate-500 group-open:block">
                          Close
                        </span>
                      </summary>

                      <div className="border-t border-slate-100 p-3 sm:p-5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#17345F]">
                            {week.title} Videos
                          </p>

                          <a
                            href={`https://drive.google.com/drive/folders/${week.folderId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#28AFA5] hover:underline"
                          >
                            Open in Google Drive
                          </a>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                          <iframe
                            title={`${week.title} training recordings`}
                            src={`https://drive.google.com/embeddedfolderview?id=${week.folderId}#list`}
                            className="h-[420px] w-full border-0 sm:h-[520px]"
                            loading="lazy"
                            allow="autoplay; fullscreen"
                          />
                        </div>

                        <p className="mt-3 text-xs leading-5 text-slate-500">
                          Select a video inside the folder to open its Google
                          Drive preview. Playback availability depends on the
                          file's sharing permissions.
                        </p>
                      </div>
                    </details>
                  ))}
                </div>
              </section>

              {/* PUBLISHED COHORT RECORDINGS */}

              {classResourcesError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                  {classResourcesError}
                </div>
              )}

              {cohortRecordings.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-lg font-bold text-[#17345F]">
                    Additional Published Recordings
                  </h3>

                  {cohortRecordings.map((resource) => (
                    <article
                      key={resource.id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <div className="flex flex-col justify-between gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-start">
                        <div>
                          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-teal-800">
                            Published cohort recording
                          </span>

                          <h3 className="mt-3 text-lg font-extrabold text-[#17345F]">
                            {resource.title}
                          </h3>

                          <p className="mt-1 text-sm text-slate-500">
                            {resource.class_title}
                          </p>

                          {resource.description && (
                            <p className="mt-2 text-sm leading-6 text-slate-600">
                              {resource.description}
                            </p>
                          )}
                        </div>

                        <span className="text-xs text-slate-400">
                          {formatCohortClassDate(resource.created_at)}
                        </span>
                      </div>

                      <div className="bg-black">
                        <video
                          key={resource.id}
                          controls
                          playsInline
                          preload="metadata"
                          className="block aspect-video w-full bg-black"
                          src={resource.signed_url}
                        >
                          Your browser does not support embedded video playback.
                        </video>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <span className="text-xs text-slate-500">
                          {resource.original_file_name}
                        </span>

                        <a
                          href={resource.download_url}
                          download={resource.original_file_name}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#17345F] hover:border-[#28AFA5]"
                        >
                          <ExternalLink size={15} />
                          Download recording
                        </a>
                      </div>
                    </article>
                  ))}
                </section>
              )}

              {/* COURSE LESSON RECORDINGS */}

              {recordedLessons.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-lg font-bold text-[#17345F]">
                    Course Lesson Recordings
                  </h3>

                  {recordedLessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-teal-50 p-3 text-[#28AFA5]">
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
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#28AFA5] px-5 py-3 text-sm font-bold text-white"
                      >
                        Watch Recording
                        <PlayCircle size={17} />
                      </a>
                    </div>
                  ))}
                </section>
              )}
=======
                </div>

                {results.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <Trophy
                      size={38}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-semibold text-slate-700">
                      No results available
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Your submitted assessment results will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {results.map((result) => {
                      const assessment = assessments.find(
                        (item) => item.id === result.assessment_id
                      );

                      const percentage =
                        Number(result.percentage) ||
                        (Number(result.total_marks) > 0
                          ? Math.round(
                              (Number(result.score) /
                                Number(result.total_marks)) *
                                100
                            )
                          : 0);

                      const passed =
                        result.result_status?.toLowerCase() === "passed" ||
                        result.result_status?.toLowerCase() === "pass";

                      return (
                        <div
                          key={result.id}
                          className="rounded-2xl border border-slate-200 bg-white p-5"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-bold text-slate-800">
                                {assessment?.title || "Assessment"}
                              </h3>

                              <p className="mt-1 text-xs text-slate-500">
                                Submitted:{" "}
                                {result.submitted_at
                                  ? new Date(
                                      result.submitted_at
                                    ).toLocaleString("en-NG", {
                                      dateStyle: "medium",
                                      timeStyle: "short",
                                      timeZone: "Africa/Lagos",
                                    })
                                  : "Date unavailable"}
                              </p>

                              <div className="mt-3 flex flex-wrap items-center gap-3">
                                <span className="text-sm font-semibold text-slate-700">
                                  Score: {result.score}/
                                  {result.total_marks}
                                </span>

                                <span className="text-sm font-semibold text-slate-700">
                                  {percentage}%
                                </span>
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

                                <span
                                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    passed
                                      ? "bg-teal-50 text-teal-700"
                                      : "bg-red-50 text-red-600"
                                  }`}
                                >
                                  {result.result_status ||
                                    (passed ? "Passed" : "Not Passed")}
                                </span>
                              </div>
                            </div>

<<<<<<< HEAD
          {/* =================================================
              FOOTER
          ================================================= */}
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
              className="flex items-center gap-2 text-sm font-semibold text-[#17345F] hover:text-[#28AFA5] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />

              Refresh Dashboard
            </button>

=======
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#12B6AE] text-lg font-bold text-[#082C8B]">
                              {percentage}%
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
          </div>
        </main>
      </div>
    </div>
  );
}