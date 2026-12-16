
import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT STUDENT LIVE CLASSES
// Only an actual Zoom-started meeting can appear as LIVE.
// Only paid, active cohort students can access class links.
// Never expose the administrator start_url.
// =====================================================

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

function isEligible(
  paymentStatus: unknown,
  enrollmentStatus: unknown
) {
  return (
    normalize(paymentStatus) === "paid" &&
    normalize(enrollmentStatus) === "active"
  );
}

// A class is live only when:
// 1. The database status is exactly "live".
// 2. Zoom has supplied a live_started_at timestamp.
// 3. The meeting has not been ended.

function getClassStatus(item: any): string {
  const status = normalize(item.status);

  if (
    status === "completed" ||
    status === "ended" ||
    status === "finished" ||
    item.live_ended_at
  ) {
    return "completed";
  }

  if (
    status === "cancelled" ||
    status === "canceled"
  ) {
    return "cancelled";
  }

  if (
    status === "live" &&
    item.live_started_at &&
    !item.live_ended_at
  ) {
    return "live";
  }

  return "scheduled";
}

// =====================================================
// GET STUDENT LIVE CLASSES
// =====================================================

export async function GET(request: Request) {
  await connection();

  try {
    // 1. Authenticate student.

    const authorization = request.headers.get("authorization");
    const tokenMatch = authorization?.match(/^Bearer\s+(.+)$/i);
    const token = tokenMatch?.[1];

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Student login is required.",
        },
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
        {
          success: false,
          error: "Your session has expired.",
        },
        { status: 401 }
      );
    }

    // 2. Load student profile.

    const {
      data: profile,
      error: profileError,
    } = await admin
      .from("profiles")
      .select(`
        id,
        role,
        cohort_id,
        payment_status,
        enrollment_status
      `)
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(profileError.message);
    }

    if (!profile || normalize(profile.role) !== "student") {
      return NextResponse.json(
        {
          success: false,
          error: "Student portal access is required.",
        },
        { status: 403 }
      );
    }

    // 3. Retrieve course enrolments.

    const {
      data: enrollments,
      error: enrollmentError,
    } = await admin
      .from("course_enrollments")
      .select(`
        cohort_id,
        payment_status,
        enrollment_status
      `)
      .eq("student_id", user.id);

    if (enrollmentError) {
      throw new Error(enrollmentError.message);
    }

    // 4. Determine eligible cohorts.

    const cohortIds = new Set<string>();

    if (
      profile.cohort_id &&
      isEligible(
        profile.payment_status,
        profile.enrollment_status
      )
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

    if (cohortIds.size === 0) {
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

    // 5. Retrieve classes for eligible cohorts.
    // Never select or expose the Zoom administrator start_url.

    const {
      data: classData,
      error: classError,
    } = await admin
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

    if (classError) {
      throw new Error(classError.message);
    }

    // 6. Determine each class status independently.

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
            actualStatus === "live"
              ? item.live_started_at
              : null,
          live_ended_at: item.live_ended_at,
        };
      })
      // Completed and cancelled classes are not shown here.
      .filter((item: any) =>
        ["scheduled", "live"].includes(item.status)
      )
      .sort((a: any, b: any) => {
        if (a.status === "live" && b.status !== "live") {
          return -1;
        }

        if (b.status === "live" && a.status !== "live") {
          return 1;
        }

        return String(a.scheduled_at || "").localeCompare(
          String(b.scheduled_at || "")
        );
      });

    // 7. Return fresh, uncached data.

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
