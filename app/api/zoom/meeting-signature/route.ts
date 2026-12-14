
import { NextResponse } from "next/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

import {
  generateMeetingSdkSignature,
  getZoomHostZakToken,
  type ZoomMeetingRole,
} from "@/lib/zoom-sdk";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// ZOOM MEETING SDK AUTHORIZATION API
//
// Students: role 0 (participant)
// Admins: role 1 (host)
//
// Authentication: Supabase JWT
// Meeting authorization: Zoom Meeting SDK JWT
// Host authorization: Zoom ZAK
// =====================================================

// =====================================================
// CREATE SUPABASE ADMIN CLIENT
// =====================================================

function getAdminClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Supabase server configuration is incomplete. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createSupabaseAdmin<any>(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  );
}

// =====================================================
// VERIFY SUPABASE ACCESS TOKEN
// =====================================================

async function authenticateUser(
  accessToken: string
) {
  const admin = getAdminClient();

  const {
    data: { user },
    error,
  } = await admin.auth.getUser(accessToken);

  if (error || !user) {
    throw new Error(
      "Your MedCraft login session is invalid or expired. Please sign in again."
    );
  }

  return {
    admin,
    user,
  };
}

// =====================================================
// POST: GENERATE MEETING SDK AUTHORIZATION
// =====================================================

export async function POST(request: Request) {
  try {
    // -------------------------------------------------
    // 1. VALIDATE SUPABASE AUTHORIZATION HEADER
    // -------------------------------------------------

    const authorization =
      request.headers.get("authorization");

    const tokenMatch = authorization?.match(
      /^Bearer\s+(.+)$/i
    );

    const accessToken = tokenMatch?.[1];

    if (!accessToken) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You must be logged in to access the MedCraft live classroom.",
        },
        { status: 401 }
      );
    }

    // -------------------------------------------------
    // 2. AUTHENTICATE THE USER
    // -------------------------------------------------

    const { admin, user } =
      await authenticateUser(accessToken);

    // -------------------------------------------------
    // 3. VALIDATE REQUEST BODY
    // -------------------------------------------------

    let body: {
      classId?: string;
      mode?: string;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid classroom request.",
        },
        { status: 400 }
      );
    }

    const classId = String(
      body.classId || ""
    ).trim();

    const mode = String(
      body.mode || "join"
    ).trim().toLowerCase();

    if (!classId) {
      return NextResponse.json(
        {
          success: false,
          error: "A live class ID is required.",
        },
        { status: 400 }
      );
    }

    if (!["join", "host"].includes(mode)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid classroom access mode.",
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // 4. LOAD AUTHENTICATED USER PROFILE
    // -------------------------------------------------

    const {
      data: profile,
      error: profileError,
    } = await admin
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        role,
        cohort_id,
        payment_status,
        enrollment_status
      `)
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(
        `Unable to retrieve your MedCraft profile: ${profileError.message}`
      );
    }

    if (!profile) {
      return NextResponse.json(
        {
          success: false,
          error: "Your MedCraft profile could not be found.",
        },
        { status: 404 }
      );
    }

    const userRole = String(
      profile.role || ""
    ).toLowerCase().trim();

    const isAdmin = [
      "admin",
      "super_admin",
    ].includes(userRole);

    const isStudent = userRole === "student";

    if (!isAdmin && !isStudent) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You are not authorized to access the MedCraft classroom.",
        },
        { status: 403 }
      );
    }

    // -------------------------------------------------
    // 5. ONLY ADMINISTRATORS CAN HOST
    // -------------------------------------------------

    if (mode === "host" && !isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Only MedCraft administrators can start or host live classes.",
        },
        { status: 403 }
      );
    }

    // -------------------------------------------------
    // 6. LOAD REQUESTED LIVE CLASS
    // -------------------------------------------------

    const {
      data: liveClass,
      error: classError,
    } = await admin
      .from("live_classes")
      .select(`
        id,
        title,
        description,
        cohort_id,
        course_id,
        zoom_meeting_id,
        join_url,
        passcode,
        status,
        start_time,
        scheduled_at,
        created_by
      `)
      .eq("id", classId)
      .maybeSingle();

    if (classError) {
      throw new Error(
        `Unable to retrieve the live class: ${classError.message}`
      );
    }

    if (!liveClass) {
      return NextResponse.json(
        {
          success: false,
          error: "The requested live class was not found.",
        },
        { status: 404 }
      );
    }

    // -------------------------------------------------
    // 7. CHECK CLASS STATUS
    // -------------------------------------------------

    const classStatus = String(
      liveClass.status || ""
    ).toLowerCase();

    if (
      ["cancelled", "completed"].includes(classStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "This live class has been cancelled or completed.",
        },
        { status: 403 }
      );
    }

    // -------------------------------------------------
    // 8. VERIFY STUDENT EMAIL AND COHORT
    // -------------------------------------------------

    if (isStudent) {
      const profileEmail = String(
        profile.email || ""
      ).trim().toLowerCase();

      const authenticatedEmail = String(
        user.email || ""
      ).trim().toLowerCase();

      if (
        !profileEmail ||
        !authenticatedEmail ||
        profileEmail !== authenticatedEmail
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Your student email does not match your authenticated account.",
          },
          { status: 403 }
        );
      }

      // A student may have a valid cohort assignment
      // either in profiles or in course_enrollments.

      const permittedCohorts = new Set<string>();

      const profilePaid =
        String(
          profile.payment_status || ""
        ).toLowerCase() === "paid";

      const profileActive =
        String(
          profile.enrollment_status || ""
        ).toLowerCase() === "active";

      if (
        profile.cohort_id &&
        profilePaid &&
        profileActive
      ) {
        permittedCohorts.add(
          String(profile.cohort_id)
        );
      }

      // Check authoritative course enrolments.

      const {
        data: enrollments,
        error: enrollmentError,
      } = await admin
        .from("course_enrollments")
        .select("cohort_id")
        .eq("student_id", user.id)
        .eq("payment_status", "paid")
        .eq("enrollment_status", "active");

      if (enrollmentError) {
        throw new Error(
          `Unable to verify your paid enrolment: ${enrollmentError.message}`
        );
      }

      for (const enrollment of enrollments || []) {
        if (enrollment.cohort_id) {
          permittedCohorts.add(
            String(enrollment.cohort_id)
          );
        }
      }

      if (permittedCohorts.size === 0) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Your active paid cohort enrolment could not be verified. Please contact MedCraft Telehealth Academy.",
          },
          { status: 403 }
        );
      }

      if (
        !liveClass.cohort_id ||
        !permittedCohorts.has(
          String(liveClass.cohort_id)
        )
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "This class is not assigned to your enrolled cohort.",
          },
          { status: 403 }
        );
      }
    }

    // -------------------------------------------------
    // 9. VALIDATE ZOOM MEETING NUMBER
    // -------------------------------------------------

    const meetingNumber = String(
      liveClass.zoom_meeting_id || ""
    ).trim();

    if (!/^\d{9,13}$/.test(meetingNumber)) {
      throw new Error(
        "The Zoom meeting number stored in MedCraft is invalid."
      );
    }

    // -------------------------------------------------
    // 10. VALIDATE MEETING SDK CREDENTIALS
    // -------------------------------------------------

    const meetingSdkClientId =
      process.env.ZOOM_MEETING_SDK_CLIENT_ID;

    const meetingSdkClientSecret =
      process.env.ZOOM_MEETING_SDK_CLIENT_SECRET;

    if (
      !meetingSdkClientId ||
      !meetingSdkClientSecret
    ) {
      throw new Error(
        "Zoom Meeting SDK Client ID or Client Secret is missing from .env.local."
      );
    }

    // -------------------------------------------------
    // 11. GENERATE CORRECT SDK ROLE
    //
    // 0 = student / participant
    // 1 = administrator / host
    // -------------------------------------------------

    const sdkRole: ZoomMeetingRole =
      mode === "host" ? 1 : 0;

    // -------------------------------------------------
    // 12. GENERATE MEETING SDK SIGNATURE
    // -------------------------------------------------

    const signature =
      generateMeetingSdkSignature(
        meetingNumber,
        sdkRole
      );

    if (!signature) {
      throw new Error(
        "Unable to generate Zoom Meeting SDK authorization."
      );
    }

    // -------------------------------------------------
    // 13. GET ZAK FOR ADMINISTRATOR HOST
    // -------------------------------------------------

    let zak: string | null = null;

    if (sdkRole === 1) {
      zak = await getZoomHostZakToken();

      if (!zak) {
        throw new Error(
          "Zoom could not generate the administrator host authorization token."
        );
      }
    }

    // -------------------------------------------------
    // 14. PREPARE DISPLAY NAME
    // -------------------------------------------------

    const userName =
      String(
        profile.full_name ||
        user.user_metadata?.full_name ||
        user.email ||
        "MedCraft User"
      ).trim();

    // -------------------------------------------------
    // 15. RETURN MEETING CREDENTIALS
    //
    // IMPORTANT:
    // Client Secret is NEVER returned.
    // sdkKey below is included for the current
    // MedCraft frontend compatibility check.
    // Do not pass sdkKey to ZoomMtg.join() after
    // the June 2026 migration.
    // -------------------------------------------------

    return NextResponse.json(
      {
        success: true,

        message:
          "MedCraft Zoom classroom authorization successful.",

        meeting: {
          id: liveClass.id,

          title: liveClass.title,

          sdkKey: meetingSdkClientId,

          meetingNumber,

          password: liveClass.passcode || "",

          userName,

          userEmail: user.email || "",

          signature,

          role: sdkRole,

          zak,

          classStatus,

          scheduledAt:
            liveClass.start_time ||
            liveClass.scheduled_at ||
            null,
        },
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
    const errorMessage =
      error instanceof Error
        ? error.message
        : "An unexpected Zoom authorization error occurred.";

    console.error(
      "MEDCRAFT ZOOM MEETING SDK ERROR:",
      errorMessage
    );

    return NextResponse.json(
      {
        success: false,

        error: errorMessage,

        message:
          "Unable to authorize the MedCraft live classroom.",
      },
      { status: 500 }
    );
  }
}
