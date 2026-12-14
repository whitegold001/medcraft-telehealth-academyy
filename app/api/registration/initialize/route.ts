
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { randomUUID } from "crypto";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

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

function getSiteUrl() {
  const url = process.env.NEXT_PUBLIC_SITE_URL;

  if (!url) {
    throw new Error("NEXT_PUBLIC_SITE_URL is missing.");
  }

  return url.replace(/\/$/, "");
}

export async function POST(request: NextRequest) {
  await connection();

  const admin = createAdminClient();

  let registrationId: string | null = null;
  let reference: string | null = null;

  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;

    if (!secret) {
      throw new Error("PAYSTACK_SECRET_KEY is missing.");
    }

    const body = await request.json();

    const fullName = String(body.fullName || "")
      .trim()
      .replace(/\s+/g, " ");

    const email = String(body.email || "")
      .trim()
      .toLowerCase();

    const phone = String(body.phone || "").trim();

    const offeringId = String(body.offeringId || "").trim();

    if (fullName.length < 3 || fullName.length > 120) {
      return NextResponse.json(
        { success: false, error: "Enter your full name." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (phone.length < 7 || phone.length > 20) {
      return NextResponse.json(
        { success: false, error: "Enter a valid phone number." },
        { status: 400 }
      );
    }

    if (!offeringId) {
      return NextResponse.json(
        { success: false, error: "Select a programme." },
        { status: 400 }
      );
    }

    // Check whether an account already exists.

    const { data: existingStudent, error: studentError } =
      await admin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .maybeSingle();

    if (studentError) throw studentError;

    if (existingStudent) {
      return NextResponse.json(
        {
          success: false,
          error:
            "An account already exists with this email. Please sign in or contact the academy.",
        },
        { status: 409 }
      );
    }

    // Retrieve the official programme fee.

    const { data: offering, error: offeringError } =
      await admin
        .from("programme_offerings")
        .select(
          "id, programme_name, cohort_id, amount_kobo, currency"
        )
        .eq("id", offeringId)
        .eq("is_active", true)
        .single();

    if (offeringError || !offering) {
      return NextResponse.json(
        {
          success: false,
          error: "The selected programme is not available.",
        },
        { status: 404 }
      );
    }

    const amountKobo = Number(offering.amount_kobo);

    if (
      !Number.isSafeInteger(amountKobo) ||
      amountKobo <= 0 ||
      offering.currency !== "NGN"
    ) {
      throw new Error(
        "Programme fee or currency is invalid."
      );
    }

    // Create registration.

    const { data: registration, error: insertError } =
      await admin
        .from("student_registrations")
        .insert({
          full_name: fullName,
          email,
          phone,
          offering_id: offering.id,
          programme_name: offering.programme_name,
          cohort_id: offering.cohort_id,
          amount_kobo: amountKobo,
          currency: offering.currency,
          status: "pending_payment",
        })
        .select()
        .single();

    if (insertError) throw insertError;

    registrationId = registration.id;

    // Generate unique reference.

    reference =
      `MCTA-${Date.now()}-${randomUUID()
        .replace(/-/g, "")
        .slice(0, 12)
        .toUpperCase()}`;

    // SAVE PAYMENT REFERENCE BEFORE CHECKOUT INITIALIZATION.

    const { error: transactionError } = await admin
      .from("payment_transactions")
      .insert({
        registration_id: registration.id,
        reference,
        amount_kobo: amountKobo,
        currency: offering.currency,
        status: "pending",
      });

    if (transactionError) throw transactionError;

    // Initialize Paystack.

    const paystackResponse = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          email,
          amount: amountKobo,
          currency: offering.currency,
          reference,
          callback_url: `${getSiteUrl()}/payment/callback`,
          metadata: {
            registration_id: registration.id,
            programme_name: offering.programme_name,
            cohort_id: offering.cohort_id,
            student_name: fullName,
            phone,
          },
        }),
      }
    );

    const result = await paystackResponse.json();

    if (
      !paystackResponse.ok ||
      !result.status ||
      !result.data?.authorization_url
    ) {
      throw new Error(
        result.message ||
        "Paystack could not create the checkout session."
      );
    }

    return NextResponse.json(
      {
        success: true,
        registrationId: registration.id,
        reference,
        authorizationUrl: result.data.authorization_url,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Registration initialization error:", error);

    if (registrationId) {
      await admin
        .from("student_registrations")
        .update({
          status: "failed",
          last_error:
            error instanceof Error
              ? error.message
              : "Payment initialization failed.",
        })
        .eq("id", registrationId);
    }

    if (reference) {
      await admin
        .from("payment_transactions")
        .update({
          status: "failed",
        })
        .eq("reference", reference)
        .eq("status", "pending");
    }

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to initialize payment.",
      },
      { status: 500 }
    );
  }
}
