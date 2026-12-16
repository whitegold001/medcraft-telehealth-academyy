
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { randomUUID } from "crypto";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// STUDENT REGISTRATION AND PAYSTACK INITIALIZATION
// =====================================================

function createAdminClient() {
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
    },
  });
}

// =====================================================
// VALIDATE PUBLIC WEBSITE URL
// =====================================================

function getSiteUrl() {
  const value =
    process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!value) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL is missing."
    );
  }

  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be a valid URL."
    );
  }

  if (
    parsed.protocol !== "https:" &&
    parsed.hostname !== "localhost" &&
    parsed.hostname !== "127.0.0.1"
  ) {
    throw new Error(
      "Production website URL must use HTTPS."
    );
  }

  return parsed.origin;
}

// =====================================================
// STANDARDIZED ERROR RESPONSE
// =====================================================

function errorResponse(
  message: string,
  status: number
) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status }
  );
}

// =====================================================
// INITIALIZE REGISTRATION AND PAYMENT
// =====================================================

export async function POST(request: NextRequest) {
  await connection();

  let admin: ReturnType<typeof createAdminClient> | null =
    null;

  let registrationId: string | null = null;
  let reference: string | null = null;

  try {
    // 1. CHECK SERVER CONFIGURATION

    const secret = process.env.PAYSTACK_SECRET_KEY;

    if (!secret) {
      throw new Error(
        "PAYSTACK_SECRET_KEY is missing."
      );
    }

    const siteUrl = getSiteUrl();

    admin = createAdminClient();

    // 2. VALIDATE REQUEST BODY

    let body: any;

    try {
      body = await request.json();
    } catch {
      return errorResponse(
        "Invalid registration request.",
        400
      );
    }

    const fullName = String(body.fullName || "")
      .trim()
      .replace(/\s+/g, " ");

    const email = String(body.email || "")
      .trim()
      .toLowerCase();

    const phone = String(body.phone || "").trim();

    const offeringId = String(
      body.offeringId || ""
    ).trim();

    if (
      fullName.length < 3 ||
      fullName.length > 120
    ) {
      return errorResponse(
        "Enter your full name.",
        400
      );
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      return errorResponse(
        "Enter a valid email address.",
        400
      );
    }

    if (
      phone.length < 7 ||
      phone.length > 20
    ) {
      return errorResponse(
        "Enter a valid phone number.",
        400
      );
    }

    if (!offeringId) {
      return errorResponse(
        "Select a programme.",
        400
      );
    }

    // 3. CHECK EXISTING STUDENT PROFILE

    const {
      data: existingStudent,
      error: studentError,
    } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", email)
      .limit(1)
      .maybeSingle();

    if (studentError) {
      throw new Error(
        `Unable to check existing account: ${studentError.message}`
      );
    }

    if (existingStudent) {
      return errorResponse(
        "An account already exists with this email. Please sign in or contact the academy.",
        409
      );
    }

    // 4. RETRIEVE OFFICIAL PROGRAMME FEE

    const {
      data: offering,
      error: offeringError,
    } = await admin
      .from("programme_offerings")
      .select(
        "id, programme_name, cohort_id, amount_kobo, currency"
      )
      .eq("id", offeringId)
      .eq("is_active", true)
      .single();

    if (offeringError || !offering) {
      return errorResponse(
        "The selected programme is not available.",
        404
      );
    }

    const amountKobo = Number(
      offering.amount_kobo
    );

    if (
      !Number.isSafeInteger(amountKobo) ||
      amountKobo <= 0 ||
      offering.currency !== "NGN"
    ) {
      throw new Error(
        "Programme fee or currency is invalid."
      );
    }

    // 5. CREATE STUDENT REGISTRATION

    const {
      data: registration,
      error: registrationError,
    } = await admin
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

    if (registrationError || !registration) {
      throw new Error(
        registrationError?.message ||
        "Unable to create student registration."
      );
    }

    registrationId = registration.id;

    // 6. GENERATE UNIQUE PAYMENT REFERENCE

    reference =
      `MCTA-${Date.now()}-${randomUUID()
        .replace(/-/g, "")
        .slice(0, 12)
        .toUpperCase()}`;

    // 7. SAVE PAYMENT TRANSACTION

    const {
      error: transactionError,
    } = await admin
      .from("payment_transactions")
      .insert({
        registration_id: registration.id,
        reference,
        amount_kobo: amountKobo,
        currency: offering.currency,
        status: "pending",
      });

    if (transactionError) {
      throw new Error(
        `Unable to create payment record: ${transactionError.message}`
      );
    }

    // 8. INITIALIZE PAYSTACK CHECKOUT

    const paystackResponse = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },

        cache: "no-store",

        body: JSON.stringify({
          email,
          amount: amountKobo,
          currency: offering.currency,
          reference,

          callback_url:
            `${siteUrl}/payment/callback`,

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
        "Paystack could not initialize checkout."
      );
    }

    // 9. RETURN CHECKOUT INFORMATION

    console.log(
      `MedCraft: Payment checkout initialized for ${email}.`
    );

    return NextResponse.json(
      {
        success: true,
        registrationId: registration.id,
        reference,
        authorizationUrl:
          result.data.authorization_url,
      },
      { status: 201 }
    );

  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message
        : "Unable to initialize payment.";

    console.error(
      "MedCraft registration initialization error:",
      error
    );

    // 10. CLEAN UP FAILED INITIALIZATION

    if (admin && registrationId) {
      try {
        await admin
          .from("student_registrations")
          .update({
            status: "failed",
            last_error: reason,
          })
          .eq("id", registrationId)
          .eq("status", "pending_payment");

      } catch (cleanupError) {
        console.error(
          "Registration cleanup error:",
          cleanupError
        );
      }
    }

    if (admin && reference) {
      try {
        await admin
          .from("payment_transactions")
          .update({
            status: "failed",
          })
          .eq("reference", reference)
          .eq("status", "pending");

      } catch (cleanupError) {
        console.error(
          "Payment cleanup error:",
          cleanupError
        );
      }
    }

    return errorResponse(
      reason,
      500
    );
  }
}
