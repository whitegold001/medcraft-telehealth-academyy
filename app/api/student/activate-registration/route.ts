
import "server-only";

import { connection, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { verifyPaystackTransaction } from "@/lib/payments/paystack";

// =====================================================
// MEDCRAFT STUDENT ACCOUNT ACTIVATION API
// Production-oriented, idempotent activation
// =====================================================

const PERMITTED_STATUSES = [
  "invitation_sent",
  "activation_pending",
  "processing",
  "paid",
  "active",
];

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function errorResponse(
  message: string,
  status: number,
  stage: string
) {
  return NextResponse.json(
    { success: false, error: message, stage },
    { status }
  );
}

export async function POST() {
  await connection();

  let stage = "Starting account activation";

  try {
    // 1. AUTHENTICATE STUDENT

    stage = "Verifying authentication";

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.email) {
      return errorResponse(
        "Your activation session has expired. Please sign in again.",
        401,
        stage
      );
    }

    const admin = createAdminClient();

    // Verify the authenticated account using the admin client.

    const {
      data: authData,
      error: authDataError,
    } = await admin.auth.admin.getUserById(user.id);

    if (authDataError || !authData.user?.email) {
      throw new Error("Unable to verify your Supabase account.");
    }

    const registeredEmail = normalizeEmail(user.email);
    const verifiedEmail = normalizeEmail(authData.user.email);

    if (registeredEmail !== verifiedEmail) {
      return errorResponse(
        "Your authenticated email could not be verified.",
        403,
        stage
      );
    }

    // 2. FIND STUDENT REGISTRATION

    stage = "Finding student registration";

    let registration: any = null;

    const {
      data: linkedRegistration,
      error: linkedError,
    } = await admin
      .from("student_registrations")
      .select("*")
      .eq("auth_user_id", user.id)
      .in("status", PERMITTED_STATUSES)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (linkedError) throw linkedError;

    registration = linkedRegistration;

    // Recover by verified email if not already linked.

    if (!registration) {
      const {
        data: emailRegistration,
        error: emailError,
      } = await admin
        .from("student_registrations")
        .select("*")
        .ilike("email", registeredEmail)
        .in("status", PERMITTED_STATUSES)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (emailError) throw emailError;

      registration = emailRegistration;
    }

    if (!registration) {
      return errorResponse(
        "No matching student registration was found.",
        404,
        stage
      );
    }

    if (
      registration.auth_user_id &&
      registration.auth_user_id !== user.id
    ) {
      return errorResponse(
        "This registration belongs to another account.",
        403,
        stage
      );
    }

    if (
      !registration.email ||
      normalizeEmail(registration.email) !== registeredEmail
    ) {
      return errorResponse(
        "Your registration email does not match your authenticated account.",
        403,
        stage
      );
    }

    if (
      ["pending_payment", "failed", "cancelled"].includes(
        String(registration.status).toLowerCase()
      )
    ) {
      return errorResponse(
        "Your payment has not been completed.",
        403,
        stage
      );
    }

    // 3. FIND PAYMENT TRANSACTIONS

    stage = "Checking payment transactions";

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

    if (!transactions?.length) {
      return errorResponse(
        "No payment transaction was found for this registration.",
        402,
        stage
      );
    }

    // 4. VERIFY PAYMENT DIRECTLY WITH PAYSTACK

    stage = "Verifying Paystack payment";

    let verifiedPayment: any = null;
    let selectedTransaction: any = null;

    for (const transaction of transactions) {
      if (!transaction.reference) continue;

      try {
        const verified = await verifyPaystackTransaction(
          transaction.reference
        );

        const expectedAmount = Number(transaction.amount_kobo);
        const actualAmount = Number(verified.amount);

        const valid =
          verified.status === "success" &&
          verified.reference === transaction.reference &&
          Number.isSafeInteger(expectedAmount) &&
          expectedAmount > 0 &&
          actualAmount === expectedAmount &&
          verified.currency?.toUpperCase() ===
            transaction.currency?.toUpperCase();

        if (valid) {
          verifiedPayment = verified;
          selectedTransaction = transaction;
          break;
        }
      } catch (verificationError) {
        console.error(
          "Paystack verification failed:",
          verificationError
        );
      }
    }

    if (!verifiedPayment || !selectedTransaction) {
      return errorResponse(
        "We could not confirm a successful payment. Please contact the academy.",
        402,
        stage
      );
    }

    // 5. CONFIRM PAYMENT RECORD

    stage = "Updating payment confirmation";

    const { error: paymentUpdateError } = await admin
      .from("payment_transactions")
      .update({
        status: "paid",
        paystack_transaction_id: String(verifiedPayment.id),
        paid_at:
          verifiedPayment.paid_at ||
          new Date().toISOString(),
        gateway_response: verifiedPayment,
      })
      .eq("id", selectedTransaction.id)
      .eq("registration_id", registration.id);

    if (paymentUpdateError) throw paymentUpdateError;

    // 6. CHECK EXISTING PROFILE

    stage = "Checking student profile";

    const {
      data: existingProfile,
      error: profileError,
    } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (
      existingProfile &&
      String(existingProfile.role).toLowerCase() !== "student"
    ) {
      return errorResponse(
        "This account is not registered with the student role.",
        403,
        stage
      );
    }

    // Create or repair the profile.
    // Assumes profiles.id references auth.users.id.

    const { error: profileUpsertError } = await admin
      .from("profiles")
      .upsert(
        {
          id: user.id,
          role: "student",
        },
        {
          onConflict: "id",
        }
      );

    if (profileUpsertError) throw profileUpsertError;

    // 7. FIND EXISTING STUDENT RECORD

    stage = "Finding existing student record";

    let student: any = null;

    const {
      data: linkedStudent,
      error: linkedStudentError,
    } = await admin
      .from("students")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (linkedStudentError) throw linkedStudentError;

    student = linkedStudent;

    if (!student) {
      const {
        data: emailStudent,
        error: emailStudentError,
      } = await admin
        .from("students")
        .select("*")
        .ilike("email", registeredEmail)
        .maybeSingle();

      if (emailStudentError) throw emailStudentError;

      student = emailStudent;
    }

    if (
      student?.auth_user_id &&
      student.auth_user_id !== user.id
    ) {
      return errorResponse(
        "Your student record is already linked to another account. Contact the academy administrator.",
        403,
        stage
      );
    }

    if (
      student?.user_id &&
      student.user_id !== user.id
    ) {
      return errorResponse(
        "Your student record contains a conflicting login reference. Contact the academy administrator.",
        409,
        stage
      );
    }

    // 8. CREATE OR REPAIR STUDENT RECORD

    stage = "Linking student record";

    const studentPayload: Record<string, any> = {
      auth_user_id: user.id,
      user_id: user.id,
      email: registeredEmail,
      enrollment_status: "active",
      payment_status: "paid",
      updated_at: new Date().toISOString(),
    };

    if (!student) {
      studentPayload.full_name =
        registration.full_name ||
        authData.user.user_metadata?.full_name ||
        registeredEmail.split("@")[0];

      if (registration.course_id) {
        studentPayload.course_id = registration.course_id;
      }

      if (registration.cohort_id) {
        studentPayload.cohort_id = registration.cohort_id;
      }

      if (registration.cohort) {
        studentPayload.cohort = registration.cohort;
      }

      const { data: newStudent, error: insertStudentError } =
        await admin
          .from("students")
          .insert(studentPayload)
          .select()
          .single();

      if (insertStudentError) throw insertStudentError;

      student = newStudent;
    } else {
      // Preserve existing name, course and cohort.
      const { data: updatedStudent, error: updateStudentError } =
        await admin
          .from("students")
          .update(studentPayload)
          .eq("id", student.id)
          .select()
          .single();

      if (updateStudentError) throw updateStudentError;

      student = updatedStudent;
    }

    // 9. LINK REGISTRATION TO AUTH USER

    stage = "Linking student registration";

    const { error: registrationLinkError } = await admin
      .from("student_registrations")
      .update({
        auth_user_id: user.id,
      })
      .eq("id", registration.id);

    if (registrationLinkError) throw registrationLinkError;

    // 10. COMPLETE ACTIVATION

    stage = "Completing student activation";

    const { error: activationError } = await admin
      .from("student_registrations")
      .update({
        status: "active",
        activated_at: new Date().toISOString(),
        last_error: null,
        auth_user_id: user.id,
      })
      .eq("id", registration.id);

    if (activationError) throw activationError;

    // 11. RETURN SUCCESS

    console.log(
      "MEDCRAFT STUDENT ACTIVATED:",
      {
        email: registeredEmail,
        authUserId: user.id,
        studentId: student.id,
      }
    );

    return NextResponse.json({
      success: true,
      message:
        "Your MedCraft student account has been successfully activated.",
      student: {
        id: student.id,
        full_name: student.full_name,
        email: student.email,
        course_id: student.course_id,
        cohort: student.cohort,
        cohort_id: student.cohort_id,
        enrollment_status: student.enrollment_status,
      },
      dashboard: "/student/dashboard",
    });

  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message
        : "Unknown activation error.";

    console.error(
      `MEDCRAFT ACTIVATION FAILED [${stage}]:`,
      reason
    );

    return errorResponse(
      "Account activation could not be completed. Please try again or contact the academy administrator.",
      500,
      stage
    );
  }
}
