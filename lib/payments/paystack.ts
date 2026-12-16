
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createAcademyTransporter } from "@/lib/email/sendAcademyEmail";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import {
  GraduationCap,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CreditCard,
} from "lucide-react";
// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// PAYSTACK PAYMENT AND STUDENT ACCOUNT SERVICE
// =====================================================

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
  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (!value) {
    throw new Error("NEXT_PUBLIC_SITE_URL is missing. Set it to the public HTTPS website address in the server environment.");
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be a complete URL, for example https://your-domain.com.");
  }

  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }

  return parsed.toString().replace(/\/$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// =====================================================
// FIND EXISTING SUPABASE ACCOUNT
// =====================================================

async function findAuthUserByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string
) {
  const normalizedEmail = email.trim().toLowerCase();

  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) {
      throw new Error(
        `Unable to check existing student account: ${error.message}`
      );
    }

    const existingUser = data.users.find(
      (user: any) =>
        user.email?.toLowerCase() === normalizedEmail
    );

    if (existingUser) {
      return existingUser;
    }

    if (data.users.length < 1000) {
      break;
    }
  }

  return null;
}

// =====================================================
// VERIFY PAYSTACK TRANSACTION
// =====================================================

export async function verifyPaystackTransaction(
  reference: string
) {
  const secret = process.env.PAYSTACK_SECRET_KEY;

  if (!secret) {
    throw new Error("PAYSTACK_SECRET_KEY is missing.");
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || !result.status || !result.data) {
    throw new Error(
      result.message || "Paystack transaction verification failed."
    );
  }

  return result.data;
}

async function readResponse(response: Response) {
  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.error ||
      result?.message ||
      `Request failed with status ${response.status}.`
    );
  }

  return result;
}

// =====================================================
// GENERATE ACCOUNT ACTIVATION LINK
// =====================================================

async function generateStudentAccountLink(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  studentName: string
) {
  const existingUser = await findAuthUserByEmail(
    admin,
    email
  );

  let hashedToken: string | undefined;
  let authUserId: string | undefined;
  let linkType: "invite" | "recovery";

  // FIRST-TIME ACCOUNT INVITATION

  if (!existingUser) {
    const { data, error } =
      await admin.auth.admin.generateLink({
        type: "invite",
        email,
        options: {
          data: {
            full_name: studentName,
            role: "student",
          },
        },
      });

    if (error || !data) {
      throw new Error(
        `Student invitation generation failed: ${
          error?.message || "No response returned."
        }`
      );
    }

    hashedToken = data.properties?.hashed_token;
    authUserId = data.user?.id;
    linkType = "invite";

  } else {
    // EXISTING ACCOUNT RECOVERY
    // Reuse the same account instead of creating duplicates.

    const { data, error } =
      await admin.auth.admin.generateLink({
        type: "recovery",
        email,
      });

    if (error || !data) {
      throw new Error(
        `Student account recovery link generation failed: ${
          error?.message || "No response returned."
        }`
      );
    }

    hashedToken = data.properties?.hashed_token;
    authUserId = data.user?.id;
    linkType = "recovery";
  }

  if (!hashedToken || !authUserId) {
    throw new Error(
      "Supabase did not return a valid activation token."
    );
  }

  // BUILD MEDCRAFT CALLBACK URL

  const callbackUrl = new URL(
    "/auth/callback",
    getSiteUrl()
  );

  callbackUrl.searchParams.set(
    "token_hash",
    hashedToken
  );

  callbackUrl.searchParams.set(
    "type",
    linkType
  );

  callbackUrl.searchParams.set(
    "next",
    "/student/set-password"
  );

  return {
    authUserId,
    actionUrl: callbackUrl.toString(),
    linkType,
  };
}

// =====================================================
// SEND BRANDED MEDCRAFT STUDENT EMAIL
// =====================================================

async function sendStudentInvitationEmail(
  email: string,
  studentName: string,
  programmeName: string,
  actionUrl: string,
  reference: string
) {
  const smtpUser = process.env.SMTP_USER;

  if (!smtpUser) {
    throw new Error("SMTP_USER is not configured.");
  }

  const from =
    process.env.SMTP_FROM ||
    `"MedCraft Telehealth Academy" <${smtpUser}>`;

  const subject =
    "Payment Confirmed – Welcome to MedCraft Telehealth Academy";

  const safeName = escapeHtml(studentName);
  const safeProgramme = escapeHtml(programmeName);
  const safeReference = escapeHtml(reference);
  const safeUrl = escapeHtml(actionUrl);

  const transporter = createAcademyTransporter();

  try {
    // VERIFY EMAIL CONNECTION

    await transporter.verify();

    console.log(
      "MedCraft: SMTP connection verified."
    );

    // LOAD OFFICIAL MEDCRAFT LOGO

    const logoPath = join(
      process.cwd(),
      "public",
      "images",
      "medcraft-logo.png"
    );

    let logoAttachment:
      | {
          filename: string;
          content: Buffer;
          cid: string;
          contentType: string;
          contentDisposition: "inline";
        }
      | null = null;

    try {
      const logo = await readFile(logoPath);

      logoAttachment = {
        filename: "medcraft-logo.png",
        content: logo,
        cid: "medcraft-logo",
        contentType: "image/png",
        contentDisposition: "inline",
      };

      console.log(
        "MedCraft official logo loaded successfully."
      );

    } catch (logoError) {
      // Continue sending the email if the logo file is missing.
      // A warning will be recorded in the server logs.

      console.error(
        "MedCraft logo missing. Email will be sent without the logo:",
        logoError
      );
    }
type Offering = {
  id: string;
  programme_name: string;
  cohort_id: string;
  cohort_name: string;
  amount_kobo: number;
  currency: "NGN";
};
    // BUILD EMAIL ATTACHMENTS

    const attachments = logoAttachment
      ? [logoAttachment]
      : [];

    // SEND EMAIL

    const info = await transporter.sendMail({
      from,
      to: email,
      subject,
      attachments,

      // PLAIN TEXT VERSION

      text: `
Your payment has been successfully confirmed by us.

Welcome to MedCraft Telehealth Academy.

Hello ${studentName},

Your payment has been successfully confirmed.

Programme: ${programmeName}

Payment Reference: ${reference}

Your student account has been created.

To complete your account creation, click the secure link below and create your own password:

${actionUrl}

After creating your password, log in using the same email address you used during registration and your new password.

Thank you for choosing MedCraft Telehealth Academy.

MedCraft Telehealth Academy
Bridging Skills to Virtual Healthcare.
      `.trim(),

      // HTML EMAIL WITH EMBEDDED LOGO

      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to MedCraft Telehealth Academy</title>
</head>

<body style="margin:0;padding:30px 15px;background:#F7FAFC;font-family:Arial,Helvetica,sans-serif;color:#253047;">

  <div style="max-width:600px;margin:auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;overflow:hidden;">

    <!-- OFFICIAL MEDCRAFT LOGO -->

    <div style="padding:32px 20px;text-align:center;background:#FFFFFF;border-bottom:1px solid #E5E7EB;">

      ${
        logoAttachment
          ? `
      <img
        src="cid:medcraft-logo"
        alt="MedCraft Telehealth Academy"
        width="210"
        style="display:block;width:210px;max-width:85%;height:auto;margin:0 auto;"
      >
      `
          : `
      <h1 style="margin:0;color:#082C8B;font-size:27px;font-weight:bold;">
        MEDCRAFT
      </h1>
      <p style="margin:8px 0 0;color:#12B6AE;font-size:12px;font-weight:bold;letter-spacing:2px;">
        TELEHEALTH ACADEMY
      </p>
      `
      }

    </div>

    <!-- HEADER -->

    <div style="background:#082C8B;padding:25px 20px;text-align:center;">

      <h1 style="margin:0;color:#FFFFFF;font-size:24px;">
        Welcome to MedCraft!
      </h1>

      <p style="margin:10px 0 0;color:#B8F1EA;font-size:13px;">
        Bridging Skills to Virtual Healthcare
      </p>

    </div>

    <!-- MAIN CONTENT -->

    <div style="padding:35px 28px;">

      <h2 style="margin:0 0 18px;color:#082C8B;font-size:22px;">
        Payment Successful!
      </h2>

      <p style="font-size:15px;line-height:1.8;">
        Hello <strong>${safeName}</strong>,
      </p>

      <p style="font-size:15px;line-height:1.8;">
        Your payment has been successfully confirmed by us.
        Welcome to MedCraft Telehealth Academy!
      </p>

      <!-- PROGRAMME DETAILS -->

      <div style="background:#F0F9F8;border-radius:12px;padding:20px;margin:25px 0;">

        <p style="margin:0 0 8px;color:#64748B;font-size:12px;font-weight:bold;">
          YOUR REGISTERED PROGRAMME
        </p>

        <p style="margin:0;color:#082C8B;font-size:16px;font-weight:bold;">
          ${safeProgramme}
        </p>

        <p style="margin:14px 0 0;color:#64748B;font-size:12px;">
          Payment Reference: ${safeReference}
        </p>

      </div>

      <!-- ACCOUNT ACTIVATION -->

      <h3 style="color:#082C8B;font-size:19px;">
        Complete Your Student Account Creation
      </h3>

      <p style="font-size:14px;line-height:1.8;">
        Your student account has been created successfully.
        The next step is to create your own password to activate
        your student portal access.
      </p>

      <!-- ACTIVATION BUTTON -->

      <div style="text-align:center;margin:32px 0;">

        <a
          href="${safeUrl}"
          style="display:inline-block;background:#082C8B;color:#FFFFFF;text-decoration:none;padding:17px 30px;border-radius:10px;font-size:14px;font-weight:bold;"
        >
          CREATE MY STUDENT PASSWORD
        </a>

      </div>

      <p style="font-size:14px;line-height:1.8;color:#475569;">
        After creating your password, log in using the
        same email address you used during registration
        and your newly created password.
      </p>

      <!-- SECURITY NOTICE -->

      <div style="background:#FFF8E8;border:1px solid #F4DEA5;border-radius:10px;padding:16px;margin-top:25px;">

        <p style="margin:0;color:#8A5A00;font-size:12px;line-height:1.7;">
          <strong>Important:</strong>
          Keep your account activation link private.
          Do not share it with anyone.
        </p>

      </div>

      <p style="margin-top:28px;font-size:14px;line-height:1.7;">
        Thank you for choosing MedCraft Telehealth Academy.
        We look forward to having you on board.
      </p>

      <p style="font-size:14px;color:#082C8B;font-weight:bold;">
        MedCraft Telehealth Academy
      </p>

    </div>

    <!-- FOOTER -->

    <div style="background:#F7FAFC;border-top:1px solid #E5E7EB;padding:23px;text-align:center;">

      <p style="margin:0;color:#082C8B;font-size:13px;font-weight:bold;">
        MEDCRAFT TELEHEALTH ACADEMY
      </p>

      <p style="margin:8px 0 0;color:#64748B;font-size:12px;">
        Bridging Skills to Virtual Healthcare
      </p>

      <p style="margin:12px 0 0;color:#94A3B8;font-size:11px;">
        Official Student Account Notification
      </p>

    </div>

  </div>

</body>
</html>
      `,
    });

    // VERIFY THAT SMTP ACCEPTED THE EMAIL

    if (
      !info.accepted ||
      info.accepted.length === 0
    ) {
      throw new Error(
        "The email server did not accept the student email."
      );
    }

    console.log(
      `MedCraft: Activation email accepted for ${email}.`
    );

    console.log(
      "MedCraft email message ID:",
      info.messageId
    );

  } catch (error) {
    console.error(
      "MedCraft student email delivery error:",
      error
    );

    throw new Error(
      error instanceof Error
        ? error.message
        : "Unable to send the student activation email."
    );

  } finally {
    transporter.close();
  }
}

// =====================================================
// REGISTRATION PROCESSING COORDINATION
// =====================================================

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForOtherActivationAttempt(admin: ReturnType<typeof createAdminClient>, registrationId: string) {
  const deadline = Date.now() + 5_000;
  let latest: any = null;

  while (Date.now() < deadline) {
    await sleep(500);
    const { data, error } = await admin
      .from("student_registrations")
      .select("id, status, auth_user_id, invitation_sent_at, processing_started_at, last_error")
      .eq("id", registrationId)
      .maybeSingle();

    if (error) throw error;
    latest = data;

    if (!latest || latest.status !== "processing") break;
  }

  return latest;
}

// =====================================================
// FINALIZE SUCCESSFUL PAYMENT AND CREATE ACCOUNT
// =====================================================

export async function finalizePaidRegistration(
  reference: string,
  options: { forceResend?: boolean } = {}
) {
  const admin = createAdminClient();

  let stage = "Loading payment record";

  let claimed: any = null;
  let authUserId: string | null = null;

  try {
    // 1. FIND PAYMENT RECORD

    const {
      data: payment,
      error: paymentError,
    } = await admin
      .from("payment_transactions")
      .select("*")
      .eq("reference", reference)
      .maybeSingle();

    if (paymentError) throw paymentError;

    if (!payment) {
      throw new Error("Payment reference was not found.");
    }

    // 2. VERIFY TRANSACTION WITH PAYSTACK

    stage = "Verifying payment";

    const verified =
      await verifyPaystackTransaction(reference);

    if (
      verified.status !== "success" ||
      verified.reference !== reference ||
      Number(verified.amount) !== Number(payment.amount_kobo) ||
      verified.currency !== payment.currency
    ) {
      throw new Error(
        "Payment amount, currency or transaction status does not match."
      );
    }

    // 3. FIND STUDENT REGISTRATION

    stage = "Loading student registration";

    let {
      data: registration,
      error: registrationError,
    } = await admin
      .from("student_registrations")
      .select("*")
      .eq("id", payment.registration_id)
      .single();

    if (registrationError || !registration) {
      throw new Error("Student registration was not found.");
    }

    // 4. CONFIRM CUSTOMER EMAIL

    if (
      verified.customer?.email &&
      verified.customer.email.toLowerCase() !==
        registration.email.toLowerCase()
    ) {
      throw new Error(
        "The payment email does not match the student registration email."
      );
    }

    // 5. SAVE VERIFIED PAYMENT

    stage = "Recording confirmed payment";

    const paidAt =
      verified.paid_at || new Date().toISOString();

    const { error: updatePaymentError } =
      await admin
        .from("payment_transactions")
        .update({
          status: "paid",
          paystack_transaction_id: String(verified.id),
          paid_at: paidAt,
          gateway_response: verified,
        })
        .eq("id", payment.id);

    if (updatePaymentError) throw updatePaymentError;

    // 6. PREVENT DUPLICATES, BUT LET THE STUDENT REQUEST A TRUE RESEND.
    if (registration.status === "active") {
      return {
        success: true,
        paymentConfirmed: true,
        invitationSent: true,
        accountActive: true,
        alreadyProcessed: true,
        email: registration.email,
        message: "Your MedCraft student account is already active. You can sign in using your password.",
      };
    }

    if (registration.status === "invitation_sent" && !options.forceResend) {
      return {
        success: true,
        paymentConfirmed: true,
        invitationSent: true,
        alreadyProcessed: true,
        email: registration.email,
        message: "The activation email was accepted by the email server. Check your inbox and spam folder, or use Send Activation Link Again if it did not arrive.",
      };
    }

    // The browser callback and Paystack webhook may call this function at
    // almost the same time. Wait for the other attempt to finish instead of
    // immediately reporting a false email failure to the student.
    if (registration.status === "processing") {
      const startedAt = registration.processing_started_at
        ? new Date(registration.processing_started_at).getTime()
        : NaN;
      const staleBefore = Date.now() - 3 * 60 * 1000;

      if (Number.isFinite(startedAt) && startedAt < staleBefore) {
        const { error: recoverError } = await admin
          .from("student_registrations")
          .update({
            status: "activation_pending",
            processing_started_at: null,
            last_error: "A previous activation attempt did not finish. The invitation is ready to retry.",
          })
          .eq("id", registration.id)
          .eq("status", "processing")
          .lt("processing_started_at", new Date(staleBefore).toISOString());

        if (recoverError) throw recoverError;

        const { data: refreshed, error: refreshError } = await admin
          .from("student_registrations")
          .select("*")
          .eq("id", registration.id)
          .single();
        if (refreshError) throw refreshError;
        registration = refreshed;

        if (registration.status === "invitation_sent" || registration.status === "active") {
          return {
            success: true,
            paymentConfirmed: true,
            invitationSent: true,
            accountActive: registration.status === "active",
            alreadyProcessed: true,
            email: registration.email,
            message: "Your activation email has already been processed. Check your inbox and spam folder.",
          };
        }
      } else {
        const otherAttempt = await waitForOtherActivationAttempt(admin, registration.id);

        if (otherAttempt?.status === "invitation_sent" || otherAttempt?.status === "active") {
          return {
            success: true,
            paymentConfirmed: true,
            invitationSent: true,
            accountActive: otherAttempt.status === "active",
            alreadyProcessed: true,
            email: registration.email,
            message: "Your activation email has been processed. Check your inbox and spam folder.",
          };
        }

        if (otherAttempt?.status === "activation_pending" || otherAttempt?.status === "paid") {
          registration = { ...registration, ...otherAttempt };
        } else if (otherAttempt?.status === "processing") {
          return {
            success: true,
            paymentConfirmed: true,
            invitationSent: false,
            activationPending: true,
            activationError: "Another activation attempt is still running. Wait about one minute, then use Send Activation Link Again.",
            email: registration.email,
            message: "Payment confirmed. Student account setup is still being processed.",
          };
        }
      }
    }

    // A click on Send Activation Link Again deliberately creates a fresh
    // invite/recovery token and sends another message when the prior message
    // was not delivered to the student's inbox.
    if (registration.status === "invitation_sent" && options.forceResend) {
      const { error: reopenError } = await admin
        .from("student_registrations")
        .update({ status: "activation_pending", invitation_sent_at: null, last_error: null })
        .eq("id", registration.id)
        .eq("status", "invitation_sent");
      if (reopenError) throw reopenError;
      registration = { ...registration, status: "activation_pending" };
    }

    // 7. MARK REGISTRATION AS PAID

    if (
      ["pending_payment", "failed"].includes(
        registration.status
      )
    ) {
      const { error } = await admin
        .from("student_registrations")
        .update({
          status: "paid",
          paid_at: paidAt,
        })
        .eq("id", registration.id)
        .in("status", ["pending_payment", "failed"]);

      if (error) throw error;
    }

    // 8. CLAIM REGISTRATION

    stage = "Preparing student account";

    const {
      data: claimedRegistration,
      error: claimError,
    } = await admin
      .from("student_registrations")
      .update({
        status: "processing",
        processing_started_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", registration.id)
      .in("status", ["paid", "activation_pending"])
      .select()
      .maybeSingle();

    if (claimError) throw claimError;

    if (!claimedRegistration) {
      return {
        success: true,
        paymentConfirmed: true,
        invitationSent: false,
        activationPending: true,
        message:
          "Payment confirmed. Student account processing is already underway.",
      };
    }

    claimed = claimedRegistration;
    authUserId = claimed.auth_user_id || null;

    // 9. CREATE OR REUSE STUDENT ACCOUNT

    stage = "Generating student activation link";

    const accountLink =
      await generateStudentAccountLink(
        admin,
        claimed.email,
        claimed.full_name
      );

    authUserId = accountLink.authUserId;

    // 10. SAVE AUTH USER ID

    stage = "Saving student account details";

    const { error: saveUserError } =
      await admin
        .from("student_registrations")
        .update({
          auth_user_id: authUserId,
        })
        .eq("id", claimed.id);

    if (saveUserError) throw saveUserError;

    // 11. CREATE STUDENT PROFILE

    stage = "Creating student profile";

    const { error: profileError } =
      await admin
        .from("profiles")
        .upsert(
          {
            id: authUserId,
            full_name: claimed.full_name,
            email: claimed.email,
            programme: claimed.programme_name,
            cohort_id: claimed.cohort_id,
            role: "student",
            payment_status: "paid",
            enrollment_status: "active",
          },
          {
            onConflict: "id",
          }
        );

    if (profileError) throw profileError;

    // 12. SEND BRANDED EMAIL WITH MEDCRAFT LOGO

    stage = "Sending MedCraft student activation email";

    await sendStudentInvitationEmail(
      claimed.email,
      claimed.full_name,
      claimed.programme_name,
      accountLink.actionUrl,
      reference
    );

    // 13. MARK INVITATION AS SENT

    stage = "Completing student invitation";

    const { error: completedError } =
      await admin
        .from("student_registrations")
        .update({
          status: "invitation_sent",
          auth_user_id: authUserId,
          invitation_sent_at: new Date().toISOString(),
          processing_started_at: null,
          last_error: null,
        })
        .eq("id", claimed.id);

    if (completedError) throw completedError;

    console.log(
      `MedCraft: Payment and account invitation completed for ${claimed.email}.`
    );

    return {
      success: true,
      paymentConfirmed: true,
      invitationSent: true,
      email: claimed.email,
      message:
        "Your payment has been successfully confirmed by us. Welcome to MedCraft Telehealth Academy. Check your email for your account activation link.",
    };

  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message
        : "Unknown account activation error.";

    console.error(
      `MedCraft activation failed at [${stage}]:`,
      reason
    );

    // PAYMENT IS NEVER CANCELLED BECAUSE OF EMAIL FAILURE.

    if (claimed?.id) {
      try {
        await admin
          .from("student_registrations")
          .update({
            status: "activation_pending",
            auth_user_id: authUserId || claimed.auth_user_id || null,
            processing_started_at: null,
            last_error: `${stage}: ${reason}`,
          })
          .eq("id", claimed.id);

      } catch (saveError) {
        console.error(
          "Unable to save activation error:",
          saveError
        );
      }
    }

    return {
      success: true,
      paymentConfirmed: true,
      invitationSent: false,
      activationPending: true,
      activationError: `${stage}: ${reason}`,
      email: claimed?.email,
      message:
        "Your payment is confirmed, but MedCraft could not confirm that the activation email was sent. Use Send Activation Link Again after checking the delivery settings, or contact the academy. Your payment has not been lost.",
    };
  }
}
