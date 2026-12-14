
import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

import {
  createAcademyTransporter,
  buildAcademyEmail,
} from "@/lib/email/sendAcademyEmail";

// ================================================
// TYPES
// ================================================

type StudentRecord = {
  id: string;
  full_name: string | null;
  email: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status?: string | null;
};

// ================================================
// SUPABASE ADMIN CLIENT
// ================================================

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

// ================================================
// EMAIL VALIDATION
// ================================================

function isValidEmail(email: string | null | undefined) {
  return Boolean(
    email &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

// ================================================
// ADMIN AUTHORIZATION
// ================================================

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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    !["admin", "super_admin"].includes(profile.role)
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

// ================================================
// RESOLVE STUDENT EMAILS
// PROFILE FIRST, SUPABASE AUTH SECOND
// ================================================

async function resolveStudentEmails(
  admin: AdminClient,
  students: StudentRecord[]
) {
  return Promise.all(
    students.map(async (student) => {
      let email = student.email?.trim() || "";

      if (!isValidEmail(email)) {
        try {
          const { data, error } =
            await admin.auth.admin.getUserById(student.id);

          if (!error && data.user?.email) {
            email = data.user.email.trim();
          }
        } catch (error) {
          console.error(
            `Student email lookup failed for ${student.id}:`,
            error
          );
        }
      }

      return {
        ...student,
        email: isValidEmail(email) ? email : null,
      };
    })
  );
}

function getSiteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

// ================================================
// GET: LOAD STUDENTS AND COHORTS
// ================================================

export async function GET() {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const [studentResult, cohortResult] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "id, full_name, email, programme, cohort_id, payment_status, enrollment_status"
        )
        .eq("role", "student")
        .order("full_name"),

      admin
        .from("cohorts")
        .select("id, name")
        .order("name"),
    ]);

    if (studentResult.error) throw studentResult.error;
    if (cohortResult.error) throw cohortResult.error;

    const students = await resolveStudentEmails(
      admin,
      (studentResult.data || []) as StudentRecord[]
    );

    const validEmailCount = students.filter(
      (student) => isValidEmail(student.email)
    ).length;

    return NextResponse.json(
      {
        success: true,
        students,
        cohorts: cohortResult.data || [],
        statistics: {
          totalStudents: students.length,
          validEmailCount,
          missingEmailCount: students.length - validEmailCount,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Communications GET error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load communications data.",
      },
      { status: 500 }
    );
  }
}

// ================================================
// POST: CREATE AND SEND EMAIL CAMPAIGN
// ================================================

export async function POST(request: NextRequest) {
  let transporter:
    | ReturnType<typeof createAcademyTransporter>
    | null = null;

  let adminClient: AdminClient | null = null;
  let campaignId: string | null = null;

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin, user } = authorization;
    adminClient = admin;

    const body = await request.json();

    const campaignType = String(body.campaignType || "");

    const subject = String(body.subject || "")
      .replace(/[\r\n]+/g, " ")
      .trim();

    const message = String(body.message || "").trim();

    const studentId = String(body.studentId || "").trim();
    const cohortId = String(body.cohortId || "").trim();

    if (
      ![
        "onboarding",
        "cohort_announcement",
        "payment_reminder",
      ].includes(campaignType)
    ) {
      return NextResponse.json(
        { error: "Invalid communication type." },
        { status: 400 }
      );
    }

    if (!subject || subject.length > 180) {
      return NextResponse.json(
        { error: "Email subject is required." },
        { status: 400 }
      );
    }

    if (!message || message.length > 5000) {
      return NextResponse.json(
        { error: "Email message is required." },
        { status: 400 }
      );
    }

    // --------------------------------------------
    // 1. SELECT CAMPAIGN RECIPIENTS
    // --------------------------------------------

    let recipients: StudentRecord[] = [];
    let audienceDescription = "";
    let cohortName: string | null = null;

    if (campaignType === "onboarding") {
      if (!studentId) {
        return NextResponse.json(
          { error: "Please select a student." },
          { status: 400 }
        );
      }

      const { data: student, error } = await admin
        .from("profiles")
        .select(
          "id, full_name, email, programme, cohort_id, payment_status, enrollment_status"
        )
        .eq("id", studentId)
        .eq("role", "student")
        .maybeSingle();

      if (error) throw error;

      if (!student) {
        return NextResponse.json(
          { error: "Selected student was not found." },
          { status: 404 }
        );
      }

      recipients = [student as StudentRecord];

      audienceDescription =
        `Individual onboarding: ${student.full_name || student.id}`;
    }

    if (campaignType === "cohort_announcement") {
      if (!cohortId) {
        return NextResponse.json(
          { error: "Please select a cohort." },
          { status: 400 }
        );
      }

      const { data: cohort, error: cohortError } = await admin
        .from("cohorts")
        .select("id, name")
        .eq("id", cohortId)
        .single();

      if (cohortError || !cohort) {
        return NextResponse.json(
          { error: "Selected cohort was not found." },
          { status: 404 }
        );
      }

      cohortName = cohort.name;

      const { data, error } = await admin
        .from("profiles")
        .select(
          "id, full_name, email, programme, cohort_id, payment_status, enrollment_status"
        )
        .eq("role", "student")
        .eq("cohort_id", cohortId)
        .order("full_name");

      if (error) throw error;

      recipients = (data || []) as StudentRecord[];
      audienceDescription = `Cohort: ${cohort.name}`;
    }

    if (campaignType === "payment_reminder") {
      const { data, error } = await admin
        .from("profiles")
        .select(
          "id, full_name, email, programme, cohort_id, payment_status, enrollment_status"
        )
        .eq("role", "student")
        .order("full_name");

      if (error) throw error;

      recipients = ((data || []) as StudentRecord[]).filter(
        (student) =>
          student.payment_status?.toLowerCase() !== "paid"
      );

      audienceDescription = "Students not marked as paid";
    }

    if (recipients.length > 100) {
      return NextResponse.json(
        {
          error:
            "Campaign exceeds 100 recipients. Split it into smaller campaigns.",
        },
        { status: 413 }
      );
    }

    // --------------------------------------------
    // 2. RESOLVE AND VALIDATE EMAILS
    // --------------------------------------------

    const resolvedRecipients = await resolveStudentEmails(
      admin,
      recipients
    );

    const validRecipients = resolvedRecipients.filter(
      (student) => isValidEmail(student.email)
    );

    const skippedRecipients = resolvedRecipients.filter(
      (student) => !isValidEmail(student.email)
    );

    // --------------------------------------------
    // 3. CREATE CAMPAIGN HISTORY
    // --------------------------------------------

    const { data: campaign, error: campaignError } =
      await admin
        .from("communication_campaigns")
        .insert({
          campaign_type: campaignType,
          subject,
          message,
          audience_description: audienceDescription,
          status: "sending",
          recipient_count: resolvedRecipients.length,
          sent_count: 0,
          failed_count: 0,
          skipped_count: skippedRecipients.length,
          created_by: user.id,
        })
        .select("id")
        .single();

    if (campaignError || !campaign) {
      throw campaignError || new Error(
        "Unable to create campaign history."
      );
    }

    campaignId = campaign.id;

    // --------------------------------------------
    // 4. SAVE ALL RECIPIENT RECORDS
    // --------------------------------------------

    const recipientRows = resolvedRecipients.map((student) => {
      const valid = isValidEmail(student.email);

      return {
        campaign_id: campaign.id,
        student_id: student.id,
        recipient_name:
          student.full_name?.trim() || "Student",
        recipient_email: student.email,
        status: valid ? "pending" : "skipped",
        error_message: valid
          ? null
          : "No valid email address found.",
      };
    });

    const { data: savedRecipients, error: recipientError } =
      await admin
        .from("communication_recipients")
        .insert(recipientRows)
        .select("id, student_id, recipient_email, status");

    if (recipientError) {
      throw recipientError;
    }

    const recipientMap = new Map(
      (savedRecipients || []).map((record) => [
        record.student_id,
        record,
      ])
    );

    // --------------------------------------------
    // 5. HANDLE NO VALID EMAIL ADDRESSES
    // --------------------------------------------

    if (validRecipients.length === 0) {
      await admin
        .from("communication_campaigns")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", campaign.id);

      return NextResponse.json({
        success: false,
        message: "No valid recipient email addresses were found.",
        campaignId: campaign.id,
        recipientCount: resolvedRecipients.length,
        sentCount: 0,
        failedCount: 0,
        skippedCount: skippedRecipients.length,
      });
    }

    // --------------------------------------------
    // 6. VERIFY SMTP BEFORE SENDING
    // --------------------------------------------

    try {
      transporter = createAcademyTransporter();
      await transporter.verify();
    } catch (smtpError) {
      const reason =
        smtpError instanceof Error
          ? smtpError.message
          : "SMTP connection failed.";

      const pendingIds = (savedRecipients || [])
        .filter((record) => record.status === "pending")
        .map((record) => record.id);

      if (pendingIds.length > 0) {
        await admin
          .from("communication_recipients")
          .update({
            status: "failed",
            error_message: reason,
          })
          .in("id", pendingIds);
      }

      await admin
        .from("communication_campaigns")
        .update({
          status: "failed",
          failed_count: validRecipients.length,
          skipped_count: skippedRecipients.length,
          completed_at: new Date().toISOString(),
        })
        .eq("id", campaign.id);

      return NextResponse.json(
        {
          success: false,
          error: `SMTP connection failed: ${reason}`,
          campaignId: campaign.id,
          recipientCount: resolvedRecipients.length,
          sentCount: 0,
          failedCount: validRecipients.length,
          skippedCount: skippedRecipients.length,
        },
        { status: 502 }
      );
    }

    // --------------------------------------------
    // 7. LOAD COHORT NAMES FOR PERSONALIZATION
    // --------------------------------------------

    const cohortIds = [
      ...new Set(
        resolvedRecipients
          .map((student) => student.cohort_id)
          .filter((value): value is string => Boolean(value))
      ),
    ];

    const cohortMap = new Map<string, string>();

    if (cohortIds.length > 0) {
      const { data: cohortRows, error: cohortError } =
        await admin
          .from("cohorts")
          .select("id, name")
          .in("id", cohortIds);

      if (cohortError) {
        throw cohortError;
      }

      for (const cohort of cohortRows || []) {
        cohortMap.set(cohort.id, cohort.name);
      }
    }

    // --------------------------------------------
    // 8. SEND INDIVIDUAL EMAILS
    // --------------------------------------------

    const smtpUser = process.env.SMTP_USER;

    if (!smtpUser) {
      throw new Error("SMTP_USER is missing.");
    }

    const from =
      process.env.SMTP_FROM ||
      `"MedCraft Telehealth Academy" <${smtpUser}>`;

    const dashboardUrl =
      `${getSiteUrl()}/student/dashboard`;

    let sentCount = 0;
    let failedCount = 0;

    const failures: Array<{
      studentName: string;
      reason: string;
    }> = [];

    for (const student of validRecipients) {
      const recipient = recipientMap.get(student.id);

      if (!recipient) {
        failedCount++;

        failures.push({
          studentName: student.full_name || "Student",
          reason: "Recipient history record could not be found.",
        });

        continue;
      }

      const studentName =
        student.full_name?.trim() || "Student";

      const individualCohort =
        (student.cohort_id
          ? cohortMap.get(student.cohort_id)
          : null) ||
        cohortName ||
        "your cohort";

      const personalizedMessage = message
        .replace(/\{\{studentName\}\}/gi, studentName)
        .replace(
          /\{\{programmeName\}\}/gi,
          student.programme || "your programme"
        )
        .replace(
          /\{\{cohortName\}\}/gi,
          individualCohort
        );

      const emailContent = buildAcademyEmail({
        studentName,
        subject,
        message: personalizedMessage,
        actionLabel: "Open Student Dashboard",
        actionUrl: dashboardUrl,
      });

      try {
        await transporter!.sendMail({
          from,
          to: student.email!,
          subject,
          text: emailContent.text,
          html: emailContent.html,
        });

        sentCount++;

        const { error: updateError } = await admin
          .from("communication_recipients")
          .update({
            status: "sent",
            error_message: null,
            sent_at: new Date().toISOString(),
          })
          .eq("id", recipient.id);

        if (updateError) {
          console.error(
            "Recipient history update failed:",
            updateError
          );
        }
      } catch (sendError) {
        failedCount++;

        const reason =
          sendError instanceof Error
            ? sendError.message
            : "Email delivery failed.";

        failures.push({
          studentName,
          reason,
        });

        await admin
          .from("communication_recipients")
          .update({
            status: "failed",
            error_message: reason,
          })
          .eq("id", recipient.id);

        console.error(
          `Email delivery failed for ${studentName}:`,
          sendError
        );
      }
    }

    // --------------------------------------------
    // 9. UPDATE CAMPAIGN TOTALS
    // --------------------------------------------

    const campaignStatus =
      failedCount === 0 && skippedRecipients.length === 0
        ? "completed"
        : sentCount > 0
          ? "partial"
          : "failed";

    const { error: finalUpdateError } = await admin
      .from("communication_campaigns")
      .update({
        status: campaignStatus,
        sent_count: sentCount,
        failed_count: failedCount,
        skipped_count: skippedRecipients.length,
        completed_at: new Date().toISOString(),
      })
      .eq("id", campaign.id);

    if (finalUpdateError) {
      console.error(
        "Campaign history update error:",
        finalUpdateError
      );
    }

    return NextResponse.json(
      {
        success: sentCount > 0,
        message:
          `Campaign completed: ${sentCount} sent, ${failedCount} failed, ${skippedRecipients.length} skipped.`,
        campaignId: campaign.id,
        recipientCount: resolvedRecipients.length,
        validRecipientCount: validRecipients.length,
        sentCount,
        failedCount,
        skippedCount: skippedRecipients.length,
        failures,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Communications campaign error:", error);

    if (campaignId && adminClient) {
      const { error: updateError } = await adminClient
        .from("communication_campaigns")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", campaignId);

      if (updateError) {
        console.error(
          "Unable to update failed campaign:",
          updateError
        );
      }
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to complete communication campaign.",
      },
      { status: 500 }
    );
  } finally {
    transporter?.close();
  }
}
