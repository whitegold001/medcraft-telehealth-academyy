import { NextResponse } from "next/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT ADMIN LIVE CLASS ITEM API
// PATCH  - edit a scheduled class and its Zoom meeting
// DELETE - delete the scheduled Zoom meeting and mark
//          the MedCraft row as cancelled (soft delete)
// =====================================================

type RouteContext = {
  params: Promise<{
    classId: string;
  }>;
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase server configuration is missing. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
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

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

async function authenticateAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1];

  if (!accessToken) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { success: false, error: "Administrator login is required." },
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
      user: null,
      response: NextResponse.json(
        { success: false, error: "Your administrator session has expired." },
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
    !["admin", "super_admin"].includes(normalize(profile.role))
  ) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { success: false, error: "Administrator permission is required." },
        { status: 403 }
      ),
    };
  }

  return {
    admin,
    user,
    response: null,
  };
}

async function getZoomAccessToken(): Promise<string> {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;

  if (!accountId || !clientId || !clientSecret) {
    throw new Error(
      "Zoom Server-to-Server OAuth credentials are incomplete."
    );
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const tokenUrl = new URL("https://zoom.us/oauth/token");
  tokenUrl.searchParams.set("grant_type", "account_credentials");
  tokenUrl.searchParams.set("account_id", accountId);

  const response = await fetch(tokenUrl.toString(), {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    cache: "no-store",
  });

  const text = await response.text();
  let result: any = {};
  try {
    result = text ? JSON.parse(text) : {};
  } catch {
    result = { message: text };
  }

  if (!response.ok || !result.access_token) {
    throw new Error(
      result.reason ||
        result.message ||
        "Zoom authentication failed. Check the Server-to-Server OAuth app."
    );
  }

  return String(result.access_token);
}

async function readZoomError(response: Response): Promise<string> {
  const text = await response.text();
  if (!text) return `Zoom API returned HTTP ${response.status}.`;

  try {
    const body = JSON.parse(text);
    return (
      body.message ||
      body.reason ||
      body.error ||
      `Zoom API returned HTTP ${response.status}.`
    );
  } catch {
    return text.slice(0, 500);
  }
}

async function getScheduledClass(
  admin: any,
  classId: string
) {
  const { data: liveClass, error } = await admin
    .from("live_classes")
    .select(`
      id,
      title,
      description,
      cohort_id,
      course_id,
      zoom_meeting_id,
      scheduled_at,
      start_time,
      duration_minutes,
      timezone,
      status
    `)
    .eq("id", classId)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to retrieve the class: ${error.message}`);
  }

  if (!liveClass) {
    return {
      liveClass: null,
      response: NextResponse.json(
        { success: false, error: "The live class was not found." },
        { status: 404 }
      ),
    };
  }

  if (normalize(liveClass.status) !== "scheduled") {
    return {
      liveClass: null,
      response: NextResponse.json(
        {
          success: false,
          error: "Only scheduled classes can be edited or deleted. Live, completed or cancelled classes cannot be changed here.",
        },
        { status: 409 }
      ),
    };
  }

  return { liveClass, response: null };
}

// =====================================================
// PATCH: EDIT A SCHEDULED CLASS
// =====================================================

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const { classId } = await context.params;

    if (!classId) {
      return NextResponse.json(
        { success: false, error: "Class ID is required." },
        { status: 400 }
      );
    }

    const found = await getScheduledClass(admin, classId);
    if (found.response) return found.response;
    const liveClass = found.liveClass!;

    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const cohortId = String(body.cohortId ?? "").trim();
    const courseId = body.courseId ? String(body.courseId).trim() : null;
    const startTime = String(body.startTime ?? "").trim();
    const duration = Number(body.duration);

    if (!title || title.length > 150) {
      return NextResponse.json(
        { success: false, error: "Class title is required and must be 150 characters or fewer." },
        { status: 400 }
      );
    }

    if (!cohortId) {
      return NextResponse.json(
        { success: false, error: "Please select a cohort." },
        { status: 400 }
      );
    }

    const parsedStart = new Date(startTime);
    if (
      !startTime ||
      Number.isNaN(parsedStart.getTime()) ||
      parsedStart.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid future class date and time." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
      return NextResponse.json(
        { success: false, error: "Class duration must be between 15 minutes and 24 hours." },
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
        { success: false, error: "The selected cohort could not be found." },
        { status: 400 }
      );
    }

    const zoomMeetingId = String(liveClass.zoom_meeting_id ?? "").trim();
    if (!/^\d{9,13}$/.test(zoomMeetingId)) {
      return NextResponse.json(
        {
          success: false,
          error: "This class has no valid Zoom meeting ID. The class cannot be edited in Zoom.",
        },
        { status: 409 }
      );
    }

    // Update Zoom first. The meeting's shared student join link remains
    // the same class link; only the meeting details are changed.
    const zoomToken = await getZoomAccessToken();
    const zoomResponse = await fetch(
      `https://api.zoom.us/v2/meetings/${encodeURIComponent(zoomMeetingId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${zoomToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          topic: title,
          agenda: description,
          start_time: parsedStart.toISOString(),
          duration,
          timezone: "Africa/Lagos",
        }),
        cache: "no-store",
      }
    );

    if (!zoomResponse.ok) {
      const detail = await readZoomError(zoomResponse);
      throw new Error(
        `Zoom could not update this meeting. ${detail} Check the meeting:update:meeting:admin permission in your Server-to-Server OAuth app.`
      );
    }

    const now = new Date().toISOString();
    const { data: updatedClass, error: updateError } = await admin
      .from("live_classes")
      .update({
        title,
        description: description || null,
        cohort_id: cohortId,
        course_id: courseId,
        scheduled_at: parsedStart.toISOString(),
        start_time: parsedStart.toISOString(),
        duration_minutes: duration,
        timezone: "Africa/Lagos",
        updated_at: now,
      })
      .eq("id", classId)
      .eq("status", "scheduled")
      .select(`
        id,
        title,
        description,
        cohort_id,
        course_id,
        zoom_meeting_id,
        scheduled_at,
        start_time,
        duration_minutes,
        timezone,
        status
      `)
      .maybeSingle();

    if (updateError || !updatedClass) {
      console.error(
        "Zoom meeting updated but MedCraft database update failed:",
        updateError
      );
      throw new Error(
        "Zoom was updated, but MedCraft could not save the updated class details. Refresh the page and contact support before making further changes."
      );
    }

    return NextResponse.json({
      success: true,
      message: "Scheduled class and Zoom meeting updated successfully.",
      liveClass: updatedClass,
    });
  } catch (error) {
    console.error("MedCraft live class PATCH error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to update the scheduled class.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// DELETE: DELETE THE ZOOM MEETING AND SOFT-DELETE
// THE MEDCRAFT CLASS BY MARKING IT CANCELLED.
// This preserves the class record for audit/history.
// =====================================================

export async function DELETE(
  request: Request,
  context: RouteContext
) {
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const { classId } = await context.params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(classId)) {
      return NextResponse.json(
        { success: false, error: "A valid class ID is required." },
        { status: 400 }
      );
    }

    const { data: liveClass, error: readError } = await admin
      .from("live_classes")
      .select("id, title, status, zoom_meeting_id")
      .eq("id", classId)
      .maybeSingle();

    if (readError) throw new Error(`Unable to retrieve the class: ${readError.message}`);
    if (!liveClass) {
      return NextResponse.json(
        { success: false, error: "The live class was not found." },
        { status: 404 }
      );
    }

    const status = normalize(liveClass.status);

    // Completed classes are archived, not hard-deleted. This removes them from
    // the active admin list while preserving class history and published
    // recordings/PDFs/slides for eligible students.
    if (status === "completed") {
      const { data: archivedClass, error: archiveError } = await admin
        .from("live_classes")
        .update({
          status: "archived",
          updated_at: new Date().toISOString(),
        })
        .eq("id", classId)
        .eq("status", liveClass.status)
        .select("id, title, status")
        .maybeSingle();

      if (archiveError) throw new Error(`Unable to archive the completed class: ${archiveError.message}`);
      if (!archivedClass) {
        return NextResponse.json(
          { success: false, error: "The class status changed while you were removing it. Refresh and try again." },
          { status: 409 }
        );
      }

      return NextResponse.json({
        success: true,
        liveClass: archivedClass,
        message: `"${archivedClass.title}" was archived and removed from the active Live Classes list. Its published class resources remain available to eligible students.`,
      });
    }

    // Preserve the existing scheduled-class behaviour: delete its future Zoom
    // meeting and mark the MedCraft record cancelled (soft delete).
    if (status === "scheduled") {
      const zoomMeetingId = String(liveClass.zoom_meeting_id ?? "").trim();

      if (zoomMeetingId) {
        if (!/^\d{9,13}$/.test(zoomMeetingId)) {
          return NextResponse.json(
            { success: false, error: "The class has an invalid Zoom meeting ID." },
            { status: 409 }
          );
        }

        const zoomToken = await getZoomAccessToken();
        const zoomResponse = await fetch(
          `https://api.zoom.us/v2/meetings/${encodeURIComponent(zoomMeetingId)}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${zoomToken}` },
            cache: "no-store",
          }
        );

        // Zoom 404 means the meeting is already absent; continue with the
        // MedCraft soft deletion.
        if (!zoomResponse.ok && zoomResponse.status !== 404) {
          const detail = await readZoomError(zoomResponse);
          throw new Error(
            `Zoom could not delete this meeting. ${detail} Check the meeting:delete:meeting:admin permission in your Server-to-Server OAuth app.`
          );
        }
      }

      const { data: cancelledClass, error: updateError } = await admin
        .from("live_classes")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", classId)
        .eq("status", liveClass.status)
        .select("id, title, status")
        .maybeSingle();

      if (updateError || !cancelledClass) {
        throw new Error(
          updateError?.message ||
            "The Zoom meeting was deleted, but MedCraft could not update the class record. Refresh and try again."
        );
      }

      return NextResponse.json({
        success: true,
        message: `Scheduled class "${cancelledClass.title}" was cancelled and removed from active listings.`,
        liveClass: cancelledClass,
      });
    }

    if (status === "live") {
      return NextResponse.json(
        { success: false, error: "A live class cannot be removed while the Zoom session is active. End the session first." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, error: `This class is already ${status || "inactive"} and cannot be removed again.` },
      { status: 409 }
    );
  } catch (error) {
    console.error("MedCraft live class DELETE error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to remove the class.",
      },
      { status: 500 }
    );
  }
}
