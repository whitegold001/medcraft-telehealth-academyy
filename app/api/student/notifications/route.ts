import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT STUDENT NOTIFICATION CENTRE API
// GET    - list this student's notifications
// PATCH  - mark one notification or all as read
// DELETE - dismiss one notification
//
// Authentication is performed with the student's Supabase
// access token. The service-role key stays on the server.
// =====================================================

type AuthResult = {
  admin: any | null;
  userId: string | null;
  response: NextResponse | null;
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin<any>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function isEligible(paymentStatus: unknown, enrollmentStatus: unknown) {
  return (
    normalize(paymentStatus) === "paid" &&
    normalize(enrollmentStatus) === "active"
  );
}

function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return null;
  }
  return path;
}

async function authenticateStudent(request: Request): Promise<AuthResult> {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1];

  if (!accessToken) {
    return {
      admin: null,
      userId: null,
      response: NextResponse.json(
        { success: false, error: "Student login is required." },
        { status: 401 }
      ),
    };
  }

  const admin = getAdminClient();
  const {
    data: { user },
    error: authError,
  } = await admin.auth.getUser(accessToken);

  if (authError || !user) {
    return {
      admin: null,
      userId: null,
      response: NextResponse.json(
        { success: false, error: "Your student session has expired. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    normalize(profile.role) !== "student"
  ) {
    return {
      admin: null,
      userId: null,
      response: NextResponse.json(
        { success: false, error: "Student portal access is required." },
        { status: 403 }
      ),
    };
  }

  return { admin, userId: user.id, response: null };
}

async function getEligibleCohortIds(admin: any, studentId: string) {
  const cohortIds = new Set<string>();

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("cohort_id, payment_status, enrollment_status")
    .eq("id", studentId)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Unable to verify student cohort: ${profileError.message}`);
  }

  if (
    profile?.cohort_id &&
    isEligible(profile.payment_status, profile.enrollment_status)
  ) {
    cohortIds.add(String(profile.cohort_id));
  }

  const { data: enrollments, error: enrollmentError } = await admin
    .from("course_enrollments")
    .select("cohort_id, payment_status, enrollment_status")
    .eq("student_id", studentId);

  if (enrollmentError) {
    throw new Error(`Unable to verify course enrolments: ${enrollmentError.message}`);
  }

  for (const enrollment of enrollments || []) {
    if (
      enrollment.cohort_id &&
      isEligible(enrollment.payment_status, enrollment.enrollment_status)
    ) {
      cohortIds.add(String(enrollment.cohort_id));
    }
  }

  return cohortIds;
}

// =====================================================
// GET: RETURN UP TO 100 MOST RECENT NOTIFICATIONS
// =====================================================

export async function GET(request: Request) {
  await connection();

  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const studentId = auth.userId!;

    const [{ data: notifications, error }, eligibleCohorts] = await Promise.all([
      admin
        .from("student_notifications")
        .select(`
          id,
          title,
          message,
          notification_type,
          live_class_id,
          link,
          is_read,
          created_at
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(100),
      getEligibleCohortIds(admin, studentId),
    ]);

    if (error) {
      throw new Error(`Unable to load notifications: ${error.message}`);
    }

    const classIds = [
      ...new Set(
        (notifications || [])
          .map((item: any) => item.live_class_id)
          .filter(Boolean)
          .map((id: unknown) => String(id))
      ),
    ];

    const classMap = new Map<string, any>();

    if (classIds.length > 0) {
      const { data: classes, error: classError } = await admin
        .from("live_classes")
        .select("id, title, cohort_id, join_url, status, scheduled_at, live_started_at")
        .in("id", classIds);

      if (classError) {
        throw new Error(`Unable to load notification class details: ${classError.message}`);
      }

      for (const liveClass of classes || []) {
        const cohortAllowed =
          liveClass.cohort_id &&
          eligibleCohorts.has(String(liveClass.cohort_id));

        const status = normalize(liveClass.status);
        const sharedJoinUrl =
          cohortAllowed && status === "live" &&
          typeof liveClass.join_url === "string" &&
          liveClass.join_url.startsWith("https://")
            ? liveClass.join_url
            : null;

        classMap.set(String(liveClass.id), {
          class_title: liveClass.title,
          class_status: status,
          scheduled_at: liveClass.scheduled_at,
          live_started_at: liveClass.live_started_at,
          join_url: sharedJoinUrl,
        });
      }
    }

    const enriched = (notifications || []).map((item: any) => {
      const classInfo = item.live_class_id
        ? classMap.get(String(item.live_class_id))
        : null;

      return {
        ...item,
        link: safeInternalPath(item.link),
        class_title: classInfo?.class_title || null,
        class_status: classInfo?.class_status || null,
        scheduled_at: classInfo?.scheduled_at || null,
        live_started_at: classInfo?.live_started_at || null,
        // Shared cohort link is only included for an active,
        // paid student while the associated class is LIVE.
        join_url:
          normalize(item.notification_type) === "live_class_started"
            ? classInfo?.join_url || null
            : null,
      };
    });

    const unreadCount = enriched.filter((item: any) => !item.is_read).length;

    return NextResponse.json(
      {
        success: true,
        notifications: enriched,
        total: enriched.length,
        unreadCount,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("MedCraft notification GET error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to load notifications.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// PATCH: MARK ONE OR ALL NOTIFICATIONS AS READ
// =====================================================

export async function PATCH(request: Request) {
  await connection();

  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const studentId = auth.userId!;
    const body = await request.json().catch(() => ({}));

    if (body.markAll === true) {
      const { data, error } = await admin
        .from("student_notifications")
        .update({ is_read: true })
        .eq("student_id", studentId)
        .eq("is_read", false)
        .select("id");

      if (error) throw new Error(error.message);

      return NextResponse.json({
        success: true,
        updatedCount: data?.length || 0,
        message: "All notifications marked as read.",
      });
    }

    const notificationId = String(body.notificationId || "").trim();
    if (!notificationId) {
      return NextResponse.json(
        { success: false, error: "Notification ID is required." },
        { status: 400 }
      );
    }

    const { data, error } = await admin
      .from("student_notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("student_id", studentId)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json(
        { success: false, error: "Notification not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Notification marked as read.",
    });
  } catch (error) {
    console.error("MedCraft notification PATCH error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to update notification.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// DELETE: DISMISS ONE NOTIFICATION
// =====================================================

export async function DELETE(request: Request) {
  await connection();

  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const studentId = auth.userId!;
    const body = await request.json().catch(() => ({}));
    const notificationId = String(body.notificationId || "").trim();

    if (!notificationId) {
      return NextResponse.json(
        { success: false, error: "Notification ID is required." },
        { status: 400 }
      );
    }

    const { data, error } = await admin
      .from("student_notifications")
      .delete()
      .eq("id", notificationId)
      .eq("student_id", studentId)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json(
        { success: false, error: "Notification not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Notification dismissed.",
    });
  } catch (error) {
    console.error("MedCraft notification DELETE error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to dismiss notification.",
      },
      { status: 500 }
    );
  }
}
