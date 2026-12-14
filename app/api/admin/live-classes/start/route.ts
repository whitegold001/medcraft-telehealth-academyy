
import { NextResponse } from "next/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT ADMIN - FRESH ZOOM HOST LINK
//
// 1. Verify administrator.
// 2. Find the MedCraft class.
// 3. Authenticate with Server-to-Server OAuth.
// 4. Retrieve a fresh Zoom start_url.
// 5. Return the link only to the administrator.
//
// Required Zoom scope:
// meeting:read:meeting:admin
// =====================================================

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase server configuration is missing."
    );
  }

  return createSupabaseAdmin<any>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

// =====================================================
// GET ZOOM SERVER-TO-SERVER OAUTH TOKEN
// =====================================================

async function getZoomAccessToken(): Promise<string> {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;

  if (!accountId || !clientId || !clientSecret) {
    throw new Error(
      "Zoom Server-to-Server OAuth credentials are incomplete."
    );
  }

  const basicCredentials = Buffer.from(
    `${clientId}:${clientSecret}`
  ).toString("base64");

  const tokenUrl = new URL(
    "https://zoom.us/oauth/token"
  );

  tokenUrl.searchParams.set(
    "grant_type",
    "account_credentials"
  );

  tokenUrl.searchParams.set(
    "account_id",
    accountId
  );

  const response = await fetch(tokenUrl.toString(), {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicCredentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    console.error(
      "Zoom OAuth error:",
      result.error || result.reason || result.message
    );

    throw new Error(
      result.reason ||
      result.message ||
      "Zoom authentication failed. Check your Server-to-Server OAuth credentials."
    );
  }

  return result.access_token;
}

// =====================================================
// POST: RETRIEVE FRESH HOST LINK
// =====================================================

export async function POST(request: Request) {
  try {
    // 1. VERIFY ADMIN LOGIN.

    const authorization =
      request.headers.get("authorization");

    const match = authorization?.match(
      /^Bearer\s+(.+)$/i
    );

    const accessToken = match?.[1];

    if (!accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Administrator login is required.",
        },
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
        {
          success: false,
          error: "Your administrator session has expired.",
        },
        { status: 401 }
      );
    }

    // 2. VERIFY ADMINISTRATOR ROLE.

    const {
      data: profile,
      error: profileError,
    } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        {
          success: false,
          error: "Administrator profile not found.",
        },
        { status: 403 }
      );
    }

    const role = String(profile.role || "")
      .trim()
      .toLowerCase();

    if (!["admin", "super_admin"].includes(role)) {
      return NextResponse.json(
        {
          success: false,
          error: "You do not have permission to start Zoom classes.",
        },
        { status: 403 }
      );
    }

    // 3. READ CLASS ID.

    const body = await request.json();

    const classId = String(
      body.classId || ""
    ).trim();

    if (!classId) {
      return NextResponse.json(
        {
          success: false,
          error: "Live class ID is required.",
        },
        { status: 400 }
      );
    }

    // 4. RETRIEVE MEDCRAFT CLASS.

    const {
      data: liveClass,
      error: classError,
    } = await admin
      .from("live_classes")
      .select(`
        id,
        title,
        cohort_id,
        zoom_meeting_id,
        status
      `)
      .eq("id", classId)
      .maybeSingle();

    if (classError) {
      throw new Error(classError.message);
    }

    if (!liveClass) {
      return NextResponse.json(
        {
          success: false,
          error: "The selected live class was not found.",
        },
        { status: 404 }
      );
    }

    if (
      String(liveClass.status).toLowerCase() === "cancelled" ||
      String(liveClass.status).toLowerCase() === "completed"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "This class has been cancelled or completed.",
        },
        { status: 409 }
      );
    }

    // 5. VALIDATE ZOOM MEETING NUMBER.

    const meetingNumber = String(
      liveClass.zoom_meeting_id || ""
    ).trim();

    if (!/^\d{9,13}$/.test(meetingNumber)) {
      throw new Error(
        "This MedCraft class does not have a valid Zoom meeting number."
      );
    }

    // 6. GET FRESH SERVER-TO-SERVER TOKEN.

    const zoomToken = await getZoomAccessToken();

    // 7. GET CURRENT ZOOM MEETING DETAILS.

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
      console.error(
        "Zoom Get Meeting error:",
        zoomMeeting
      );

      throw new Error(
        zoomMeeting.message ||
        zoomMeeting.reason ||
        "Unable to retrieve the latest Zoom host link. Check the meeting:read:meeting:admin permission."
      );
    }

    // 8. VALIDATE HOST LINK.

    const startUrl = String(
      zoomMeeting.start_url || ""
    ).trim();

    if (
      !startUrl ||
      !startUrl.startsWith("https://")
    ) {
      throw new Error(
        "Zoom did not return a valid host starting link."
      );
    }

    // 9. RETURN FRESH LINK TO ADMIN ONLY.
    // Do not log or expose this link to students.

    return NextResponse.json(
      {
        success: true,
        message: "Fresh Zoom host link retrieved successfully.",
        classId: liveClass.id,
        title: liveClass.title,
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
    console.error(
      "MedCraft fresh Zoom host link error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve Zoom host link.",
      },
      { status: 500 }
    );
  }
}
