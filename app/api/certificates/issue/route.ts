
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { generateCertificate } from "@/lib/certificates/generateCertificate";
import { sendCertificateIssuedEmail } from "@/lib/email/sendCertificateEmail";

export async function POST() {
  let uploadedPath: string | null = null;

  const adminSupabase = (() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      throw new Error("Supabase server configuration is missing.");
    }

    return createSupabaseAdmin(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  });

  try {
    // 1. AUTHENTICATE STUDENT

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be signed in to request a certificate." },
        { status: 401 }
      );
    }

    const admin = adminSupabase();

    // 2. RETRIEVE STUDENT PROFILE

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select(
        "id, full_name, programme, cohort_id, payment_status, enrollment_status"
      )
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Student profile could not be found." },
        { status: 404 }
      );
    }

    if (!profile.full_name?.trim() || !profile.programme?.trim()) {
      return NextResponse.json(
        { error: "Your name or programme is missing." },
        { status: 400 }
      );
    }

    // 3. CHECK ENROLMENT AND PAYMENT

    if (profile.enrollment_status?.toLowerCase() !== "active") {
      return NextResponse.json(
        { error: "Your enrolment must be active before certification." },
        { status: 403 }
      );
    }

    if (profile.payment_status?.toLowerCase() !== "paid") {
      return NextResponse.json(
        { error: "Completed programme payment is required." },
        { status: 403 }
      );
    }

    // 4. RETRIEVE LATEST EXAMINATION RESULT

    const { data: exam, error: examError } = await admin
      .from("exam_results")
      .select(
        "id, programme_name, score, total_marks, pass_mark, passed, submitted_at"
      )
      .eq("student_id", user.id)
      .eq("programme_name", profile.programme)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (examError) {
      console.error("Exam lookup error:", examError);

      return NextResponse.json(
        { error: "Unable to retrieve your examination result." },
        { status: 500 }
      );
    }

    if (!exam) {
      return NextResponse.json(
        { error: "No examination result was found." },
        { status: 403 }
      );
    }

    const score = Number(exam.score);
    const passMark = Number(exam.pass_mark);
    const totalMarks = Number(exam.total_marks);

    if (
      !Number.isFinite(score) ||
      !Number.isFinite(passMark) ||
      !Number.isFinite(totalMarks) ||
      totalMarks <= 0 ||
      score < 0 ||
      score > totalMarks ||
      passMark < 0 ||
      passMark > totalMarks
    ) {
      return NextResponse.json(
        { error: "Your examination record contains invalid scores." },
        { status: 400 }
      );
    }

    if (exam.passed !== true || score < passMark) {
      return NextResponse.json(
        {
          error:
            "You must pass the certification examination before receiving a certificate.",
        },
        { status: 403 }
      );
    }

    // 5. CHECK FOR EXISTING ACTIVE CERTIFICATE

    const { data: existingCertificate, error: duplicateError } =
      await admin
        .from("certificates")
        .select("id, certificate_id, certificate_url")
        .eq("student_id", user.id)
        .eq("programme_name", profile.programme)
        .eq("status", "issued")
        .limit(1)
        .maybeSingle();

    if (duplicateError) {
      console.error("Certificate lookup error:", duplicateError);

      return NextResponse.json(
        { error: "Unable to check existing certificates." },
        { status: 500 }
      );
    }

    if (existingCertificate) {
      return NextResponse.json({
        success: true,
        alreadyIssued: true,
        emailSent: false,
        message: "A certificate has already been issued for this programme.",
        certificate: existingCertificate,
      });
    }

    // 6. RETRIEVE COHORT

    let cohortName: string | null = null;

    if (profile.cohort_id) {
      const { data: cohort, error: cohortError } = await admin
        .from("cohorts")
        .select("name")
        .eq("id", profile.cohort_id)
        .maybeSingle();

      if (cohortError) {
        return NextResponse.json(
          { error: "Unable to retrieve your cohort information." },
          { status: 500 }
        );
      }

      cohortName = cohort?.name ?? null;
    }

    // 7. GENERATE OFFICIAL IDENTIFIERS

    const now = new Date();
    const issueDate = now.toISOString().slice(0, 10);

    const certificateId =
      `MCTA-${now.getFullYear()}-${randomUUID()
        .replace(/-/g, "")
        .slice(0, 12)
        .toUpperCase()}`;

    const verificationToken = randomUUID();

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000"
    ).replace(/\/$/, "");

    const verificationUrl =
      `${siteUrl}/verify-certificate/` +
      encodeURIComponent(verificationToken);

    // 8. GENERATE OFFICIAL PDF

    const pdfBuffer = await generateCertificate({
      studentName: profile.full_name,
      programmeName: profile.programme,
      certificateId,
      issueDate,
      cohortName,
      verificationUrl,
    });

    // 9. UPLOAD PDF TO PRIVATE STORAGE

    const storagePath =
      `${user.id}/${certificateId}-${randomUUID().slice(0, 8)}.pdf`;

    const { error: uploadError } = await admin.storage
      .from("certificates")
      .upload(storagePath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: false,
        cacheControl: "0",
      });

    if (uploadError) {
      console.error("Certificate upload error:", uploadError);

      return NextResponse.json(
        { error: "Certificate PDF could not be uploaded." },
        { status: 500 }
      );
    }

    uploadedPath = storagePath;

    // 10. SAVE CERTIFICATE RECORD

    const { data: savedCertificate, error: saveError } =
      await admin
        .from("certificates")
        .insert({
          student_id: user.id,
          student_name: profile.full_name,
          programme_name: profile.programme,
          cohort_name: cohortName,
          certificate_id: certificateId,
          verification_token: verificationToken,
          issue_date: issueDate,
          exam_score: score,
          pass_mark: passMark,
          certificate_url: storagePath,
          status: "issued",
        })
        .select()
        .single();

    if (saveError) {
      console.error("Certificate database error:", saveError);
      throw saveError;
    }

    uploadedPath = null;

    // 11. SEND EMAIL NOTIFICATION

    let emailSent = false;
    let emailWarning: string | null = null;

    try {
      if (!user.email) {
        throw new Error(
          "No email address is associated with your account."
        );
      }

      const emailResult = await sendCertificateIssuedEmail({
        recipientEmail: user.email,
        studentName: profile.full_name,
        programmeName: profile.programme,
        cohortName,
        certificateId,
        issueDate,
        verificationUrl,
        dashboardUrl: `${siteUrl}/student/certificates`,
      });

      emailSent = true;

      console.log(
        "Student certificate notification sent:",
        emailResult.messageId
      );

    } catch (emailError) {
      console.error(
        "Certificate notification error:",
        emailError
      );

      emailWarning =
        emailError instanceof Error
          ? emailError.message
          : "Email notification could not be sent.";
    }

    // 12. RETURN ISSUANCE RESULT

    return NextResponse.json({
      success: true,
      message: emailSent
        ? "Certificate issued successfully. An email notification has been sent."
        : "Certificate issued successfully, but email notification could not be sent.",
      emailSent,
      emailWarning,
      certificate: savedCertificate,
    });

  } catch (error) {
    // Clean up PDF if the database save failed.

    if (uploadedPath) {
      try {
        const admin = adminSupabase();

        await admin.storage
          .from("certificates")
          .remove([uploadedPath]);
      } catch (cleanupError) {
        console.error(
          "Certificate cleanup error:",
          cleanupError
        );
      }
    }

    console.error("Certificate issuance error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while issuing the certificate.",
      },
      { status: 500 }
    );
  }
}
