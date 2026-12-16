
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT ADMIN - START LIVE CLASS
// Retrieves Zoom host link and updates Supabase status.
// =====================================================

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin<any>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

async function getZoomAccessToken(): Promise<string> {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;

  if (!accountId || !clientId || !clientSecret) {
    throw new Error("Zoom OAuth credentials are incomplete.");
  }

  const credentials = Buffer.from(
    `${clientId}:${clientSecret}`
  ).toString("base64");

  const url = new URL("https://zoom.us/oauth/token");

  url.searchParams.set("grant_type", "account_credentials");
  url.searchParams.set("account_id", accountId);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error(
      result.reason ||
      result.message ||
      "Zoom authentication failed."
    );
  }

  return result.access_token;
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate administrator.

    const authorization = request.headers.get("authorization");
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    const accessToken = match?.[1];

    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: "Administrator login is required." },
        { status: 401 }
      );
    }

    const admin = getAdminClient();

    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Administrator session has expired." },
        { status: 401 }
      );
    }

    // 2. Verify administrator role.

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, error: "Administrator profile not found." },
        { status: 403 }
      );
    }

    const role = String(profile.role || "").toLowerCase().trim();

    if (!["admin", "super_admin"].includes(role)) {
      return NextResponse.json(
        { success: false, error: "Administrator permission required." },
        { status: 403 }
      );
    }

    // 3. Get class ID.

    const body = await request.json();
    const classId = String(body.classId || "").trim();

    if (!classId) {
      return NextResponse.json(
        { success: false, error: "Live class ID is required." },
        { status: 400 }
      );
    }

    // 4. Retrieve class.

    const { data: liveClass, error: classError } = await admin
      .from("live_classes")
      .select("id, title, zoom_meeting_id, status")
      .eq("id", classId)
      .maybeSingle();

    if (classError) {
      throw new Error(classError.message);
    }

    if (!liveClass) {
      return NextResponse.json(
        { success: false, error: "Live class not found." },
        { status: 404 }
      );
    }

    const currentStatus = String(liveClass.status || "").toLowerCase();

    if (["cancelled", "completed"].includes(currentStatus)) {
      return NextResponse.json(
        { success: false, error: "This class is cancelled or completed." },
        { status: 409 }
      );
    }

    const meetingNumber = String(
      liveClass.zoom_meeting_id || ""
    ).trim();

    if (!/^\d{9,13}$/.test(meetingNumber)) {
      throw new Error("Invalid Zoom meeting number.");
    }

    // 5. Authenticate with Zoom.

    const zoomToken = await getZoomAccessToken();

    // 6. Retrieve fresh Zoom host link.

    const zoomResponse = await fetch(
      `https://api.zoom.us/v2/meetings/${encodeURIComponent(meetingNumber)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${zoomToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    const zoomMeeting = await zoomResponse.json();

    if (!zoomResponse.ok) {
      throw new Error(
        zoomMeeting.message || "Unable to retrieve Zoom meeting."
      );
    }

    const startUrl = String(zoomMeeting.start_url || "").trim();

    const parsedUrl = new URL(startUrl);

    if (
      parsedUrl.protocol !== "https:" ||
      !(
        parsedUrl.hostname === "zoom.us" ||
        parsedUrl.hostname.endsWith(".zoom.us")
      )
    ) {
      throw new Error("Zoom returned an invalid host link.");
    }

    // 7. IMPORTANT: UPDATE SUPABASE.
    // This is the missing operation that fixes the student
    // live-class status update.

    const startedAt = new Date().toISOString();

    const { data: updatedClass, error: updateError } = await admin
      .from("live_classes")
      .update({
        status: "live",
        live_started_at: startedAt,
        live_ended_at: null,
      })
      .eq("id", classId)
      .select("id, title, status, live_started_at")
      .single();

    if (updateError || !updatedClass) {
      console.error("Live class status update failed:", updateError);

      throw new Error(
        updateError?.message ||
        "Zoom was retrieved, but the class status could not be updated."
      );
    }

    // 8. Return host link to administrator only.

    return NextResponse.json(
      {
        success: true,
        message: "Class marked as live successfully.",
        classId: updatedClass.id,
        title: updatedClass.title,
        status: updatedClass.status,
        live_started_at: updatedClass.live_started_at,
        startUrl,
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
    console.error("MedCraft Zoom start error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to start live class.",
      },
      { status: 500 }
    );
  }
}
