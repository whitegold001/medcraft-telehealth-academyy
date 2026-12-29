
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

import {
  createZoomMeeting,
  deleteZoomMeeting,
} from "@/lib/zoom";

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function normalizeStatus(item: any): string {
  const status = String(item?.status || "").toLowerCase().trim();

  if (["cancelled", "canceled"].includes(status)) {
    return "cancelled";
  }

  if (
    ["completed", "ended", "finished"].includes(status) ||
    item?.live_ended_at
  ) {
    return "completed";
  }

  const startedAt = item?.live_started_at
    ? new Date(item.live_started_at).getTime()
    : NaN;

  if (
    status === "live" &&
    Number.isFinite(startedAt) &&
    startedAt <= Date.now() &&
    !item?.live_ended_at
  ) {
    return "live";
  }

  return "scheduled";
}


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

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("id, role")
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
// GET: LOAD LIVE CLASSES AND COHORTS
// Zoom webhook status is authoritative.
// =====================================================

export async function GET() {
  try {
    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return authorization.response;
    }

    const { admin } = authorization;

    const [
      { data: liveClasses, error: classesError },
      { data: cohorts, error: cohortsError },
    ] = await Promise.all([
      admin
        .from("live_classes")
        .select("*")
        .order("scheduled_at", { ascending: true })
        .limit(300),

      admin
        .from("cohorts")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (classesError) {
      throw new Error(`Unable to load live classes: ${classesError.message}`);
    }

    if (cohortsError) {
      throw new Error(`Unable to load cohorts: ${cohortsError.message}`);
    }

    const normalizedClasses = (liveClasses || []).map((item: any) => ({
      ...item,
     status: normalizeStatus(item),
      start_time: item.start_time || item.scheduled_at,
      duration_minutes: item.duration_minutes || 120,
      timezone: item.timezone || "Africa/Lagos",
    }));

    return NextResponse.json(
      {
        success: true,
        liveClasses: normalizedClasses,
        cohorts: cohorts || [],
        liveCount: normalizedClasses.filter(
          (item: any) => item.status === "live"
        ).length,
        upcomingCount: normalizedClasses.filter(
          (item: any) => item.status === "scheduled"
        ).length,
        completedCount: normalizedClasses.filter(
          (item: any) => item.status === "completed"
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
    console.error("Live classes GET error:", error);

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
// POST: CREATE ZOOM MEETING
// =====================================================

export async function POST(request: Request) {
  let createdMeetingId: string | null = null;

  try {
    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return authorization.response;
    }

    const { admin, user } = authorization;

    const body = await request.json();

    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const cohortId = String(body.cohortId || "").trim();
    const courseId = body.courseId ? String(body.courseId).trim() : null;
    const startTime = String(body.startTime || "").trim();
    const duration = Number(body.duration);

    if (!title || title.length > 150) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid class title of up to 150 characters.",
        },
        { status: 400 }
      );
    }

    if (description.length > 3000) {
      return NextResponse.json(
        {
          success: false,
          error: "Description cannot exceed 3000 characters.",
        },
        { status: 400 }
      );
    }

    if (!cohortId) {
      return NextResponse.json(
        { success: false, error: "Please select a student cohort." },
        { status: 400 }
      );
    }

    const { data: cohort, error: cohortError } = await admin
      .from("cohorts")
      .select("id")
      .eq("id", cohortId)
      .maybeSingle();

    if (cohortError || !cohort) {
      return NextResponse.json(
        {
          success: false,
          error: "The selected cohort could not be found. Refresh and try again.",
        },
        { status: 400 }
      );
    }

    const scheduledDate = new Date(startTime);

    if (!startTime || Number.isNaN(scheduledDate.getTime())) {
      return NextResponse.json(
        { success: false, error: "Enter a valid class date and time." },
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

    if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
      return NextResponse.json(
        {
          success: false,
          error: "Duration must be between 15 minutes and 24 hours.",
        },
        { status: 400 }
      );
    }

    const meetingDate = scheduledDate.toISOString();

    const zoomMeeting = await createZoomMeeting({
      topic: title,
      agenda: description,
      startTime: meetingDate,
      duration,
      timezone: "Africa/Lagos",
    });

    createdMeetingId = zoomMeeting.id;

    const { data: savedMeeting, error: saveError } = await admin
      .from("live_classes")
      .insert({
        title,
        description: description || null,
        cohort_id: cohortId,
        course_id: courseId,
        zoom_meeting_id: zoomMeeting.id,
        join_url: zoomMeeting.join_url,
        start_url: zoomMeeting.start_url,
        passcode: zoomMeeting.password || null,
        scheduled_at: meetingDate,
        start_time: meetingDate,
        duration_minutes: duration,
        timezone: "Africa/Lagos",
        status: "scheduled",
        live_started_at: null,
        live_ended_at: null,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (saveError) {
      throw new Error(`Could not save the meeting: ${saveError.message}`);
    }

    createdMeetingId = null;

    return NextResponse.json(
      {
        success: true,
        message: "Zoom live class created and saved successfully.",
        liveClass: {
          ...savedMeeting,
          status: "scheduled",
          start_time: savedMeeting.start_time || savedMeeting.scheduled_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unable to create Zoom live class.";

    console.error("Zoom live class creation error:", errorMessage);

    let rollbackWarning: string | null = null;

    if (createdMeetingId) {
      try {
        await deleteZoomMeeting(createdMeetingId);
      } catch (rollbackError) {
        rollbackWarning =
          rollbackError instanceof Error
            ? rollbackError.message
            : "Zoom cleanup failed.";

        console.error("Zoom rollback error:", rollbackError);
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        rollbackWarning,
      },
      { status: 500 }
    );
  }
}
