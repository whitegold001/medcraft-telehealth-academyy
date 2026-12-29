
import { NextResponse } from "next/server";
import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export const runtime = "nodejs";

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

function getWebhookSecret() {
  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;

  if (!secret) {
    throw new Error("ZOOM_WEBHOOK_SECRET_TOKEN is missing.");
  }

  return secret;
}

function verifyZoomSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
  secret: string
): boolean {
  const requestTime = Number(timestamp);

  if (
    !Number.isFinite(requestTime) ||
    Math.abs(Date.now() / 1000 - requestTime) > 300
  ) {
    return false;
  }

  const message = `v0:${timestamp}:${rawBody}`;

  const expected = createHmac("sha256", secret)
    .update(message)
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(
    signature.replace(/^v0=/, ""),
    "hex"
  );

  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

function normalizeMeetingId(value: unknown): string {
  return String(value ?? "").trim();
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const secret = getWebhookSecret();

    // Zoom endpoint URL validation.
    const event = JSON.parse(rawBody);

    if (event.event === "endpoint.url_validation") {
      const plainToken = event.payload?.plainToken;

      if (!plainToken) {
        return NextResponse.json(
          { error: "Zoom validation token is missing." },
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

    // Verify all normal Zoom event notifications.
    const timestamp = request.headers.get(
      "x-zm-request-timestamp"
    );

    const signature = request.headers.get(
      "x-zm-signature"
    );

    if (!timestamp || !signature) {
      return NextResponse.json(
        { error: "Zoom signature headers are missing." },
        { status: 401 }
      );
    }

    const valid = verifyZoomSignature(
      rawBody,
      timestamp,
      signature,
      secret
    );

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid Zoom webhook signature." },
        { status: 401 }
      );
    }

    const eventName = String(event.event || "");
    const meeting = event.payload?.object;

    const meetingId = normalizeMeetingId(meeting?.id);

    if (!meetingId) {
      return NextResponse.json(
        { error: "Zoom meeting ID is missing." },
        { status: 400 }
      );
    }

    const admin = getAdminClient();

    // Zoom confirms that the meeting has actually started.
    if (eventName === "meeting.started") {
      const startedAt =
        meeting?.start_time || new Date().toISOString();

      const { data, error } = await admin
        .from("live_classes")
        .update({
          status: "live",
          live_started_at: startedAt,
          live_ended_at: null,
        })
        .eq("zoom_meeting_id", meetingId)
        .select("id");

      if (error) throw error;

      if (!data?.length) {
        console.error(
          "Zoom started event did not match a MedCraft class:",
          meetingId
        );

        return NextResponse.json({
          received: true,
          processed: false,
          message: "No matching MedCraft class was found.",
        });
      }

      console.log("MedCraft Zoom meeting started:", meetingId);

      return NextResponse.json({
        received: true,
        processed: true,
        status: "live",
      });
    }

    // Zoom confirms that the meeting has ended.
    if (eventName === "meeting.ended") {
      const endedAt =
        meeting?.end_time || new Date().toISOString();

      const { data, error } = await admin
        .from("live_classes")
        .update({
          status: "completed",
          live_ended_at: endedAt,
        })
        .eq("zoom_meeting_id", meetingId)
        .select("id");

      if (error) throw error;

      if (!data?.length) {
        console.error(
          "Zoom ended event did not match a MedCraft class:",
          meetingId
        );

        return NextResponse.json({
          received: true,
          processed: false,
          message: "No matching MedCraft class was found.",
        });
      }

      console.log("MedCraft Zoom meeting ended:", meetingId);

      return NextResponse.json({
        received: true,
        processed: true,
        status: "completed",
      });
    }

    // Ignore other valid Zoom notifications.
    return NextResponse.json({
      received: true,
      ignored: true,
      event: eventName,
    });
  } catch (error) {
    console.error("MedCraft Zoom webhook error:", error);

    return NextResponse.json(
      {
        received: false,
        error:
          error instanceof Error
            ? error.message
            : "Zoom webhook processing failed.",
      },
      { status: 500 }
    );
  }
}
