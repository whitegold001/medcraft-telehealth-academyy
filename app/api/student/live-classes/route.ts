
import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase configuration is missing.");
  }

  return createSupabaseAdmin<any>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function isEligible(payment: unknown, enrollment: unknown) {
  return (
    normalize(payment) === "paid" &&
    normalize(enrollment) === "active"
  );
}

function getClassStatus(item: any): string {
  const status = normalize(item.status);

  if (["cancelled", "canceled"].includes(status)) {
    return "cancelled";
  }

  if (
    ["completed", "ended", "finished"].includes(status) ||
    item.live_ended_at
  ) {
    return "completed";
  }

  const started = item.live_started_at
    ? new Date(item.live_started_at).getTime()
    : NaN;

  const ended = item.live_ended_at
    ? new Date(item.live_ended_at).getTime()
    : NaN;

  if (
    status === "live" &&
    Number.isFinite(started) &&
    started <= Date.now() &&
    !Number.isFinite(ended)
  ) {
    return "live";
  }

  return "scheduled";
}

export async function GET(request: Request) {
  await connection();

  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Student login is required." },
        { status: 401 }
      );
    }

    const admin = getAdminClient();

    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Your session has expired." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role, cohort_id, payment_status, enrollment_status")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || normalize(profile.role) !== "student") {
      return NextResponse.json(
        { success: false, error: "Student portal access is required." },
        { status: 403 }
      );
    }

    const { data: enrollments, error: enrollmentError } = await admin
      .from("course_enrollments")
      .select("cohort_id, payment_status, enrollment_status")
      .eq("student_id", user.id);

    if (enrollmentError) throw enrollmentError;

    const cohortIds = new Set<string>();

    if (
      profile.cohort_id &&
      isEligible(profile.payment_status, profile.enrollment_status)
    ) {
      cohortIds.add(String(profile.cohort_id));
    }

    for (const enrollment of enrollments || []) {
      if (
        enrollment.cohort_id &&
        isEligible(
          enrollment.payment_status,
          enrollment.enrollment_status
        )
      ) {
        cohortIds.add(String(enrollment.cohort_id));
      }
    }

    if (!cohortIds.size) {
      return NextResponse.json(
        {
          success: true,
          liveClasses: [],
          liveCount: 0,
          upcomingCount: 0,
          message: "No active paid cohort assignment found.",
        },
        {
          headers: {
            "Cache-Control": "private, no-store, max-age=0",
          },
        }
      );
    }

    const { data: classData, error: classError } = await admin
      .from("live_classes")
      .select(`
        id,
        title,
        description,
        course_id,
        cohort_id,
        join_url,
        scheduled_at,
        start_time,
        duration_minutes,
        timezone,
        status,
        live_started_at,
        live_ended_at
      `)
      .in("cohort_id", [...cohortIds])
      .order("scheduled_at", { ascending: true });

    if (classError) throw classError;

    const liveClasses = (classData || [])
      .map((item: any) => {
        const actualStatus = getClassStatus(item);

        return {
          id: item.id,
          title: item.title,
          description: item.description,
          course_id: item.course_id,
          cohort_id: item.cohort_id,
          join_url: item.join_url,
          scheduled_at: item.scheduled_at,
          start_time: item.start_time || item.scheduled_at,
          duration_minutes: item.duration_minutes || 120,
          timezone: item.timezone || "Africa/Lagos",
          status: actualStatus,
          live_started_at:
            actualStatus === "live" ? item.live_started_at : null,
          live_ended_at: item.live_ended_at,
        };
      })
      .filter((item: any) =>
        ["scheduled", "live"].includes(item.status)
      )
      .sort((a: any, b: any) => {
        if (a.status === "live" && b.status !== "live") return -1;
        if (b.status === "live" && a.status !== "live") return 1;

        return String(a.scheduled_at || "").localeCompare(
          String(b.scheduled_at || "")
        );
      });

    return NextResponse.json(
      {
        success: true,
        liveClasses,
        liveCount: liveClasses.filter(
          (item: any) => item.status === "live"
        ).length,
        upcomingCount: liveClasses.filter(
          (item: any) => item.status === "scheduled"
        ).length,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  } catch (error) {
    console.error("MedCraft student live classes error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load live classes.",
      },
      { status: 500 }
    );
  }
}
