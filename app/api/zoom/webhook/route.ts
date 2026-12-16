
import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { createClient } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function getWebhookSecret() {
  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;

  if (!secret) {
    throw new Error("Zoom webhook secret is missing.");
  }

  return secret;
}

function verifySignature(
  rawBody: string,
  timestamp: string,
  signature: string,
  secret: string
) {
  if (!timestamp || !signature) return false;

  const requestTime = Number(timestamp);

  if (
    !Number.isFinite(requestTime) ||
    Math.abs(Date.now() / 1000 - requestTime) > 300
  ) {
    return false;
  }

  const message = `v0:${timestamp}:${rawBody}`;

  const expected =
    "v0=" +
    createHmac("sha256", secret)
      .update(message)
      .digest("hex");

  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  return (
    suppliedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(suppliedBuffer, expectedBuffer)
  );
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const body = JSON.parse(rawBody);

    const secret = getWebhookSecret();

    // Zoom endpoint URL validation.
    if (body.event === "endpoint.url_validation") {
      const plainToken = body.payload?.plainToken;

      if (!plainToken) {
        return NextResponse.json(
          { error: "Missing Zoom validation token." },
          { status: 400 }
        );
      }

      const encryptedToken = createHmac("sha256", secret)
        .update(plainToken)
        .digest("hex");

      return NextResponse.json({
        plainToken,
        encryptedToken,
      });
    }

    // Verify all normal Zoom notifications.
    const timestamp = request.headers.get(
      "x-zm-request-timestamp"
    ) || "";

    const signature = request.headers.get(
      "x-zm-signature"
    ) || "";

    if (
      !verifySignature(
        rawBody,
        timestamp,
        signature,
        secret
      )
    ) {
      return NextResponse.json(
        { error: "Invalid Zoom webhook signature." },
        { status: 401 }
      );
    }

    const event = body.event;
    const meeting = body.payload?.object;
    const meetingId = meeting?.id;

    if (!meetingId) {
      return NextResponse.json({
        success: true,
        message: "No meeting ID supplied.",
      });
    }

    const admin = getAdminClient();

    // Zoom confirms that the host has started the meeting.
    if (event === "meeting.started") {
      const { error } = await admin
        .from("live_classes")
        .update({
          status: "live",
          live_started_at: new Date().toISOString(),
        })
        .eq("zoom_meeting_id", String(meetingId))
        .eq("status", "scheduled");

      if (error) throw error;

      console.log(
        "MedCraft: Zoom class is now LIVE:",
        meetingId
      );
    }

    // Zoom confirms that the host has ended the meeting.
    if (event === "meeting.ended") {
      const { error } = await admin
        .from("live_classes")
        .update({
          status: "completed",
          live_ended_at: new Date().toISOString(),
        })
        .eq("zoom_meeting_id", String(meetingId))
        .eq("status", "live");

      if (error) throw error;

      console.log(
        "MedCraft: Zoom class has ENDED:",
        meetingId
      );
    }

    return NextResponse.json({
      success: true,
      event,
    });
  } catch (error) {
    console.error("MedCraft Zoom webhook error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Zoom webhook processing failed.",
      },
      { status: 500 }
    );
  }
}
