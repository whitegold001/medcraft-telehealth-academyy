import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// MedCraft Admin Analytics API
// Authenticates administrators and reads existing academy tables only.

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing.");
  }
  return createSupabaseAdmin<any>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function monthKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function getLastSixMonths() {
  const now = new Date();
  const result: { key: string; label: string }[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    result.push({
      key: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
      label: new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(date),
    });
  }
  return result;
}

async function exactCount(query: PromiseLike<any>, label: string): Promise<number> {
  const result = await query;
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.count ?? 0;
}

export async function GET(request: Request) {
  // Required before request.headers when Cache Components are enabled.
  await connection();

  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      return NextResponse.json({ success: false, error: "Administrator login is required." }, { status: 401 });
    }

    const admin = getAdminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) {
      return NextResponse.json({ success: false, error: "Your administrator session has expired." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile || !["admin", "super_admin"].includes(normalize(profile.role))) {
      return NextResponse.json({ success: false, error: "Administrator access is required." }, { status: 403 });
    }

    const [
      totalStudents,
      paidProfiles,
      totalCourses,
      totalCohorts,
      totalCertificates,
      issuedCertificates,
      totalAssessments,
      unreadNotifications,
      profilesResult,
      enrollmentsResult,
      cohortsResult,
      liveClassesResult,
      assessmentResultsResult,
      coursesResult,
    ] = await Promise.all([
      exactCount(admin.from("profiles").select("id", { count: "exact", head: true }).ilike("role", "student"), "Count students"),
      exactCount(admin.from("profiles").select("id", { count: "exact", head: true }).ilike("role", "student").ilike("payment_status", "paid"), "Count paid profiles"),
      exactCount(admin.from("courses").select("id", { count: "exact", head: true }), "Count courses"),
      exactCount(admin.from("cohorts").select("id", { count: "exact", head: true }), "Count cohorts"),
      exactCount(admin.from("certificates").select("id", { count: "exact", head: true }), "Count certificate records"),
      exactCount(admin.from("certificates").select("id", { count: "exact", head: true }).ilike("status", "issued"), "Count issued certificates"),
      exactCount(admin.from("assessments").select("id", { count: "exact", head: true }), "Count assessments"),
      exactCount(admin.from("student_notifications").select("id", { count: "exact", head: true }).eq("is_read", false), "Count unread notifications"),
      admin.from("profiles").select("id, created_at, cohort_id, payment_status, enrollment_status").ilike("role", "student").order("created_at", { ascending: false }).range(0, 4999),
      admin.from("course_enrollments").select("id, student_id, course_id, cohort_id, payment_status, enrollment_status, enrolled_at").order("enrolled_at", { ascending: false }).range(0, 4999),
      admin.from("cohorts").select("id, name").order("name", { ascending: true }),
      admin.from("live_classes").select("id, title, cohort_id, status, scheduled_at, live_started_at, live_ended_at").order("scheduled_at", { ascending: false }).range(0, 4999),
      admin.from("assessment_results").select("id, result_status, percentage, submitted_at").order("submitted_at", { ascending: false }).range(0, 4999),
      admin.from("courses").select("id, title, status").order("title", { ascending: true }),
    ]);

    const detailResults = [
      ["Student profiles", profilesResult],
      ["Course enrolments", enrollmentsResult],
      ["Cohorts", cohortsResult],
      ["Live classes", liveClassesResult],
      ["Assessment results", assessmentResultsResult],
      ["Courses", coursesResult],
    ] as const;
    for (const [label, result] of detailResults) {
      if (result.error) throw new Error(`${label}: ${result.error.message}`);
    }

    const students = profilesResult.data || [];
    const enrollments = enrollmentsResult.data || [];
    const cohorts = cohortsResult.data || [];
    const liveClasses = liveClassesResult.data || [];
    const assessmentResults = assessmentResultsResult.data || [];
    const courses = coursesResult.data || [];

    const activeEnrollments = enrollments.filter((row: any) => normalize(row.payment_status) === "paid" && normalize(row.enrollment_status) === "active");
    const pendingEnrollments = enrollments.filter((row: any) => normalize(row.payment_status) !== "paid" || normalize(row.enrollment_status) !== "active");

    const passed = assessmentResults.filter((row: any) => ["pass", "passed"].includes(normalize(row.result_status)));
    const failed = assessmentResults.filter((row: any) => ["fail", "failed"].includes(normalize(row.result_status)));
    const otherResults = Math.max(0, assessmentResults.length - passed.length - failed.length);
    const liveCount = liveClasses.filter((row: any) => normalize(row.status) === "live").length;
    const scheduledCount = liveClasses.filter((row: any) => normalize(row.status) === "scheduled").length;
    const completedCount = liveClasses.filter((row: any) => normalize(row.status) === "completed").length;
    const cancelledCount = liveClasses.filter((row: any) => normalize(row.status) === "cancelled").length;

    const months = getLastSixMonths();
    const monthlyCounts = new Map<string, number>(months.map((month): [string, number] => [month.key, 0]));
    for (const row of enrollments) {
      const key = monthKey(row.enrolled_at);
      if (key && monthlyCounts.has(key)) monthlyCounts.set(key, (monthlyCounts.get(key) || 0) + 1);
    }
    const enrollmentTrend = months.map((month) => ({ month: month.label, total: monthlyCounts.get(month.key) || 0 }));

    const cohortNames = new Map<string, string>(cohorts.map((row: any): [string, string] => [String(row.id), String(row.name || "Unnamed cohort")]));
    const cohortCounts = new Map<string, number>();
    for (const student of students) {
      const cohortId = student.cohort_id ? String(student.cohort_id) : "unassigned";
      cohortCounts.set(cohortId, (cohortCounts.get(cohortId) || 0) + 1);
    }
    const studentDistribution = [...cohortCounts.entries()]
      .map(([id, total]) => ({ cohort: id === "unassigned" ? "Unassigned" : cohortNames.get(id) || "Other cohort", total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);

    const recentClasses = liveClasses.slice(0, 8).map((row: any) => ({
      id: row.id,
      title: row.title,
      status: normalize(row.status),
      scheduled_at: row.scheduled_at,
      cohort: row.cohort_id ? cohortNames.get(String(row.cohort_id)) || "Unknown cohort" : "Unassigned",
    }));

    return NextResponse.json({
      success: true,
      generatedAt: new Date().toISOString(),
      metrics: {
        totalStudents,
        paidProfiles,
        unpaidProfiles: Math.max(0, totalStudents - paidProfiles),
        totalCourses,
        totalCohorts,
        totalCertificates,
        issuedCertificates,
        totalAssessments,
        activeEnrollments: activeEnrollments.length,
        pendingEnrollments: pendingEnrollments.length,
        liveClasses: liveCount,
        scheduledClasses: scheduledCount,
        completedClasses: completedCount,
        cancelledClasses: cancelledCount,
        unreadNotifications,
        totalAssessmentResults: assessmentResults.length,
        passRate: assessmentResults.length ? Math.round((passed.length / assessmentResults.length) * 100) : 0,
      },
      enrollmentTrend,
      studentDistribution,
      assessmentOutcomes: { passed: passed.length, failed: failed.length, other: otherResults },
      courseStatusCounts: {
        published: courses.filter((row: any) => normalize(row.status) === "published").length,
        draft: courses.filter((row: any) => normalize(row.status) === "draft").length,
        other: courses.filter((row: any) => !["published", "draft"].includes(normalize(row.status))).length,
      },
      recentClasses,
      dataNotes: {
        detailRowsMaximum: 5000,
        paidProfilesSource: "profiles.payment_status",
        activeEnrollmentRule: "course_enrollments.payment_status=paid AND enrollment_status=active",
        attendance: "Use the existing Attendance Analytics module; attendance schema has not been added to this API.",
      },
    }, {
      status: 200,
      headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" },
    });
  } catch (error) {
    console.error("MedCraft admin analytics API error:", error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unable to load academy analytics.",
    }, { status: 500 });
  }
}

