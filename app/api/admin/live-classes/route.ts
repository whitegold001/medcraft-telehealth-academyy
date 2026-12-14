
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

import {
  createZoomMeeting,
  deleteZoomMeeting,
} from "@/lib/zoom";

// =====================================================
// MEDCRAFT ADMIN LIVE CLASSES API
// Zoom meeting creation and Supabase storage
// =====================================================

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase server configuration is missing. Check your .env.local file."
    );
  }

  return createSupabaseAdmin<any>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

// =====================================================
// AUTHORIZATION
// Supports admin and super_admin.
// =====================================================

async function authorizeAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        {
          success: false,
          error: "Administrator login is required.",
        },
        { status: 401 }
      ),
    };
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("id, role, email, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        {
          success: false,
          error: "Administrator profile could not be verified.",
        },
        { status: 403 }
      ),
    };
  }

  const role = String(profile.role || "")
    .toLowerCase()
    .trim();

  if (!["admin", "super_admin"].includes(role)) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        {
          success: false,
          error: "Administrator permissions are required.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true as const,
    admin: createAdminClient(),
    user,
  };
}

// =====================================================
// GET: LOAD ALL LIVE CLASSES FOR ADMIN
// =====================================================

export async function GET(request: Request) {
  try {
    // Reading request headers ensures this handler uses
    // the actual incoming request, not build-time data.
    void request.headers.get("cookie");

    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return authorization.response;
    }

    const { admin } = authorization;

    const {
      data: liveClasses,
      error,
    } = await admin
      .from("live_classes")
      .select("*")
      .order("scheduled_at", {
        ascending: true,
      })
      .limit(300);

    if (error) {
      throw new Error(
        `Unable to load MedCraft live classes: ${error.message}`
      );
    }

    return NextResponse.json(
      {
        success: true,
        liveClasses: (liveClasses || []).map(
          (item: any) => ({
            ...item,

            // Return a consistent date for the frontend.
            start_time:
              item.start_time ||
              item.scheduled_at,
          })
        ),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error(
      "MedCraft live classes retrieval error:",
      error
    );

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

// =====================================================
// POST: CREATE A NEW ZOOM LIVE CLASS
// =====================================================

export async function POST(request: Request) {
  let createdMeetingId: string | null = null;

  let admin: ReturnType<typeof createAdminClient> | null = null;

  try {
    // 1. AUTHENTICATE ADMINISTRATOR.

    void request.headers.get("cookie");

    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return authorization.response;
    }

    admin = authorization.admin;

    const { user } = authorization;

    // 2. READ REQUEST BODY.

    const body = await request.json();

    const title = String(
      body.title || ""
    ).trim();

    const description = String(
      body.description || ""
    ).trim();

    const cohortId = body.cohortId
      ? String(body.cohortId).trim()
      : null;

    const courseId = body.courseId
      ? String(body.courseId).trim()
      : null;

    const startTime = String(
      body.startTime || ""
    ).trim();

    const duration = Number(body.duration);

    // 3. VALIDATE TITLE.

    if (!title || title.length > 150) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid class title of up to 150 characters.",
        },
        { status: 400 }
      );
    }

    // 4. VALIDATE DESCRIPTION.

    if (description.length > 3000) {
      return NextResponse.json(
        {
          success: false,
          error: "Class description cannot exceed 3000 characters.",
        },
        { status: 400 }
      );
    }

    // 5. COHORT IS REQUIRED.

    if (!cohortId) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select a student cohort.",
        },
        { status: 400 }
      );
    }

    // 6. VALIDATE DATE.

    const scheduledDate = new Date(startTime);

    if (
      !startTime ||
      Number.isNaN(scheduledDate.getTime())
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid class date and time.",
        },
        { status: 400 }
      );
    }

    if (scheduledDate.getTime() <= Date.now()) {
      return NextResponse.json(
        {
          success: false,
          error: "The class date and time must be in the future.",
        },
        { status: 400 }
      );
    }

    // 7. VALIDATE DURATION.

    if (
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 1440
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Duration must be between 1 and 1440 minutes.",
        },
        { status: 400 }
      );
    }

    // 8. NORMALIZE THE MEETING DATE.
    // Store the same timestamp in both database fields.

    const meetingDate =
      scheduledDate.toISOString();

    // 9. CREATE ZOOM MEETING.

    console.log(
      "MedCraft: Creating Zoom meeting..."
    );

    const zoomMeeting = await createZoomMeeting({
      topic: title,
      agenda: description,
      startTime: meetingDate,
      duration,
      timezone: "Africa/Lagos",
    });

    createdMeetingId = zoomMeeting.id;

    console.log(
      "MedCraft: Zoom meeting created:",
      createdMeetingId
    );

    // 10. SAVE THE MEETING IN SUPABASE.
    //
    // IMPORTANT:
    // scheduled_at is required by your existing table.
    // start_time is also populated for the new integration.
    // course_id may be null when no course is selected.

    const {
      data: savedMeeting,
      error: saveError,
    } = await admin
      .from("live_classes")
      .insert({
        title: title,

        description: description || null,

        cohort_id: cohortId,

        course_id: courseId,

        zoom_meeting_id: zoomMeeting.id,

        join_url: zoomMeeting.join_url,

        start_url: zoomMeeting.start_url,

        passcode: zoomMeeting.password || null,

        // Existing database date column.
        scheduled_at: meetingDate,

        // New integration date column.
        start_time: meetingDate,

        duration_minutes: duration,

        timezone: "Africa/Lagos",

        status: "scheduled",

        created_by: user.id,
      })
      .select("*")
      .single();

    if (saveError) {
      throw new Error(
        `Could not save the meeting in MedCraft: ${saveError.message}`
      );
    }

    // 11. SUCCESS.

    console.log(
      "MedCraft: Live class saved successfully:",
      savedMeeting.id
    );

    return NextResponse.json(
      {
        success: true,

        message:
          "Zoom live class created and saved successfully.",

        liveClass: {
          ...savedMeeting,

          start_time:
            savedMeeting.start_time ||
            savedMeeting.scheduled_at,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unable to create Zoom live class.";

    console.error(
      "MedCraft Zoom live class creation error:",
      errorMessage
    );

    // 12. CLEAN UP ORPHANED ZOOM MEETING.
    // If Supabase rejects the insert, try to delete
    // the Zoom meeting that was just created.

    let rollbackWarning: string | null = null;

    if (createdMeetingId) {
      try {
        await deleteZoomMeeting(createdMeetingId);

        console.log(
          "MedCraft: Unlinked Zoom meeting removed:",
          createdMeetingId
        );

      } catch (rollbackError) {
        rollbackWarning =
          rollbackError instanceof Error
            ? rollbackError.message
            : "Zoom cleanup failed.";

        console.error(
          "MedCraft Zoom cleanup error:",
          rollbackError
        );
      }
    }

    return NextResponse.json(
      {
        success: false,

        error: errorMessage,

        rollbackWarning,

        message:
          "The meeting could not be saved. Check the error details before retrying.",
      },
      { status: 500 }
    );
  }
}
