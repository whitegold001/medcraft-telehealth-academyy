
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@/lib/supabase/server";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

import {
  finalizePaidRegistration,
} from "@/lib/payments/paystack";

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin<any>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function authorizeAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      response: NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "super_admin"].includes(profile.role)) {
    return {
      response: NextResponse.json(
        { error: "Administrator access is required." },
        { status: 403 }
      ),
    };
  }

  return { admin: createAdminClient() };
}

// ================================================
// GET REGISTRATIONS AND PAYMENT HISTORY
// ================================================

export async function GET() {
  await connection();

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const { data: registrations, error } = await admin
      .from("student_registrations")
      .select(
        "id, full_name, email, phone, programme_name, cohort_id, amount_kobo, currency, status, paid_at, invitation_sent_at, activated_at, last_error, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) throw error;

    const registrationIds = (registrations || []).map(
      (item: any) => item.id
    );

    let payments: any[] = [];

    if (registrationIds.length > 0) {
      const { data, error: paymentError } = await admin
        .from("payment_transactions")
        .select(
          "id, registration_id, reference, amount_kobo, currency, status, paid_at, created_at"
        )
        .in("registration_id", registrationIds)
        .order("created_at", { ascending: false });

      if (paymentError) throw paymentError;

      payments = data || [];
    }

    const paymentsByRegistration = new Map<string, any[]>();

    for (const payment of payments) {
      const existing =
        paymentsByRegistration.get(payment.registration_id) || [];

      existing.push(payment);

      paymentsByRegistration.set(
        payment.registration_id,
        existing
      );
    }

    const result = (registrations || []).map(
      (registration: any) => ({
        ...registration,
        payments:
          paymentsByRegistration.get(registration.id) || [],
      })
    );

    return NextResponse.json(
      {
        success: true,
        registrations: result,
        statistics: {
          total: result.length,
          paid: result.filter(
            (r: any) => r.status !== "pending_payment" && r.paid_at
          ).length,
          awaitingInvitation: result.filter(
            (r: any) => r.status === "activation_pending"
          ).length,
          activated: result.filter(
            (r: any) => r.status === "active"
          ).length,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Admin registration GET error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load student registrations.",
      },
      { status: 500 }
    );
  }
}

// ================================================
// POST: RESEND STUDENT ACTIVATION INVITATION
// ================================================

export async function POST(request: NextRequest) {
  await connection();

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const body = await request.json();

    const registrationId = String(
      body.registrationId || ""
    ).trim();

    if (!registrationId) {
      return NextResponse.json(
        { error: "Registration ID is required." },
        { status: 400 }
      );
    }

    const { data: registration, error } = await admin
      .from("student_registrations")
      .select("id, status, processing_started_at")
      .eq("id", registrationId)
      .maybeSingle();

    if (error) throw error;

    if (!registration) {
      return NextResponse.json(
        { error: "Registration could not be found." },
        { status: 404 }
      );
    }

    if (registration.status === "active") {
      return NextResponse.json(
        { error: "This student account is already active. No activation email is required." },
        { status: 409 }
      );
    }

    if (registration.status === "processing") {
      const startedAt = registration.processing_started_at
        ? new Date(registration.processing_started_at).getTime()
        : NaN;
      const staleBefore = Date.now() - 3 * 60 * 1000;
      if (!Number.isFinite(startedAt) || startedAt >= staleBefore) {
        return NextResponse.json(
          { error: "The account activation process is still running. Wait briefly and try again if the student does not receive the email." },
          { status: 409 }
        );
      }
    } else if (!["activation_pending", "paid", "invitation_sent"].includes(registration.status)) {
      return NextResponse.json(
        { error: "Only paid registrations awaiting activation can have an invitation resent." },
        { status: 400 }
      );
    }

    const { data: payment, error: paymentError } =
      await admin
        .from("payment_transactions")
        .select("reference")
        .eq("registration_id", registrationId)
        .eq("status", "paid")
        .order("paid_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (paymentError) throw paymentError;

    if (!payment) {
      return NextResponse.json(
        { error: "A verified payment was not found." },
        { status: 400 }
      );
    }

    const result =
      await finalizePaidRegistration(payment.reference, { forceResend: true });

    return NextResponse.json(result, {
      status: result.paymentConfirmed ? 200 : 400,
    });
  } catch (error) {
    console.error("Invitation resend error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to resend invitation.",
      },
      { status: 500 }
    );
  }
}
