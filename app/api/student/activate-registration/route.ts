
import {
  connection,
  NextResponse,
} from "next/server";

import { createClient } from "@/lib/supabase/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

import {
  verifyPaystackTransaction,
} from "@/lib/payments/paystack";

// =====================================================
// MEDCRAFT STUDENT ACCOUNT ACTIVATION API
// =====================================================

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase server configuration is missing. Check your server environment variables."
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
// POST: ACTIVATE A PAID STUDENT REGISTRATION
// =====================================================

export async function POST() {
  await connection();

  let stage = "Starting student account activation";

  try {
    // 1. VERIFY AUTHENTICATED SUPABASE SESSION

    stage = "Verifying student authentication";

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Your account activation session has expired. Please open the latest activation link sent to your email.",
        },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    // 2. VERIFY AUTH USER DIRECTLY

    stage = "Checking student account";

    const {
      data: authData,
      error: authDataError,
    } = await admin.auth.admin.getUserById(user.id);

    if (authDataError || !authData.user) {
      throw new Error(
        "Your Supabase student account could not be verified."
      );
    }

    const verifiedEmail =
      authData.user.email?.trim().toLowerCase();

    const registeredEmail =
      user.email.trim().toLowerCase();

    if (!verifiedEmail || verifiedEmail !== registeredEmail) {
      throw new Error(
        "Your authenticated email address does not match your student account."
      );
    }

    // 3. LOAD STUDENT REGISTRATION

    stage = "Finding your paid registration";

    const permittedStatuses = [
      "invitation_sent",
      "activation_pending",
      "processing",
      "paid",
      "active",
    ];

    // First find the registration by its Auth user ID.

    let registration: any = null;

    const {
      data: linkedRegistration,
      error: linkedError,
    } = await admin
      .from("student_registrations")
      .select("*")
      .eq("auth_user_id", user.id)
      .in("status", permittedStatuses)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (linkedError) throw linkedError;

    registration = linkedRegistration;

    // If the Auth user ID was not saved during an
    // earlier failed attempt, safely recover by email.

    if (!registration) {
      const {
        data: emailRegistration,
        error: emailError,
      } = await admin
        .from("student_registrations")
        .select("*")
        .eq("email", registeredEmail)
        .in("status", permittedStatuses)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (emailError) throw emailError;

      registration = emailRegistration;
    }

    if (!registration) {
      throw new Error(
        "We could not find a matching paid registration for this email address. Please contact MedCraft Telehealth Academy."
      );
    }

    // A registration must not already belong to another Auth user.

    if (
      registration.auth_user_id &&
      registration.auth_user_id !== user.id
    ) {
      throw new Error(
        "This registration is linked to another account. Please contact the academy."
      );
    }

    if (
      registration.email?.trim().toLowerCase() !==
      registeredEmail
    ) {
      throw new Error(
        "The registration email does not match your authenticated email address."
      );
    }

    // 4. PREVENT UNPAID ACTIVATION

    if (registration.status === "pending_payment" ||
        registration.status === "failed") {
      throw new Error(
        "Your registration does not have a completed payment record."
      );
    }

    // 5. FIND THE PAYMENT TRANSACTION

    stage = "Verifying your payment record";

    const {
      data: transactions,
      error: transactionError,
    } = await admin
      .from("payment_transactions")
      .select("*")
      .eq("registration_id", registration.id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (transactionError) throw transactionError;

    if (!transactions || transactions.length === 0) {
      throw new Error(
        "No payment transaction is linked to your registration."
      );
    }

    // 6. VERIFY PAYMENT DIRECTLY WITH PAYSTACK

    stage = "Confirming your successful payment";

    let verifiedPayment: any = null;
    let selectedTransaction: any = null;

    for (const transaction of transactions) {
      if (!transaction.reference) continue;

      try {
        const verified = await verifyPaystackTransaction(
          transaction.reference
        );

        const valid =
          verified.status === "success" &&
          verified.reference === transaction.reference &&
          Number(verified.amount) ===
            Number(transaction.amount_kobo) &&
          verified.currency === transaction.currency;

        if (valid) {
          verifiedPayment = verified;
          selectedTransaction = transaction;
          break;
        }

      } catch (verificationError) {
        console.error(
          "Payment verification attempt failed:",
          verificationError
        );
      }
    }

    if (!verifiedPayment || !selectedTransaction) {
      throw new Error(
        "We could not verify a successful payment for this registration. Please contact the academy with your payment reference."
      );
    }

    // 7. SAVE VERIFIED PAYMENT STATUS

    stage = "Updating payment confirmation";

    const { error: paymentUpdateError } =
      await admin
        .from("payment_transactions")
        .update({
          status: "paid",
          paystack_transaction_id: String(
            verifiedPayment.id
          ),
          paid_at:
            verifiedPayment.paid_at ||
            new Date().toISOString(),
          gateway_response: verifiedPayment,
        })
        .eq("id", selectedTransaction.id);

    if (paymentUpdateError) {
      throw paymentUpdateError;
    }

    // 8. CHECK EXISTING STUDENT PROFILE

    stage = "Checking student profile";

    const {
      data: existingProfile,
      error: profileLookupError,
    } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileLookupError) {
      throw profileLookupError;
    }

    if (
      existingProfile &&
      existingProfile.role !== "student"
    ) {
      throw new Error(
        "This account is not registered as a student account."
      );
    }

    // 9. CREATE OR REPAIR STUDENT PROFILE

    stage = "Activating student profile";

    const { error: profileUpdateError } =
      await admin
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name:
              registration.full_name ||
              authData.user.user_metadata?.full_name ||
              "Student",

            email: registeredEmail,

            programme: registration.programme_name,

            cohort_id: registration.cohort_id,

            role: "student",

            payment_status: "paid",

            enrollment_status: "active",
          },
          {
            onConflict: "id",
          }
        );

    if (profileUpdateError) {
      throw new Error(
        `Student profile update failed: ${profileUpdateError.message}`
      );
    }

    // 10. LINK REGISTRATION TO AUTH USER

    stage = "Linking student registration";

    const { error: linkError } = await admin
      .from("student_registrations")
      .update({
        auth_user_id: user.id,
      })
      .eq("id", registration.id);

    if (linkError) throw linkError;

    // 11. COMPLETE ACCOUNT ACTIVATION

    stage = "Completing student account activation";

    const { error: activationError } =
      await admin
        .from("student_registrations")
        .update({
          status: "active",
          activated_at: new Date().toISOString(),
          last_error: null,
          auth_user_id: user.id,
        })
        .eq("id", registration.id);

    if (activationError) {
      throw new Error(
        `Registration activation failed: ${activationError.message}`
      );
    }

    console.log(
      `MedCraft: Student account successfully activated for ${registeredEmail}.`
    );

    return NextResponse.json({
      success: true,
      message:
        "Your MedCraft student account has been successfully activated.",
      email: registeredEmail,
      dashboard: "/student/dashboard",
    });

  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message
        : "Unknown activation error.";

    console.error(
      `MEDCRAFT ACCOUNT ACTIVATION FAILED [${stage}]:`,
      reason
    );

    return NextResponse.json(
      {
        success: false,
        stage,
        error: reason,
      },
      { status: 400 }
    );
  }
}
