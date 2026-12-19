
import "server-only";

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { verifyPaystackTransaction } from "@/lib/payments/paystack";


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

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

export async function POST() {
  let stage = "Starting activation";

  try {
    // 1. Authenticate student

    stage = "Authenticating student";

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.email) {
      return jsonError("Please sign in first.", 401);
    }

    const userId = user.id;
    const email = user.email.trim().toLowerCase();

    const admin = createAdminClient();

    // 2. Verify Auth account

    stage = "Verifying Auth account";

    const { data: authData, error: authLookupError } =
      await admin.auth.admin.getUserById(userId);

    if (authLookupError || !authData.user) {
      return jsonError("Unable to verify your account.", 401);
    }

    if (authData.user.email?.trim().toLowerCase() !== email) {
      return jsonError("Authenticated email verification failed.", 403);
    }

    // 3. Find registration

    stage = "Finding student registration";

    const { data: registrations, error: registrationError } =
      await admin
        .from("student_registrations")
        .select("*")
        .eq("email", email)
        .order("created_at", { ascending: false })
        .limit(10);

    if (registrationError) throw registrationError;

    if (!registrations?.length) {
      return jsonError("No registration was found for your email.", 404);
    }

    const registration = registrations.find(
      (item) =>
        !item.auth_user_id || item.auth_user_id === userId
    );

    if (!registration) {
      return jsonError(
        "Your registration is linked to another account.",
        409
      );
    }

    if (
      registration.status === "failed" ||
      registration.status === "pending_payment"
    ) {
      return jsonError(
        "Your registration does not have a completed payment.",
        403
      );
    }

    if (
      registration.auth_user_id &&
      registration.auth_user_id !== userId
    ) {
      return jsonError(
        "Registration account mismatch.",
        409
      );
    }

    // 4. Find payment transaction

    stage = "Checking payment transaction";

    const { data: transactions, error: transactionError } =
      await admin
        .from("payment_transactions")
        .select("*")
        .eq("registration_id", registration.id)
        .order("created_at", { ascending: false })
        .limit(10);

    if (transactionError) throw transactionError;

    if (!transactions?.length) {
      return jsonError("No payment transaction was found.", 402);
    }

    // 5. Verify payment directly with Paystack

    stage = "Verifying Paystack payment";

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
          Number(verified.amount) ===
            Number(registration.amount_kobo) &&
          verified.currency?.toUpperCase() ===
            transaction.currency?.toUpperCase() &&
          verified.currency?.toUpperCase() ===
            registration.currency?.toUpperCase();

        if (valid) {
          verifiedPayment = verified;
          selectedTransaction = transaction;
          break;
        }
      } catch (error) {
        console.error("Paystack verification error:", error);
      }
    }

    if (!verifiedPayment || !selectedTransaction) {
      return jsonError(
        "Payment could not be verified. Please contact the academy.",
        402
      );
    }

    // 6. Check existing profile

    stage = "Checking student profile";

    const { data: existingProfile, error: profileError } =
      await admin
        .from("profiles")
        .select("id, role")
        .eq("id", userId)
        .maybeSingle();

    if (profileError) throw profileError;

    if (
      existingProfile &&
      existingProfile.role?.toLowerCase() !== "student"
    ) {
      return jsonError(
        "This account is not registered as a student.",
        403
      );
    }

    // 7. Find existing student record

    stage = "Finding existing student record";

    const { data: studentMatches, error: studentLookupError } =
      await admin
        .from("students")
        .select("*")
        .or(
          `auth_user_id.eq.${userId},user_id.eq.${userId},email.eq.${email}`
        )
        .limit(10);

    if (studentLookupError) throw studentLookupError;

    const matches = studentMatches || [];

    // Never attach another person's student record.
    const conflictingRecord = matches.find(
      (student) =>
        (student.auth_user_id &&
          student.auth_user_id !== userId) ||
        (student.user_id && student.user_id !== userId) ||
        student.email?.trim().toLowerCase() !== email
    );

    if (conflictingRecord) {
      return jsonError(
        "A student record has conflicting account information. Please contact the academy administrator.",
        409
      );
    }

    const studentIds = new Set(matches.map((item) => item.id));

    if (studentIds.size > 1) {
      return jsonError(
        "Multiple student records require administrator review.",
        409
      );
    }

    const existingStudent = matches[0] || null;

    // 8. Save verified payment

    stage = "Updating verified payment";

    const { error: paymentUpdateError } = await admin
      .from("payment_transactions")
      .update({
        status: "paid",
        paystack_transaction_id: String(verifiedPayment.id),
        paid_at: verifiedPayment.paid_at || new Date().toISOString(),
        gateway_response: verifiedPayment,
        updated_at: new Date().toISOString(),
      })
      .eq("id", selectedTransaction.id);

    if (paymentUpdateError) throw paymentUpdateError;

    // 9. Create or repair student record

    stage = "Creating or repairing student record";

    const studentPayload = {
      full_name:
        registration.full_name ||
        existingStudent?.full_name ||
        email,
      email,
      phone: registration.phone || existingStudent?.phone || null,
      auth_user_id: userId,
      user_id: userId,
      cohort_id:
        registration.cohort_id ||
        existingStudent?.cohort_id ||
        null,
      cohort: existingStudent?.cohort || null,
      course_id: existingStudent?.course_id || null,
      enrollment_status: "active",
      payment_status: "paid",
      enrollment_date:
        existingStudent?.enrollment_date ||
        new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let studentId: string;

    if (existingStudent) {
      const { data: updatedStudent, error: updateStudentError } =
        await admin
          .from("students")
          .update(studentPayload)
          .eq("id", existingStudent.id)
          .select("id")
          .single();

      if (updateStudentError) throw updateStudentError;

      studentId = updatedStudent.id;
    } else {
      const { data: newStudent, error: createStudentError } =
        await admin
          .from("students")
          .insert(studentPayload)
          .select("id")
          .single();

      if (createStudentError) throw createStudentError;

      studentId = newStudent.id;
    }

    // 10. Create or update profile

    stage = "Updating student profile";

    const { error: profileUpsertError } = await admin
      .from("profiles")
      .upsert(
        {
          id: userId,
          full_name: studentPayload.full_name,
          email,
          role: "student",
          phone: studentPayload.phone,
          programme:
            registration.programme_name || null,
          cohort_id: studentPayload.cohort_id,
          payment_status: "paid",
          enrollment_status: "active",
        },
        { onConflict: "id" }
      );

    if (profileUpsertError) throw profileUpsertError;

    // 11. Link and activate registration

    stage = "Activating registration";

    const { error: activationError } = await admin
      .from("student_registrations")
      .update({
        auth_user_id: userId,
        status: "active",
        paid_at:
          registration.paid_at ||
          verifiedPayment.paid_at ||
          new Date().toISOString(),
        activated_at: new Date().toISOString(),
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", registration.id);

    if (activationError) throw activationError;

    console.log("MEDCRAFT STUDENT ACTIVATED:", {
      userId,
      studentId,
      registrationId: registration.id,
    });

    return NextResponse.json({
      success: true,
      message: "Your student account has been activated successfully.",
      student_id: studentId,
      email,
      dashboard: "/student/dashboard",
    });

  } catch (error) {
    console.error(
      `MEDCRAFT ACTIVATION ERROR [${stage}]:`,
      error
    );

    return NextResponse.json(
      {
        success: false,
        stage,
        error:
          error instanceof Error
            ? error.message
            : "An unexpected activation error occurred.",
      },
      { status: 500 }
    );
  }
}
