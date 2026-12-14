
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ assessmentId: string }> }
) {
  try {
    const { assessmentId } = await params;
    const supabase = await createClient();

    // 1. Authenticate student
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    // 2. Get student profile
    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select(
          "id, full_name, programme, cohort_id, enrollment_status"
        )
        .eq("id", user.id)
        .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Student profile not found." },
        { status: 404 }
      );
    }

    if (
      !profile.full_name ||
      !profile.programme ||
      profile.enrollment_status?.toLowerCase() !== "active"
    ) {
      return NextResponse.json(
        { error: "Your student enrolment is not active." },
        { status: 403 }
      );
    }

    // 3. Get published assessment
    const { data: assessment, error: assessmentError } =
      await supabase
        .from("assessments")
        .select(
          "id, title, course_id, cohort_id, total_marks, pass_mark"
        )
        .eq("id", assessmentId)
        .eq("status", "published")
        .single();

    if (assessmentError || !assessment) {
      return NextResponse.json(
        { error: "Assessment not found or unavailable." },
        { status: 404 }
      );
    }

    // 4. Check cohort access
    if (
      assessment.cohort_id &&
      assessment.cohort_id !== profile.cohort_id
    ) {
      return NextResponse.json(
        { error: "This assessment is not assigned to your cohort." },
        { status: 403 }
      );
    }

    // 5. Get examination questions and answer key
    const { data: questions, error: questionError } =
      await supabase
        .from("assessment_questions")
        .select(
          "id, correct_answer, marks, option_a, option_b, option_c, option_d"
        )
        .eq("assessment_id", assessmentId);

    if (questionError || !questions || questions.length === 0) {
      return NextResponse.json(
        { error: "No examination questions are available." },
        { status: 400 }
      );
    }

    // 6. Receive submitted answers
    const body = await request.json();
    const answers = body.answers;

    if (
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return NextResponse.json(
        { error: "Invalid examination answers." },
        { status: 400 }
      );
    }

    const questionIds = new Set(questions.map(q => q.id));

    if (
      Object.keys(answers).some(id => !questionIds.has(id)) ||
      Object.values(answers).some(
        answer =>
          typeof answer !== "string" ||
          !["A", "B", "C", "D"].includes(answer)
      )
    ) {
      return NextResponse.json(
        { error: "Invalid answer submission." },
        { status: 400 }
      );
    }

    // 7. Automatically mark examination
    let score = 0;

    for (const question of questions) {
      const selected = answers[question.id];

      if (
        selected &&
        selected === question.correct_answer.toUpperCase()
      ) {
        score += Number(question.marks || 1);
      }
    }

    const totalMarks = questions.reduce(
      (sum, question) => sum + Number(question.marks || 1),
      0
    );

    if (totalMarks <= 0) {
      return NextResponse.json(
        { error: "Invalid examination marking configuration." },
        { status: 400 }
      );
    }

    const passMark = Number(assessment.pass_mark ?? 50);
    const passed = score >= passMark;

    // 8. Determine next attempt number
    const { data: previousAttempts, error: attemptError } =
      await supabase
        .from("exam_results")
        .select("attempt_number")
        .eq("student_id", user.id)
        .eq("programme_name", profile.programme)
        .eq("cohort_id", profile.cohort_id);

    if (attemptError) {
      return NextResponse.json(
        { error: "Unable to retrieve examination attempts." },
        { status: 500 }
      );
    }

    const attemptNumber =
      Math.max(
        0,
        ...(previousAttempts || []).map(
          item => Number(item.attempt_number)
        )
      ) + 1;

    // 9. Save examination result
    const { data: result, error: saveError } =
      await supabase
        .from("exam_results")
        .insert({
          student_id: user.id,
          programme_name: profile.programme,
          cohort_id: profile.cohort_id,
          score,
          total_marks: totalMarks,
          pass_mark: passMark,
          passed,
          attempt_number: attemptNumber,
          submitted_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (saveError) {
      console.error("Exam result error:", saveError);

      return NextResponse.json(
        { error: "Unable to save examination result." },
        { status: 500 }
      );
    }

    // 10. Return result
    return NextResponse.json({
      success: true,
      message: passed
        ? "Congratulations! You passed the examination."
        : "You did not reach the required pass mark.",
      result: {
        score,
        total_marks: totalMarks,
        pass_mark: passMark,
        percentage: Math.round(
          (score / totalMarks) * 100
        ),
        passed,
        attempt_number: attemptNumber,
      },
    });

  } catch (error) {
    console.error("Examination submission error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
