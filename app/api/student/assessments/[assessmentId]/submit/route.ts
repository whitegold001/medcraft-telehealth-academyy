
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { generateCertificate } from "@/lib/certificates/generateCertificate";



type RouteContext = {
  params: Promise<{ assessmentId: string }>;
};

type SubmittedAnswers = Record<string, string>;

type Question = {
  id: string;
  correct_answer: string;
  marks: number | null;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { assessmentId } = await params;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        assessmentId
      )
    ) {
      return errorResponse("Invalid assessment ID.", 400);
    }

    const supabase = await createClient();

    // 1. Authenticate student.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return errorResponse(
        "Your session has expired. Please sign in again.",
        401
      );
    }

    // 2. Retrieve student record.
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(
        "id, full_name, email, cohort_id, enrollment_status, auth_user_id, user_id"
      )
      .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
      .maybeSingle();

    if (studentError) {
      console.error("Student lookup error:", studentError);

      return errorResponse(
        "Unable to retrieve your student record.",
        500
      );
    }

    if (!student) {
      return errorResponse(
        "Your student record is not linked to your login. Please contact the academy administrator.",
        403
      );
    }

    if (student.enrollment_status?.toLowerCase() !== "active") {
      return errorResponse(
        "Your student enrolment is not active.",
        403
      );
    }

    // 3. Retrieve published assessment.
    const { data: assessment, error: assessmentError } =
      await supabase
        .from("assessments")
        .select("id, title, cohort_id, pass_mark, status")
        .eq("id", assessmentId)
        .eq("status", "published")
        .maybeSingle();

    if (assessmentError) {
      console.error("Assessment lookup error:", assessmentError);

      return errorResponse(
        "Unable to retrieve the examination.",
        500
      );
    }

    if (!assessment) {
      return errorResponse(
        "Assessment not found or unavailable.",
        404
      );
    }

    // 4. Verify student cohort.
    if (
      assessment.cohort_id &&
      assessment.cohort_id !== student.cohort_id
    ) {
      return errorResponse(
        "This assessment is not assigned to your cohort.",
        403
      );
    }

    // 5. Read submitted answers.
    let body: { answers?: SubmittedAnswers };

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid submission data.", 400);
    }

    const answers = body.answers;

    if (
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return errorResponse("Please submit your answers.", 400);
    }

    // 6. Retrieve examination questions.
    const { data: questions, error: questionsError } =
      await supabase
        .from("assessment_questions")
        .select("id, correct_answer, marks")
        .eq("assessment_id", assessmentId);

    if (questionsError) {
      console.error("Question retrieval error:", questionsError);

      return errorResponse(
        "Unable to retrieve examination questions.",
        500
      );
    }

    const questionList = (questions ?? []) as Question[];

    if (!questionList.length) {
      return errorResponse(
        "This examination has no questions.",
        400
      );
    }

    // 7. Validate answers.
    const questionIds = new Set(
      questionList.map((question) => question.id)
    );

    if (Object.keys(answers).length !== questionList.length) {
      return errorResponse(
        "Please answer every examination question.",
        400
      );
    }

    for (const [questionId, answer] of Object.entries(answers)) {
      if (
        !questionIds.has(questionId) ||
        typeof answer !== "string" ||
        !["A", "B", "C", "D"].includes(
          answer.trim().toUpperCase()
        )
      ) {
        return errorResponse(
          "Your submission contains invalid answers.",
          400
        );
      }
    }

    // 8. Calculate score securely on the server.
    let score = 0;
    let totalMarks = 0;

    for (const question of questionList) {
      const marks = Number(question.marks ?? 1);

      const correctAnswer = String(
        question.correct_answer ?? ""
      ).trim().toUpperCase();

      const submittedAnswer = answers[
        question.id
      ].trim().toUpperCase();

      if (
        !Number.isFinite(marks) ||
        marks <= 0 ||
        !["A", "B", "C", "D"].includes(correctAnswer)
      ) {
        console.error(
          "Invalid question configuration:",
          question.id
        );

        return errorResponse(
          "The examination has an invalid marking configuration.",
          500
        );
      }

      totalMarks += marks;

      if (submittedAnswer === correctAnswer) {
        score += marks;
      }
    }

    score = Number(score.toFixed(2));
    totalMarks = Number(totalMarks.toFixed(2));

    const percentage = Number(
      ((score / totalMarks) * 100).toFixed(2)
    );

    const passMark = Number(assessment.pass_mark ?? 50);

    if (
      !Number.isFinite(passMark) ||
      passMark < 0 ||
      passMark > 100
    ) {
      return errorResponse(
        "Invalid examination pass mark.",
        500
      );
    }

    const passed = percentage >= passMark;

    // 9. Save examination attempt.
    const {
      data: savedRows,
      error: saveError,
    } = await supabase.rpc("record_assessment_attempt", {
      p_assessment_id: assessmentId,
      p_student_id: student.id,
      p_score: score,
      p_total_marks: totalMarks,
      p_pass_mark: passMark,
      p_passed: passed,
      p_answers: answers,
    });

  
if (saveError) {
  console.error("ASSESSMENT DATABASE SAVE FAILURE:", {
    message: saveError.message,
    details: saveError.details,
    hint: saveError.hint,
    code: saveError.code,
  });

  return NextResponse.json(
    {
      success: false,
      error: "Assessment database save failed.",
      diagnostic: {
        message: saveError.message,
        details: saveError.details,
        hint: saveError.hint,
        code: saveError.code,
      },
    },
    { status: 500 }
  );
}

    // 10. Confirm saved result.
    let savedResult: any = Array.isArray(savedRows)
      ? savedRows[0]
      : savedRows;

    if (!savedResult) {
      const {
        data: confirmedResult,
        error: confirmationError,
      } = await supabase
        .from("assessment_results")
        .select(`
          id,
          assessment_id,
          student_id,
          score,
          total_marks,
          percentage,
          pass_mark,
          passed,
          result_status,
          attempt_number,
          submitted_at
        `)
        .eq("assessment_id", assessmentId)
        .eq("student_id", student.id)
        .order("attempt_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (confirmationError) {
        console.error(
          "Confirmation lookup failed:",
          confirmationError
        );
      } else {
        savedResult = confirmedResult;
      }
    }

    if (!savedResult) {
      console.error("Examination result confirmation failed.");

      return errorResponse(
        "Your examination could not be confirmed. Please contact support.",
        500
      );
    }

    // 11. Automatically issue and generate certificate.
    let certificate: any = null;
    let certificateError: string | null = null;

    if (savedResult.passed === true) {
      try {
        if (!student.cohort_id) {
          throw new Error(
            "Your student record does not have an assigned cohort."
          );
        }

        // Validate administrator credentials.
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!supabaseUrl || !serviceRoleKey) {
          throw new Error(
            "Certificate storage configuration is missing."
          );
        }

        // Create privileged Supabase client.
        const admin = createSupabaseAdmin(
          supabaseUrl,
          serviceRoleKey,
          {
            auth: {
              autoRefreshToken: false,
              persistSession: false,
            },
          }
        );

        // Retrieve cohort.
        const { data: cohort, error: cohortError } =
          await admin
            .from("cohorts")
            .select("id, name, course_id")
            .eq("id", student.cohort_id)
            .maybeSingle();

        if (cohortError) throw cohortError;

        if (!cohort) {
          throw new Error("Unable to find your assigned cohort.");
        }

        // Retrieve programme.
        const { data: course, error: courseError } =
          await admin
            .from("courses")
            .select("id, title")
            .eq("id", cohort.course_id)
            .maybeSingle();

        if (courseError) throw courseError;

        if (!course?.title) {
          throw new Error("Unable to identify your programme.");
        }

        const programmeName = course.title;
        const cohortName = cohort.name;

        // Check for existing certificate.
        const {
          data: existingCertificate,
          error: existingError,
        } = await admin
          .from("certificates")
          .select(`
            id,
            certificate_id,
            verification_token,
            student_name,
            programme_name,
            cohort_name,
            issue_date,
            exam_score,
            pass_mark,
            certificate_url,
            status
          `)
          .eq("student_id", student.id)
          .eq("programme_name", programmeName)
          .eq("cohort_name", cohortName)
          .maybeSingle();

        if (existingError) throw existingError;

        // Reuse existing certificate or create a new one.
        if (existingCertificate) {
          certificate = existingCertificate;
        } else {
          const certificateId =
            `MCTA-${new Date().getFullYear()}-${randomUUID()
              .slice(0, 8)
              .toUpperCase()}`;

          const verificationToken = randomUUID();

          const { data: newCertificate, error: insertError } =
            await admin
              .from("certificates")
              .insert({
                student_id: student.id,
                student_name: student.full_name,
                programme_name: programmeName,
                cohort_name: cohortName,
                certificate_id: certificateId,
                verification_token: verificationToken,
                issue_date: new Date()
                  .toISOString()
                  .slice(0, 10),
                exam_score: Number(savedResult.percentage),
                pass_mark: Number(savedResult.pass_mark),
                status: "issued",
              })
              .select(`
                id,
                certificate_id,
                verification_token,
                student_name,
                programme_name,
                cohort_name,
                issue_date,
                exam_score,
                pass_mark,
                certificate_url,
                status
              `)
              .single();

          if (insertError) {
            // Check whether another request created it.
            if (insertError.code === "23505") {
              const {
                data: duplicate,
                error: duplicateError,
              } = await admin
                .from("certificates")
                .select(`
                  id,
                  certificate_id,
                  verification_token,
                  student_name,
                  programme_name,
                  cohort_name,
                  issue_date,
                  exam_score,
                  pass_mark,
                  certificate_url,
                  status
                `)
                .eq("student_id", student.id)
                .eq("programme_name", programmeName)
                .eq("cohort_name", cohortName)
                .maybeSingle();

              if (duplicateError) throw duplicateError;

              if (!duplicate) throw insertError;

              certificate = duplicate;
            } else {
              throw insertError;
            }
          } else {
            certificate = newCertificate;
          }
        }

        // Generate PDF if it does not already exist.
        if (!certificate.certificate_url) {
          const siteUrl = (
            process.env.NEXT_PUBLIC_SITE_URL ||
            "http://localhost:3000"
          ).replace(/\/$/, "");

          const verificationUrl =
            `${siteUrl}/verify-certificate/${encodeURIComponent(
              certificate.verification_token
            )}`;

          const pdfBuffer = await generateCertificate({
            studentName: certificate.student_name,
            programmeName: certificate.programme_name,
            certificateId: certificate.certificate_id,
            issueDate: certificate.issue_date,
            cohortName: certificate.cohort_name,
            verificationUrl,
          });

          // Upload generated PDF.
          const storagePath =
            `issued/${certificate.certificate_id}.pdf`;

          const { error: uploadError } = await admin.storage
            .from("certificates")
            .upload(storagePath, pdfBuffer, {
              contentType: "application/pdf",
              upsert: true,
            });

          if (uploadError) throw uploadError;

          // Save PDF storage path.
          const {
            data: updatedCertificate,
            error: updateError,
          } = await admin
            .from("certificates")
            .update({
              certificate_url: storagePath,
            })
            .eq("id", certificate.id)
            .select(`
              id,
              certificate_id,
              verification_token,
              student_name,
              programme_name,
              cohort_name,
              issue_date,
              exam_score,
              pass_mark,
              certificate_url,
              status
            `)
            .single();

          if (updateError) throw updateError;

          certificate = updatedCertificate;
        }
      } catch (issuanceError: unknown) {
        console.error("AUTOMATIC CERTIFICATE ISSUANCE FAILED:", {
          error: issuanceError,
          message:
            issuanceError instanceof Error
              ? issuanceError.message
              : String(issuanceError),
        });

        if (
          issuanceError &&
          typeof issuanceError === "object" &&
          "message" in issuanceError
        ) {
          certificateError = String(
            (issuanceError as { message: unknown }).message
          );
        } else {
          certificateError = String(issuanceError);
        }
      }
    }
  console.error("AUTOMATIC CERTIFICATE ISSUANCE FAILED:", {
    error: issuanceError,
    message:
      issuanceError instanceof Error
        ? issuanceError.message
        : String(issuanceError),
  });

  if (
    issuanceError &&
    typeof issuanceError === "object" &&
    "message" in issuanceError
  ) {
    certificateError = String(
      (issuanceError as { message: unknown }).message
    );
  } else {
    certificateError = String(issuanceError);
  }
}

    // 12. Return examination result and certificate.
    return NextResponse.json({
      success: true,
      message: "Your examination was submitted successfully.",

      result: {
        id: savedResult.id,
        assessment_id: assessmentId,
        assessment_title: assessment.title,
        score: Number(savedResult.score),
        total_marks: Number(savedResult.total_marks),
        percentage: Number(savedResult.percentage),
        pass_mark: Number(savedResult.pass_mark),
        passed: savedResult.passed,
        result_status: savedResult.result_status,
        attempt_number: savedResult.attempt_number,
        submitted_at: savedResult.submitted_at,
      },

      certificate: certificate
        ? {
            issued: true,
            ...certificate,
          }
        : {
            issued: false,
            error: certificateError,
          },
    });

  } catch (error) {
    console.error(
      "Unexpected examination submission error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "An unexpected error occurred while submitting your examination.",
      },
      { status: 500 }
    );
  }
}
