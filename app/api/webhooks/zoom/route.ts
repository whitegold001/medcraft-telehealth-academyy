
import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import { NextResponse } from "next/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// ZOOM WEBHOOK INTEGRATION
//
// meeting.started:
//   1. Update class to LIVE.
//   2. Notify eligible cohort students.
//
// meeting.ended:
//   1. Update class to COMPLETED.
//   2. Save class end time.
//   3. Notify eligible cohort students.
//
// Uses the confirmed live_classes and
// student_notifications database schema.
// =====================================================



type ZoomMeetingObject = {
  id?: string | number;
  uuid?: string;
  topic?: string;
  start_time?: string;
  end_time?: string;
  host_email?: string;
  host_id?: string;
};

type ZoomWebhookPayload = {
  event?: string;
  event_ts?: number;

  payload?: {
    account_id?: string;

    plainToken?: string;

    object?: ZoomMeetingObject;
  };
};

// =====================================================
// SUPABASE ADMIN CLIENT
// =====================================================

function getAdminClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase server configuration is missing."
    );
  }

  return createSupabaseAdmin<any>(
    url,
    serviceKey,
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
// SAFE SIGNATURE COMPARISON
// =====================================================

function safeCompare(
  expected: string,
  received: string
): boolean {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);

  if (
    expectedBuffer.length !== receivedBuffer.length
  ) {
    return false;
  }

  return timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
}

// =====================================================
// VERIFY ZOOM WEBHOOK SIGNATURE
//
// Zoom header:
// x-zm-request-timestamp
//
// Zoom signature:
// x-zm-signature
//
// Signature format:
// v0=HMAC_SHA256(
//   v0:timestamp:raw_request_body
// )
// =====================================================

function verifyZoomSignature(
  rawBody: string,
  timestamp: string,
  receivedSignature: string,
  secret: string
): boolean {
  const requestTimestamp = Number(timestamp);

  if (!Number.isFinite(requestTimestamp)) {
    return false;
  }

  // Zoom request header timestamp uses seconds.
  // Reject requests older than five minutes.

  const currentTimestamp = Math.floor(
    Date.now() / 1000
  );

  if (
    Math.abs(
      currentTimestamp - requestTimestamp
    ) > 300
  ) {
    return false;
  }

  const message =
    `v0:${timestamp}:${rawBody}`;

  const expectedSignature =
    "v0=" +
    createHmac("sha256", secret)
      .update(message)
      .digest("hex");

  return safeCompare(
    expectedSignature,
    receivedSignature
  );
}

// =====================================================
// ZOOM ENDPOINT URL VALIDATION
//
// Zoom sends endpoint.url_validation when
// creating or revalidating a subscription.
// =====================================================

function handleZoomValidation(
  plainToken: string,
  secret: string
) {
  const encryptedToken = createHmac(
    "sha256",
    secret
  )
    .update(plainToken)
    .digest("hex");

  return NextResponse.json(
    {
      plainToken,
      encryptedToken,
    },
    { status: 200 }
  );
}
// AUTOMATICALLY SYNC ZOOM MEETING STATUS
useEffect(() => {
  const interval = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      void loadData();
    }
  }, 10000);

  return () => window.clearInterval(interval);
}, [loadData]);
// =====================================================
// NORMALIZE STUDENT STATUS
// =====================================================

function normalize(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function isPaidAndActive(
  paymentStatus: unknown,
  enrollmentStatus: unknown
): boolean {
  return (
    normalize(paymentStatus) === "paid" &&
    normalize(enrollmentStatus) === "active"
  );
}

// =====================================================
// FIND ELIGIBLE STUDENTS
//
// Sources:
// 1. profiles.cohort_id
// 2. course_enrollments.cohort_id
//
// Only paid and active students are included.
// Case differences are handled.
// =====================================================

async function getEligibleStudents(
  admin: any,
  cohortId: string
): Promise<string[]> {
  const studentIds = new Set<string>();

  // -------------------------------------------------
  // SOURCE 1: PROFILES
  // -------------------------------------------------

  const {
    data: profiles,
    error: profileError,
  } = await admin
    .from("profiles")
    .select(`
      id,
      role,
      payment_status,
      enrollment_status
    `)
    .eq("cohort_id", cohortId);

  if (profileError) {
    throw new Error(
      `Unable to retrieve cohort profiles: ${profileError.message}`
    );
  }

  for (const profile of profiles || []) {
    const isStudent =
      normalize(profile.role) === "student";

    const eligible = isPaidAndActive(
      profile.payment_status,
      profile.enrollment_status
    );

    if (
      isStudent &&
      eligible &&
      profile.id
    ) {
      studentIds.add(String(profile.id));
    }
  }

  // -------------------------------------------------
  // SOURCE 2: COURSE ENROLLMENTS
  // -------------------------------------------------

  const {
    data: enrollments,
    error: enrollmentError,
  } = await admin
    .from("course_enrollments")
    .select(`
      student_id,
      payment_status,
      enrollment_status
    `)
    .eq("cohort_id", cohortId);

  if (enrollmentError) {
    throw new Error(
      `Unable to retrieve student enrolments: ${enrollmentError.message}`
    );
  }

  for (const enrollment of enrollments || []) {
    const eligible = isPaidAndActive(
      enrollment.payment_status,
      enrollment.enrollment_status
    );

    if (
      eligible &&
      enrollment.student_id
    ) {
      studentIds.add(
        String(enrollment.student_id)
      );
    }
  }

  return [...studentIds];
}

// =====================================================
// CREATE STUDENT NOTIFICATIONS
//
// Uses the existing unique index:
// student_id + live_class_id + notification_type
//
// Duplicate Zoom webhook delivery will not create
// duplicate notifications.
// =====================================================

async function notifyStudents(
  admin: any,
  liveClass: any,
  eventType:
    | "live_class_started"
    | "live_class_ended"
) {
  const cohortId = String(
    liveClass.cohort_id || ""
  ).trim();

  if (!cohortId) {
    throw new Error(
      "The MedCraft live class has no assigned cohort."
    );
  }

  const students = await getEligibleStudents(
    admin,
    cohortId
  );

  console.log(
    `MedCraft eligible students: ${students.length}`
  );

  if (students.length === 0) {
    return {
      notified: 0,
    };
  }

  const started =
    eventType === "live_class_started";

  const title = started
    ? "Your Live Class Has Started!"
    : "Your Live Class Has Ended";

  const message = started
    ? `${liveClass.title} is now live. Join your instructor's Zoom class through your student portal.`
    : `${liveClass.title} has ended. Thank you for attending.`;

  const notificationRows = students.map(
    (studentId) => ({
      student_id: studentId,

      live_class_id: liveClass.id,

      title,

      message,

      notification_type: eventType,

      link: "/student/live-classes",

      is_read: false,
    })
  );

  const {
    error: notificationError,
  } = await admin
    .from("student_notifications")
    .upsert(
      notificationRows,
      {
        onConflict:
          "student_id,live_class_id,notification_type",

        ignoreDuplicates: true,
      }
    );

  if (notificationError) {
    throw new Error(
      `Unable to save student notifications: ${notificationError.message}`
    );
  }

  return {
    notified: students.length,
  };
}

// =====================================================
// POST: RECEIVE ZOOM WEBHOOK
// =====================================================

export async function POST(request: Request) {
  try {
    // -------------------------------------------------
    // 1. READ RAW REQUEST BODY
    // -------------------------------------------------

    const rawBody = await request.text();

    if (!rawBody) {
      return NextResponse.json(
        {
          success: false,
          error: "Empty Zoom webhook request.",
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // 2. PARSE EVENT
    // -------------------------------------------------

    let webhook: ZoomWebhookPayload;

    try {
      webhook = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid Zoom webhook JSON.",
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // 3. LOAD WEBHOOK SECRET
    // -------------------------------------------------

    const secret =
      process.env.ZOOM_WEBHOOK_SECRET_TOKEN;

    if (!secret) {
      console.error(
        "ZOOM_WEBHOOK_SECRET_TOKEN is missing."
      );

      return NextResponse.json(
        {
          success: false,
          error: "Zoom webhook configuration is incomplete.",
        },
        { status: 500 }
      );
    }

    // -------------------------------------------------
    // 4. HANDLE ENDPOINT VALIDATION
    //
    // This challenge must be handled before normal
    // webhook signature verification.
    // -------------------------------------------------

    if (
      webhook.event === "endpoint.url_validation"
    ) {
      const plainToken =
        webhook.payload?.plainToken;

      if (!plainToken) {
        return NextResponse.json(
          {
            success: false,
            error: "Zoom validation token is missing.",
          },
          { status: 400 }
        );
      }

      return handleZoomValidation(
        String(plainToken),
        secret
      );
    }

    // -------------------------------------------------
    // 5. VERIFY ZOOM WEBHOOK SIGNATURE
    // -------------------------------------------------

    const timestamp =
      request.headers.get(
        "x-zm-request-timestamp"
      ) || "";

    const signature =
      request.headers.get(
        "x-zm-signature"
      ) || "";

    if (
      !verifyZoomSignature(
        rawBody,
        timestamp,
        signature,
        secret
      )
    ) {
      console.warn(
        "MedCraft rejected an unverified Zoom webhook."
      );

      return NextResponse.json(
        {
          success: false,
          error: "Invalid Zoom webhook signature.",
        },
        { status: 401 }
      );
    }

    // -------------------------------------------------
    // 6. ACCEPT ONLY THE REQUIRED EVENTS
    // -------------------------------------------------

    const eventType = webhook.event;

    if (
      eventType !== "meeting.started" &&
      eventType !== "meeting.ended"
    ) {
      return NextResponse.json({
        success: true,
        message: "Zoom event received. No action required.",
      });
    }

    // -------------------------------------------------
    // 7. READ MEETING DATA
    // -------------------------------------------------

    const meeting = webhook.payload?.object;

    const meetingId = String(
      meeting?.id || ""
    ).trim();

    const eventTimestamp = Number(
      webhook.event_ts
    );

    if (!meetingId) {
      return NextResponse.json(
        {
          success: false,
          error: "Zoom meeting ID is missing.",
        },
        { status: 400 }
      );
    }

    if (!Number.isSafeInteger(eventTimestamp) || eventTimestamp <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Zoom event timestamp is invalid.",
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // 8. VERIFY ZOOM ACCOUNT
    // -------------------------------------------------

    const configuredAccount =
      process.env.ZOOM_ACCOUNT_ID;

    const receivedAccount =
      webhook.payload?.account_id;

    if (
      configuredAccount &&
      receivedAccount &&
      configuredAccount !== receivedAccount
    ) {
      return NextResponse.json({
        success: true,
        message: "Event belongs to another Zoom account.",
      });
    }

    // -------------------------------------------------
    // 9. CONNECT TO SUPABASE
    // -------------------------------------------------

    const admin = getAdminClient();

    // -------------------------------------------------
    // 10. FIND THE MEDCRAFT CLASS
    // -------------------------------------------------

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
        status,
        last_zoom_event_ts
      `)
      .eq("zoom_meeting_id", meetingId)
      .maybeSingle();

    if (classError) {
      throw new Error(
        `Unable to locate the MedCraft class: ${classError.message}`
      );
    }

    if (!liveClass) {
      console.log(
        "Zoom meeting is not registered in MedCraft."
      );

      // Acknowledge unrelated meetings so Zoom does
      // not retry events that MedCraft does not own.

      return NextResponse.json({
        success: true,
        message: "Meeting is not managed by MedCraft.",
      });
    }

    // -------------------------------------------------
    // 11. PREVENT OUT-OF-ORDER EVENT PROCESSING
    //
    // Zoom event_ts is milliseconds.
    // Keep the same unit in last_zoom_event_ts.
    // -------------------------------------------------

    const lastEventTimestamp = Number(
      liveClass.last_zoom_event_ts || 0
    );

    if (
      eventTimestamp < lastEventTimestamp
    ) {
      return NextResponse.json({
        success: true,
        message: "Older Zoom event ignored.",
      });
    }

    // -------------------------------------------------
    // 12. DETERMINE NEW CLASS STATUS
    // -------------------------------------------------

    const isStarted =
      eventType === "meeting.started";

    const newStatus = isStarted
      ? "live"
      : "completed";

    const rawEventDate = isStarted
      ? meeting?.start_time
      : meeting?.end_time;

    const parsedDate = rawEventDate
      ? new Date(rawEventDate)
      : new Date();

    const eventDate = Number.isNaN(
      parsedDate.getTime()
    )
      ? new Date()
      : parsedDate;

    // -------------------------------------------------
    // 13. UPDATE CLASS ONLY FOR A NEWER EVENT
    // -------------------------------------------------

    if (
      eventTimestamp > lastEventTimestamp
    ) {
      const updates = isStarted
        ? {
            status: "live",

            live_started_at:
              eventDate.toISOString(),

            live_ended_at: null,

            zoom_meeting_uuid:
              meeting?.uuid || null,

            last_zoom_event_ts:
              eventTimestamp,

            updated_at:
              new Date().toISOString(),
          }
        : {
            status: "completed",

            live_ended_at:
              eventDate.toISOString(),

            zoom_meeting_uuid:
              meeting?.uuid || null,

            last_zoom_event_ts:
              eventTimestamp,

            updated_at:
              new Date().toISOString(),
          };

      const {
        data: updatedClass,
        error: updateError,
      } = await admin
        .from("live_classes")
        .update(updates)
        .eq("id", liveClass.id)
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw new Error(
          `Unable to update live class status: ${updateError.message}`
        );
      }

      if (!updatedClass) {
        throw new Error(
          "The MedCraft live class could not be updated."
        );
      }
    }

    // -------------------------------------------------
    // 14. CREATE STUDENT NOTIFICATIONS
    //
    // Upsert + existing unique index prevents
    // duplicate notifications on Zoom retries.
    //
    // Equal timestamps are treated as safe retries.
    // -------------------------------------------------

    const notificationResult =
      await notifyStudents(
        admin,
        liveClass,
        isStarted
          ? "live_class_started"
          : "live_class_ended"
      );

    // -------------------------------------------------
    // 15. ACKNOWLEDGE SUCCESS
    // -------------------------------------------------

    console.log(
      "MedCraft Zoom webhook processed.",
      {
        eventType,
        meetingId,
        status: newStatus,
        notified: notificationResult.notified,
      }
    );

    return NextResponse.json(
      {
        success: true,

        event: eventType,

        status: newStatus,

        studentsNotified:
          notificationResult.notified,

        message: isStarted
          ? "Class marked as live and student notifications processed."
          : "Class marked as completed and student notifications processed.",
      },
      { status: 200 }
    );

  } catch (error) {
    console.error(
      "MEDCRAFT ZOOM WEBHOOK ERROR:",
      error
    );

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
