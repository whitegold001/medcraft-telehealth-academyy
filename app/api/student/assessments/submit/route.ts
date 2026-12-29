import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type SubmissionBody = {
  assessmentId: string;
  answers: Record<string, string>;
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Please sign in again." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as SubmissionBody;

    if (
      !body.assessmentId ||
      !body.answers ||
      typeof body.answers !== "object" ||
      Array.isArray(body.answers)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid assessment submission." },
        { status: 400 }
      );
    }

    const { data: assessment, error: assessmentError } =
      await supabase
        .from("assessments")
        .select("id, course_id, cohort_id, title, pass_mark, status")
        .eq("id", body.assessmentId)
    
        .maybeSingle();

    if (assessmentError) throw assessmentError;

    if (!assessment) {
      return NextResponse.json(
        { success: false, error: "Assessment not found or not published." },
        { status: 404 }
      );
    }

    // Verify the student's course/cohort assignment.
    const db = supabase as any;

    const [
      { data: profile },
      { data: student },
      { data: enrollments, error: enrollmentError },
    ] = await Promise.all([
      db.from("profiles")
        .select("cohort_id")
        .eq("id", user.id)
        .maybeSingle(),

      db.from("students")
        .select("course_id, cohort_id")
        .eq("id", user.id)
        .maybeSingle(),

      db.from("course_enrollments")
        .select("course_id, cohort_id")
        .eq("student_id", user.id)
        .eq("payment_status", "paid")
        .eq("enrollment_status", "active"),
    ]);

    if (enrollmentError) throw enrollmentError;

    const courseIds = new Set<string>();
    const cohortIds = new Set<string>();

    if (student?.course_id) courseIds.add(student.course_id);
    if (student?.cohort_id) cohortIds.add(student.cohort_id);
    if (profile?.cohort_id) cohortIds.add(profile.cohort_id);

    for (const enrollment of enrollments || []) {
      if (enrollment.course_id) courseIds.add(enrollment.course_id);
      if (enrollment.cohort_id) cohortIds.add(enrollment.cohort_id);
    }

    const assignedToStudent =
      (assessment.course_id &&
        courseIds.has(assessment.course_id)) ||
      (assessment.cohort_id &&
        cohortIds.has(assessment.cohort_id));

    if (!assignedToStudent) {
      return NextResponse.json(
        {
          success: false,
          error: "This assessment is not assigned to your course or cohort.",
        },
        { status: 403 }
      );
    }

    const { data: previousResult, error: previousError } =
      await supabase
        .from("assessment_results")
        .select("id")
        .eq("assessment_id", body.assessmentId)
        .eq("student_id", user.id)
        .maybeSingle();

    if (previousError) throw previousError;

    if (previousResult) {
      return NextResponse.json(
        {
          success: false,
          error: "You have already submitted this assessment.",
        },
        { status: 409 }
      );
    }

    const { data: questions, error: questionError } =
      await supabase
        .from("assessment_questions")
        .select("id, correct_answer, marks")
        .eq("assessment_id", body.assessmentId);

    if (questionError) throw questionError;

    if (!questions || questions.length === 0) {
      return NextResponse.json(
        { success: false, error: "No questions were found." },
        { status: 400 }
      );
    }

    if (Object.keys(body.answers).length !== questions.length) {
      return NextResponse.json(
        {
          success: false,
          error: "Please answer every question before submitting.",
        },
        { status: 400 }
      );
    }

    let score = 0;
    let totalMarks = 0;

    for (const question of questions) {
      const selectedAnswer = body.answers[question.id];

      if (!["A", "B", "C", "D"].includes(selectedAnswer)) {
        return NextResponse.json(
          { success: false, error: "One or more answers are invalid." },
          { status: 400 }
        );
      }

      const marks = Number(question.marks ?? 1);
      totalMarks += marks;

      if (
        selectedAnswer.toUpperCase() ===
        String(question.correct_answer).toUpperCase()
      ) {
        score += marks;
      }
    }

    const percentage =
      totalMarks > 0
        ? Number(((score / totalMarks) * 100).toFixed(2))
        : 0;

    const passMark = Number(assessment.pass_mark ?? 50);
    const passed = percentage >= passMark;

    const { error: insertError } = await supabase
      .from("assessment_results")
      .insert({
        student_id: user.id,
        assessment_id: body.assessmentId,
        score,
        total_marks: totalMarks,
        percentage,
        result_status: passed ? "passed" : "failed",
        submitted_at: new Date().toISOString(),
      });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          {
            success: false,
            error: "You have already submitted this assessment.",
          },
          { status: 409 }
        );
      }

      throw insertError;
    }

    return NextResponse.json({
      success: true,
      score,
      total_marks: totalMarks,
      percentage,
      passed,
    });
  } catch (error) {
    console.error("Assessment submission error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to submit assessment.",
      },
      { status: 500 }
    );
  }
}
