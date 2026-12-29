
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { generateCertificate } from "@/lib/certificates/generateCertificate";
import { sendCertificateIssuedEmail } from "@/lib/email/sendCertificateEmail";

// =====================================================
// SUPABASE ADMIN CLIENT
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

type AdminClient = ReturnType<typeof createAdminClient>;

// =====================================================
// ADMIN AUTHORIZATION
// =====================================================

async function authorizeAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      response: NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile ||
    !["admin", "super_admin"].includes(
      String(profile.role).toLowerCase()
    )
  ) {
    return {
      response: NextResponse.json(
        { error: "Administrator access is required." },
        { status: 403 }
      ),
    };
  }

  return {
    admin: createAdminClient(),
    user,
  };
}

// =====================================================
// URL HELPERS
// =====================================================

function getSiteUrl() {
  const url = process.env.NEXT_PUBLIC_SITE_URL;

  if (!url) {
    throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");
  }

  return url.replace(/\/$/, "");
}

function getVerificationUrl(token: string) {
  return `${getSiteUrl()}/verify-certificate/${encodeURIComponent(token)}`;
}

// =====================================================
// EXAMINATION TYPE CHECK
// =====================================================

function isFinalExamination(value: string | null) {
  const type = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  return [
    "exam",
    "examination",
    "final_exam",
    "final_examination",
  ].includes(type);
}

// =====================================================
// STUDENT ELIGIBILITY
// =====================================================


async function checkStudentEligibility(
  admin: AdminClient,
  studentId: string,
  expectedProgramme?: string
) {
  // 1. Retrieve student profile
  const { data: student, error: studentError } = await admin
    .from("profiles")
    .select(
      "id, full_name, email, programme, cohort_id, enrollment_status, payment_status, role"
    )
    .eq("id", studentId)
    .single();

  if (studentError || !student) {
    throw new Error("Student profile could not be found.");
  }

  if (String(student.role).toLowerCase() !== "student") {
    throw new Error("This account is not a student account.");
  }

  if (String(student.enrollment_status).toLowerCase() !== "active") {
    throw new Error("Student enrolment is not active.");
  }

  if (String(student.payment_status).toLowerCase() !== "paid") {
    throw new Error("Student payment has not been confirmed.");
  }

  // 2. Find the actual students table record.
  // IMPORTANT: This ID is different from the profile/auth ID.

  let studentQuery = admin
    .from("students")
    .select(`
      id,
      user_id,
      auth_user_id,
      full_name,
      email,
      course_id,
      cohort_id,
      enrollment_status,
      payment_status
    `)
    .or(
      `auth_user_id.eq.${student.id},user_id.eq.${student.id}`
    );

  const { data: linkedStudents, error: linkedStudentError } =
    await studentQuery;

  if (linkedStudentError) {
    throw new Error(
      `Unable to retrieve linked student record: ${linkedStudentError.message}`
    );
  }

type StudentRecord = {
  id: string;
  user_id: string | null;
  auth_user_id: string | null;
  full_name: string | null;
  email: string | null;
  course_id: string | null;
  cohort_id: string | null;
  enrollment_status: string | null;
  payment_status: string | null;
};

let studentRecord: StudentRecord | null =
  linkedStudents?.[0] ?? null;

  // Fallback to email when the ID linking columns do not match.
  if (!studentRecord && student.email) {
    const { data: emailStudent, error: emailError } = await admin
      .from("students")
      .select(`
        id,
        user_id,
        auth_user_id,
        full_name,
        email,
        course_id,
        cohort_id,
        enrollment_status,
        payment_status
      `)
      .ilike("email", student.email)
      .maybeSingle();

    if (emailError) throw emailError;

    studentRecord = emailStudent;
  }

  if (!studentRecord) {
    throw new Error(
      "No student database record is linked to this login."
    );
  }

  // 3. Verify programme
  const programmeName = String(student.programme || "").trim();

  if (!programmeName) {
    throw new Error("Student programme is missing.");
  }

  if (
    expectedProgramme &&
    programmeName.toLowerCase() !== expectedProgramme.trim().toLowerCase()
  ) {
    throw new Error("Student programme does not match.");
  }

  // 4. Find registered course
  let courseId = studentRecord.course_id;

  if (!courseId) {
    const { data: courses, error: courseError } = await admin
      .from("courses")
      .select("id, title")
      .ilike("title", programmeName);

    if (courseError) throw courseError;

    const matchingCourse = (courses || []).find(
      (course: any) =>
        String(course.title).trim().toLowerCase() ===
        programmeName.toLowerCase()
    );

    courseId = matchingCourse?.id;
  }

  if (!courseId) {
    throw new Error(
      `No course matches the student's programme: ${programmeName}.`
    );
  }

  // 5. Retrieve final examinations
  const cohortId =
    studentRecord.cohort_id || student.cohort_id;

  let examQuery = admin
    .from("assessments")
    .select(`
      id,
      course_id,
      cohort_id,
      title,
      assessment_type,
      total_marks,
      pass_mark,
      status
    `)
    .eq("course_id", courseId)
    .eq("status", "published");

  if (cohortId) {
    examQuery = examQuery.or(
      `cohort_id.is.null,cohort_id.eq.${cohortId}`
    );
  } else {
    examQuery = examQuery.is("cohort_id", null);
  }

  const { data: assessments, error: assessmentError } =
    await examQuery;

  if (assessmentError) throw assessmentError;

  const examinations = (assessments || []).filter(
    (item: any) => {
      const type = String(item.assessment_type || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");

      return [
        "exam",
        "examination",
        "final_exam",
        "final_examination",
      ].includes(type);
    }
  );

  if (!examinations.length) {
    throw new Error(
      "No published final examination was found for this programme."
    );
  }

  // 6. CRITICAL FIX:
  // Search results using students.id, NOT profiles.id.

  const examinationIds = examinations.map(
    (exam: any) => exam.id
  );

  const { data: results, error: resultError } = await admin
    .from("assessment_results")
    .select("*")
    .eq("student_id", studentRecord.id)
    .in("assessment_id", examinationIds)
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: false });

  if (resultError) {
    throw new Error(
      `Unable to retrieve examination results: ${resultError.message}`
    );
  }

  if (!results?.length) {
    throw new Error(
      "No completed final examination result was found for this student."
    );
  }

  // 7. Verify latest result
  const latestResult = results[0];

  const examination = examinations.find(
    (exam: any) => exam.id === latestResult.assessment_id
  );

  if (!examination) {
    throw new Error("Examination record could not be matched.");
  }

  const score = Number(latestResult.score);

  const totalMarks = Number(
    latestResult.total_marks ?? examination.total_marks
  );

  const passMark = Number(
    latestResult.pass_mark ?? examination.pass_mark
  );

  if (
    !Number.isFinite(score) ||
    !Number.isFinite(totalMarks) ||
    !Number.isFinite(passMark) ||
    totalMarks <= 0 ||
    score < 0 ||
    score > totalMarks ||
    passMark < 0 ||
    score < passMark
  ) {
    throw new Error("Examination score is invalid or below the pass mark.");
  }

  if (
    latestResult.passed !== true &&
    !["passed", "pass"].includes(
      String(latestResult.result_status || "").toLowerCase()
    )
  ) {
    throw new Error("Student has not passed the final examination.");
  }

  // 8. Retrieve cohort name
  let cohortName: string | null = null;

  if (cohortId) {
    const { data: cohort, error: cohortError } = await admin
      .from("cohorts")
      .select("name")
      .eq("id", cohortId)
      .maybeSingle();

    if (cohortError) throw cohortError;

    cohortName = cohort?.name || null;
  }

  return {
    student,
    studentRecord,
    examination,
    exam: latestResult,
    score,
    totalMarks,
    passMark,
    cohortName,
    programmeName,
  };
}
// =====================================================
// EMAIL NOTIFICATION
// =====================================================

async function notifyCertificateRecipient(
  admin: AdminClient,
  studentId: string,
  profileEmail: string | null,
  certificate: {
    student_name: string;
    programme_name: string;
    cohort_name: string | null;
    certificate_id: string;
    issue_date: string;
    verification_token: string;
  }
) {
  let recipientEmail = profileEmail?.trim() || "";

  if (!recipientEmail) {
    const { data, error } =
      await admin.auth.admin.getUserById(studentId);

    if (error) {
      throw new Error(
        `Unable to retrieve student email: ${error.message}`
      );
    }

    recipientEmail = data.user?.email || "";
  }

  if (!recipientEmail) {
    throw new Error("No email address is available for this student.");
  }

  return sendCertificateIssuedEmail({
    recipientEmail,
    studentName: certificate.student_name,
    programmeName: certificate.programme_name,
    cohortName: certificate.cohort_name,
    certificateId: certificate.certificate_id,
    issueDate: certificate.issue_date,
    verificationUrl: getVerificationUrl(
      certificate.verification_token
    ),
    dashboardUrl: `${getSiteUrl()}/student/certificates`,
  });
}

// =====================================================
// GET: LIST, PREVIEW AND DOWNLOAD
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const action = request.nextUrl.searchParams.get("action");
    const recordId = request.nextUrl.searchParams.get("id");

    if (action === "preview" || action === "download") {
      if (!recordId) {
        return NextResponse.json(
          { error: "Certificate record ID is required." },
          { status: 400 }
        );
      }

      const { data: certificate, error } = await admin
        .from("certificates")
        .select("id, certificate_id, certificate_url, status")
        .eq("id", recordId)
        .single();

      if (error || !certificate) {
        return NextResponse.json(
          { error: "Certificate not found." },
          { status: 404 }
        );
      }

      if (certificate.status !== "issued") {
        return NextResponse.json(
          { error: "Only issued certificates can be accessed." },
          { status: 403 }
        );
      }

      const storagePath = certificate.certificate_url;

      if (
        !storagePath ||
        /^https?:\/\//i.test(storagePath)
      ) {
        return NextResponse.json(
          { error: "Valid certificate storage path not found." },
          { status: 404 }
        );
      }

      const options =
        action === "download"
          ? {
              download: `MedCraft-Certificate-${certificate.certificate_id}.pdf`,
            }
          : undefined;

      const { data: signedFile, error: signedError } =
        await admin.storage
          .from("certificates")
          .createSignedUrl(storagePath, 300, options);

      if (signedError || !signedFile?.signedUrl) {
        throw new Error("Unable to create certificate access link.");
      }

      return NextResponse.json(
        {
          success: true,
          url: signedFile.signedUrl,
          downloadUrl: signedFile.signedUrl,
          expiresIn: 300,
        },
        {
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const [certificateResult, studentResult] =
      await Promise.all([
        admin
          .from("certificates")
          .select("*")
          .order("created_at", { ascending: false }),

        admin
          .from("profiles")
          .select(
            "id, full_name, email, programme, cohort_id, enrollment_status, payment_status"
          )
          .eq("role", "student")
          .order("full_name"),
      ]);

    if (certificateResult.error) throw certificateResult.error;
    if (studentResult.error) throw studentResult.error;

    return NextResponse.json(
      {
        success: true,
        certificates: certificateResult.data || [],
        students: studentResult.data || [],
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Admin certificate GET error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve certificate information.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// POST: ISSUE OR REGENERATE
// =====================================================

export async function POST(request: NextRequest) {
  let adminClient: AdminClient | null = null;
  let uploadedPath: string | null = null;

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;
    adminClient = admin;

    const body = await request.json();

    // ISSUE CERTIFICATE

    if (body.action === "issue") {
      const studentId = String(body.student_id || "").trim();

      if (!studentId) {
        return NextResponse.json(
          { error: "Please select a student." },
          { status: 400 }
        );
      }

      const eligibility = await checkStudentEligibility(
        admin,
        studentId
      );

      const {
  student,
  studentRecord,
  score,
  passMark,
  cohortName,
  programmeName,
} = eligibility;

      const { data: existing, error: duplicateError } =
        await admin
          .from("certificates")
          .select("id, certificate_id")
          .eq("student_id", studentId)
          .eq("programme_name", programmeName)
          .neq("status", "revoked")
          .limit(1);

      if (duplicateError) throw duplicateError;

      if (existing?.length) {
        return NextResponse.json(
          {
            error:
              `An active certificate already exists: ${existing[0].certificate_id}`,
          },
          { status: 409 }
        );
      }

      const now = new Date();
      const issueDate = now.toISOString().slice(0, 10);

      const certificateId =
        `MCTA-${now.getFullYear()}-${randomUUID()
          .replace(/-/g, "")
          .slice(0, 12)
          .toUpperCase()}`;

      const verificationToken = randomUUID();

      const studentName =
        student.full_name?.trim() ||
        student.email ||
        "Student";

      const pdfBuffer = await generateCertificate({
        studentName,
        programmeName,
        certificateId,
        issueDate,
        cohortName,
        verificationUrl: getVerificationUrl(verificationToken),
      });

      const storagePath =
        `${studentId}/${certificateId}-${randomUUID().slice(0, 8)}.pdf`;

      const { error: uploadError } = await admin.storage
        .from("certificates")
        .upload(storagePath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: false,
          cacheControl: "0",
        });

      if (uploadError) throw uploadError;

      uploadedPath = storagePath;

      const { data: savedCertificate, error: insertError } =
        await admin
          .from("certificates")
          .insert({
            student_id: studentId,
            student_name: studentName,
            programme_name: programmeName,
            cohort_name: cohortName,
            certificate_id: certificateId,
            verification_token: verificationToken,
            issue_date: issueDate,
            exam_score: score,
            pass_mark: passMark,
            status: "issued",
            certificate_url: storagePath,
          })
          .select()
          .single();

      if (insertError) throw insertError;

      uploadedPath = null;

      let emailSent = false;
      let emailWarning: string | null = null;

      try {
        await notifyCertificateRecipient(
          admin,
          studentId,
          student.email,
          {
            student_name: studentName,
            programme_name: programmeName,
            cohort_name: cohortName,
            certificate_id: certificateId,
            issue_date: issueDate,
            verification_token: verificationToken,
          }
        );

        emailSent = true;
      } catch (emailError) {
        console.error("Certificate email error:", emailError);

        emailWarning =
          emailError instanceof Error
            ? emailError.message
            : "Email notification failed.";
      }

      return NextResponse.json(
        {
          success: true,
          message: "Certificate issued successfully.",
          emailSent,
          emailWarning,
          certificate: savedCertificate,
        },
        { status: 201 }
      );
    }

    // REGENERATE CERTIFICATE

    if (body.action === "regenerate") {
      const certificateId = String(
        body.certificateId || ""
      ).trim();

      if (!certificateId) {
        return NextResponse.json(
          { error: "Certificate ID is required." },
          { status: 400 }
        );
      }

      const { data: certificate, error: lookupError } =
        await admin
          .from("certificates")
          .select("*")
          .eq("certificate_id", certificateId)
          .maybeSingle();

      if (lookupError) throw lookupError;

      if (!certificate) {
        return NextResponse.json(
          { error: "Certificate record not found." },
          { status: 404 }
        );
      }

      if (certificate.status !== "issued") {
        return NextResponse.json(
          { error: "Only issued certificates can be regenerated." },
          { status: 403 }
        );
      }

      const eligibility = await checkStudentEligibility(
        admin,
        certificate.student_id,
        certificate.programme_name
      );

      if (!certificate.verification_token) {
        throw new Error("Certificate verification token is missing.");
      }

      const pdfBuffer = await generateCertificate({
        studentName: certificate.student_name,
        programmeName: certificate.programme_name,
        certificateId: certificate.certificate_id,
        issueDate: certificate.issue_date,
        cohortName: certificate.cohort_name,
        verificationUrl: getVerificationUrl(
          certificate.verification_token
        ),
      });

      const newPath =
        `${certificate.student_id}/${certificate.certificate_id}-` +
        `${Date.now()}-${randomUUID().slice(0, 8)}.pdf`;

      const { error: uploadError } = await admin.storage
        .from("certificates")
        .upload(newPath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: false,
          cacheControl: "0",
        });

      if (uploadError) throw uploadError;

      uploadedPath = newPath;

      const { data: updatedCertificate, error: updateError } =
        await admin
          .from("certificates")
          .update({
            certificate_url: newPath,
            exam_score: eligibility.score,
            pass_mark: eligibility.passMark,
          })
          .eq("id", certificate.id)
          .eq("status", "issued")
          .select()
          .single();

      if (updateError) throw updateError;

      uploadedPath = null;

      const previousPath = certificate.certificate_url;

      if (
        previousPath &&
        previousPath !== newPath &&
        !/^https?:\/\//i.test(previousPath)
      ) {
        const { error: cleanupError } = await admin.storage
          .from("certificates")
          .remove([previousPath]);

        if (cleanupError) {
          console.warn("Old PDF cleanup warning:", cleanupError);
        }
      }

      return NextResponse.json({
        success: true,
        message: "Certificate regenerated successfully.",
        certificate: updatedCertificate,
      });
    }

    return NextResponse.json(
      { error: "Unsupported certificate action." },
      { status: 400 }
    );
  } catch (error) {
    if (uploadedPath && adminClient) {
      await adminClient.storage
        .from("certificates")
        .remove([uploadedPath]);
    }

    console.error("Admin certificate POST error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Certificate operation failed.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// PATCH: REVOKE OR REINSTATE
// =====================================================

export async function PATCH(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;
    const body = await request.json();

    const recordId = String(body.id || "").trim();
    const newStatus = String(body.status || "").toLowerCase();

    if (!recordId) {
      return NextResponse.json(
        { error: "Certificate record ID is required." },
        { status: 400 }
      );
    }

    if (!["issued", "revoked"].includes(newStatus)) {
      return NextResponse.json(
        { error: "Invalid certificate status." },
        { status: 400 }
      );
    }

    const { data: certificate, error: lookupError } =
      await admin
        .from("certificates")
        .select("id, student_id, programme_name, status")
        .eq("id", recordId)
        .single();

    if (lookupError || !certificate) {
      return NextResponse.json(
        { error: "Certificate record not found." },
        { status: 404 }
      );
    }

    if (
      newStatus === "issued" &&
      certificate.status !== "issued"
    ) {
      try {
        await checkStudentEligibility(
          admin,
          certificate.student_id,
          certificate.programme_name
        );
      } catch (eligibilityError) {
        return NextResponse.json(
          {
            error:
              eligibilityError instanceof Error
                ? `Reinstatement denied: ${eligibilityError.message}`
                : "Student is not eligible for reinstatement.",
          },
          { status: 403 }
        );
      }
    }

    const { data: updatedCertificate, error: updateError } =
      await admin
        .from("certificates")
        .update({ status: newStatus })
        .eq("id", recordId)
        .select()
        .single();

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      message: `Certificate status changed to ${newStatus}.`,
      certificate: updatedCertificate,
    });
  } catch (error) {
    console.error("Certificate status update error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update certificate status.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// DELETE: PERMANENTLY DELETE CERTIFICATE AND PDF
// =====================================================

export async function DELETE(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    let body: { id?: string };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "A valid JSON request body is required." },
        { status: 400 }
      );
    }

    const recordId = String(body.id || "").trim();

    if (!recordId) {
      return NextResponse.json(
        { error: "Certificate record ID is required." },
        { status: 400 }
      );
    }

    // Retrieve the certificate before deleting it.
    const { data: certificate, error: lookupError } =
      await admin
        .from("certificates")
        .select("id, certificate_id, certificate_url")
        .eq("id", recordId)
        .maybeSingle();

    if (lookupError) {
      console.error("Certificate deletion lookup error:", lookupError);
      throw new Error("Unable to retrieve the certificate for deletion.");
    }

    if (!certificate) {
      return NextResponse.json(
        { error: "Certificate record not found. It may already have been deleted." },
        { status: 404 }
      );
    }

    // Delete the database record first.
    // This prevents a failed storage cleanup from leaving an active
    // certificate record that points to a missing PDF.
    const { data: deletedRecord, error: deleteError } =
      await admin
        .from("certificates")
        .delete()
        .eq("id", recordId)
        .select("id")
        .maybeSingle();

    if (deleteError) {
      console.error("Certificate database deletion error:", deleteError);
      throw new Error("Unable to delete the certificate database record.");
    }

    if (!deletedRecord) {
      return NextResponse.json(
        { error: "Certificate could not be deleted. Please refresh and try again." },
        { status: 409 }
      );
    }

    // Remove the associated PDF from the private storage bucket.
    const storagePath = certificate.certificate_url;
    let storageWarning: string | null = null;

    if (
      storagePath &&
      typeof storagePath === "string" &&
      storagePath.trim() &&
      !/^https?:\/\//i.test(storagePath)
    ) {
      const { error: storageError } = await admin.storage
        .from("certificates")
        .remove([storagePath]);

      if (storageError) {
        console.error(
          "Certificate PDF cleanup error:",
          storageError
        );

        storageWarning =
          "The database record was deleted, but the PDF could not be removed from Supabase Storage. Check the certificates storage bucket for the remaining file.";
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Certificate record deleted successfully.",
        deletedId: deletedRecord.id,
        certificateId: certificate.certificate_id,
        pdfDeleted: storageWarning === null,
        warning: storageWarning,
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Admin certificate DELETE error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to delete certificate.",
      },
      { status: 500 }
    );
  }
}
