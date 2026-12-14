
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  RefreshCw,
  User,
  Mail,
  Phone,
  BookOpen,
  CheckCircle2,
  Clock,
  Award,
  GraduationCap,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  cohort_id: string | null;
};

type Enrollment = {
  id: string;
  course_id: string;
  enrollment_status: string | null;
  payment_status: string | null;
  enrolled_at: string | null;
};

type Course = {
  id: string;
  title: string;
};

type Module = {
  id: string;
  course_id: string;
  title: string;
  module_order: number | null;
};

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  lesson_number: number | null;
  duration_minutes: number | null;
};

type Progress = {
  lesson_id: string;
  completed: boolean;
  completed_at: string | null;
  last_accessed_at: string | null;
};

type Certificate = {
  id: string;
  certificate_id: string;
  programme_name: string;
  status: string;
  issue_date: string | null;
  certificate_url: string | null;
  exam_score: number | null;
};

function IndividualStudentProgressContent() {
  const params = useParams<{ studentId: string }>();
  const studentId = params.studentId;

  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [student, setStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);

  const loadData = useCallback(async () => {
    if (!studentId) return;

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

      const { data: studentData, error: studentError } =
        await supabase
          .from("profiles")
          .select(
            "id, full_name, email, phone, programme, cohort_id"
          )
          .eq("id", studentId)
          .eq("role", "student")
          .single();

      if (studentError) throw studentError;

      if (!studentData) {
        throw new Error("Student record was not found.");
      }

      setStudent(studentData as Student);

      const { data: enrollmentData, error: enrollmentError } =
        await supabase
          .from("course_enrollments")
          .select(
            "id, course_id, enrollment_status, payment_status, enrolled_at"
          )
          .eq("student_id", studentId)
          .ilike("enrollment_status", "active");

      if (enrollmentError) throw enrollmentError;

      const enrollmentList = (enrollmentData || []) as Enrollment[];

      setEnrollments(enrollmentList);

      const courseIds = [
        ...new Set(enrollmentList.map((item) => item.course_id)),
      ];

      if (courseIds.length === 0) {
        setCourses([]);
        setModules([]);
        setLessons([]);
        setProgress([]);
        setCertificates([]);
        return;
      }

      const [
        courseResult,
        moduleResult,
        certificateResult,
      ] = await Promise.all([
        supabase
          .from("courses")
          .select("id, title")
          .in("id", courseIds),

        supabase
          .from("course_modules")
          .select("id, course_id, title, module_order")
          .in("course_id", courseIds)
          .eq("status", "published")
          .order("module_order"),

        supabase
          .from("certificates")
          .select(
            "id, certificate_id, programme_name, status, issue_date, certificate_url, exam_score"
          )
          .eq("student_id", studentId),
      ]);

      if (courseResult.error) throw courseResult.error;
      if (moduleResult.error) throw moduleResult.error;
      if (certificateResult.error) throw certificateResult.error;

      const courseList = (courseResult.data || []) as Course[];
      const moduleList = (moduleResult.data || []) as Module[];

      setCourses(courseList);
      setModules(moduleList);
      setCertificates(
        (certificateResult.data || []) as Certificate[]
      );

      const moduleIds = moduleList.map((item) => item.id);

      if (moduleIds.length === 0) {
        setLessons([]);
        setProgress([]);
        return;
      }

      const { data: lessonData, error: lessonError } =
        await supabase
          .from("course_lessons")
          .select(
            "id, module_id, title, lesson_number, duration_minutes"
          )
          .in("module_id", moduleIds)
          .eq("status", "published")
          .order("lesson_number");

      if (lessonError) throw lessonError;

      const lessonList = (lessonData || []) as Lesson[];

      setLessons(lessonList);

      const lessonIds = lessonList.map((item) => item.id);

      if (lessonIds.length === 0) {
        setProgress([]);
        return;
      }

      const { data: progressData, error: progressError } =
        await supabase
          .from("lesson_progress")
          .select(
            "lesson_id, completed, completed_at, last_accessed_at"
          )
          .eq("student_id", studentId)
          .in("lesson_id", lessonIds);

      if (progressError) throw progressError;

      setProgress((progressData || []) as Progress[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load student progress."
      );
    } finally {
      setLoading(false);
    }
  }, [studentId, router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const completedIds = new Set(
    progress
      .filter((item) => item.completed)
      .map((item) => item.lesson_id)
  );

  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((lesson) =>
    completedIds.has(lesson.id)
  ).length;

  const percentage =
    totalLessons > 0
      ? Math.round((completedLessons / totalLessons) * 100)
      : 0;

  const lastActivity = progress
    .map((item) => item.last_accessed_at)
    .filter((item): item is string => Boolean(item))
    .sort(
      (a, b) =>
        new Date(b).getTime() - new Date(a).getTime()
    )[0];

  const formatDate = (date: string | null) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <div className="text-center">
          <RefreshCw
            className="mx-auto mb-4 animate-spin text-[#12B6AE]"
            size={35}
          />
          <p className="font-semibold text-[#082C8B]">
            Loading student records...
          </p>
        </div>
      </div>
    );
  }

  if (error || !student) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-white p-8">
          <AlertCircle
            size={35}
            className="mb-4 text-red-500"
          />
          <h1 className="text-xl font-bold text-[#082C8B]">
            Unable to load student
          </h1>
          <p className="mt-3 text-sm text-red-600">
            {error || "Student record not found."}
          </p>
          <Link
            href="/admin/learning-progress"
            className="mt-6 inline-flex rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
          >
            Return to Learning Progress
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-gray-900">
      <header className="border-b bg-white px-5 py-6">
        <div className="mx-auto max-w-7xl">
          <Link
            href="/admin/learning-progress"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#082C8B]"
          >
            <ArrowLeft size={17} />
            All Student Progress
          </Link>

          <p className="mt-5 text-sm font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-2xl font-extrabold text-[#082C8B] md:text-3xl">
            Individual Student Progress
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-7 p-4 md:p-8">
        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#082C8B]">
              <User size={32} />
            </div>

            <div className="flex-1">
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                {student.full_name || "Unnamed Student"}
              </h2>

              <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                <Mail size={15} />
                {student.email || "No email"}
              </p>

              <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                <Phone size={15} />
                {student.phone || "No phone number"}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                Programme: {student.programme || "Not specified"}
              </p>
            </div>

            <button
              onClick={loadData}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Active Enrolments",
              value: enrollments.length,
              icon: GraduationCap,
            },
            {
              label: "Total Lessons",
              value: totalLessons,
              icon: BookOpen,
            },
            {
              label: "Completed Lessons",
              value: completedLessons,
              icon: CheckCircle2,
            },
            {
              label: "Overall Progress",
              value: `${percentage}%`,
              icon: Award,
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border bg-white p-5 shadow-sm"
              >
                <Icon className="mb-4 text-[#12B6AE]" size={26} />
                <p className="text-sm text-gray-500">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                  {item.value}
                </p>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="font-bold text-[#082C8B]">
            Learning Completion
          </h2>

          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="text-gray-500">
              Course lesson completion
            </span>
            <strong className="text-[#082C8B]">
              {percentage}%
            </strong>
          </div>

          <div className="mt-3 h-4 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-[#12B6AE] transition-all"
              style={{ width: `${percentage}%` }}
            />
          </div>

          <p className="mt-3 text-sm text-gray-500">
            {completedLessons} of {totalLessons} published lessons completed.
          </p>

          <div className="mt-5 flex items-center gap-2 text-sm text-gray-500">
            <Clock size={17} className="text-[#12B6AE]" />
            Last activity: {formatDate(lastActivity || null)}
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-[#082C8B]">
            Course and Lesson History
          </h2>

          {enrollments.length === 0 ? (
            <p className="text-sm text-gray-500">
              No active course enrolments found.
            </p>
          ) : (
            enrollments.map((enrollment) => {
              const course = courses.find(
                (item) => item.id === enrollment.course_id
              );

              const courseModules = modules.filter(
                (item) => item.course_id === enrollment.course_id
              );

              return (
                <div
                  key={enrollment.id}
                  className="mb-6 rounded-xl border border-gray-200 p-5 last:mb-0"
                >
                  <h3 className="text-lg font-bold text-[#082C8B]">
                    {course?.title || "Course"}
                  </h3>

                  <p className="mt-2 text-xs text-gray-500">
                    Enrolled: {formatDate(enrollment.enrolled_at)}
                    {" · "}
                    Payment: {enrollment.payment_status || "Unknown"}
                  </p>

                  {courseModules.map((module) => {
                    const moduleLessons = lessons.filter(
                      (lesson) => lesson.module_id === module.id
                    );

                    return (
                      <div key={module.id} className="mt-5">
                        <h4 className="mb-3 font-bold text-gray-800">
                          {module.title}
                        </h4>

                        {moduleLessons.length === 0 ? (
                          <p className="text-xs text-gray-400">
                            No published lessons.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {moduleLessons.map((lesson) => {
                              const isCompleted = completedIds.has(
                                lesson.id
                              );

                              const lessonProgress = progress.find(
                                (item) =>
                                  item.lesson_id === lesson.id
                              );

                              return (
                                <div
                                  key={lesson.id}
                                  className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3"
                                >
                                  <div>
                                    <p className="text-sm font-semibold text-gray-800">
                                      {lesson.title}
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                      {lesson.duration_minutes || 0} minutes
                                    </p>

                                    {lessonProgress?.completed_at && (
                                      <p className="mt-1 text-xs text-gray-400">
                                        Completed: {formatDate(
                                          lessonProgress.completed_at
                                        )}
                                      </p>
                                    )}
                                  </div>

                                  <span
                                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                                      isCompleted
                                        ? "bg-green-100 text-green-700"
                                        : "bg-amber-100 text-amber-700"
                                    }`}
                                  >
                                    {isCompleted
                                      ? "Completed"
                                      : "Pending"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-bold text-[#082C8B]">
            Certificate Records
          </h2>

          {certificates.length === 0 ? (
            <p className="text-sm text-gray-500">
              No certificates have been issued to this student.
            </p>
          ) : (
            <div className="space-y-3">
              {certificates.map((certificate) => (
                <div
                  key={certificate.id}
                  className="rounded-xl border p-4"
                >
                  <h3 className="font-bold text-gray-800">
                    {certificate.programme_name}
                  </h3>

                  <p className="mt-2 text-sm text-gray-500">
                    Certificate ID: {certificate.certificate_id}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    Exam score: {certificate.exam_score ?? "Not recorded"}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    Issue date: {formatDate(certificate.issue_date)}
                  </p>

                  <span className="mt-3 inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                    {certificate.status}
                  </span>

                  {certificate.certificate_url && (
                    <a
                      href={certificate.certificate_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 block text-sm font-bold text-[#082C8B] underline"
                    >
                      View Certificate
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="rounded-xl border border-teal-100 bg-teal-50 p-5">
          <h3 className="font-bold text-[#082C8B]">
            Certificate Readiness
          </h3>

          <p className="mt-2 text-sm leading-6 text-gray-600">
            Lesson completion is displayed separately from certificate
            eligibility. Certificate eligibility must also consider
            examination results and the academy's certification rules.
          </p>
        </div>
      </div>

      <footer className="border-t bg-white p-5 text-center text-xs text-gray-500">
        MedCraft Telehealth Academy · Student Records
      </footer>
    </main>
  );
}
// ================================================
// PAGE WRAPPER
// Provides Suspense for dynamic student parameters.
// ================================================

export default function IndividualStudentProgressPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-6">
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#12B6AE]" />

            <p className="font-semibold text-[#082C8B]">
              Loading student progress...
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Preparing the student's learning report.
            </p>
          </div>
        </main>
      }
    >
      <IndividualStudentProgressContent />
    </Suspense>
  );
}