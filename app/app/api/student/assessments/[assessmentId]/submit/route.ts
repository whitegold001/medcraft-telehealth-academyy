
import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/student/get-authenticated-student";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ assessmentId: string }> }
) {
  try {
    const { assessmentId } = await params;

    const {
      supabase,
      student,
      error,
      status,
    } = await getAuthenticatedStudent();

    if (!student) {
      return NextResponse.json({ error }, { status });
    }

    const body = await request.json();
    const answers = body?.answers;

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
    type AssessmentQuestion = {
  id: string;
  assessment_id: string;
  question_text: string;
  correct_answer: string;
  marks: number | null;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
};

    const { data: assessment, error: assessmentError } =
      await supabase
        .from("assessments")
        .select("*")
        .eq("id", assessmentId)
        .eq("status", "published")
        .single();

    if (assessmentError || !assessment) {
      return NextResponse.json(
        { error: "Assessment unavailable." },
        { status: 404 }
      );
    }

    if (
      assessment.cohort_id &&
      assessment.cohort_id !== student.cohort_id
    ) {
      return NextResponse.json(
        { error: "You are not assigned to this assessment." },
        { status: 403 }
      );
    }

    if (
      assessment.course_id &&
      assessment.course_id !== student.course_id
    ) {
      return NextResponse.json(
        { error: "You are not assigned to this programme." },
        { status: 403 }
      );
    }
const { data, error: questionError } = await supabase
  .from("assessment_questions")
  .select(
    "id, assessment_id, question_text, correct_answer, marks, option_a, option_b, option_c, option_d"
  )
  .eq("assessment_id", assessmentId);

if (questionError || !data || data.length === 0) {
  return NextResponse.json(
    { error: "No examination questions are available." },
    { status: 400 }
  );
}

const questions: AssessmentQuestion[] = data;
    const questionIds = new Set(questions.map(q => q.id));

    for (const [id, answer] of Object.entries(answers)) {
      if (
        !questionIds.has(id) ||
        typeof answer !== "string" ||
        !["A", "B", "C", "D"].includes(answer)
      ) {
        return NextResponse.json(
          { error: "Invalid answer submission." },
          { status: 400 }
        );
      }
    }

    let score = 0;

    for (const question of questions) {
      if (
        answers[question.id] ===
        question.correct_answer.toUpperCase()
      ) {
        score += Number(question.marks ?? 1);
      }
    }

    const totalMarks = questions.reduce(
      (sum, q) => sum + Number(q.marks ?? 1),
      0
    );

    if (
      totalMarks <= 0 ||
      totalMarks !== Number(assessment.total_marks)
    ) {
      return NextResponse.json(
        { error: "Assessment marking configuration is invalid." },
        { status: 400 }
      );
    }

    const passMark = Number(assessment.pass_mark ?? 50);
    const percentage = (score / totalMarks) * 100;
    const passed = score >= passMark;

    // Determine the next attempt for this student.
    const { data: previous, error: previousError } =
      await supabase
        .from("assessment_results")
        .select("attempt_number")
        .eq("assessment_id", assessmentId)
        .eq("student_id", student.id)
        .order("attempt_number", { ascending: false })
        .limit(1);

    if (previousError) throw previousError;

    const attemptNumber =
      Number(previous?.[0]?.attempt_number ?? 0) + 1;

    // Every submission creates a new result.
    const { data: result, error: saveError } =
      await supabase
        .from("assessment_results")
        .insert({
          assessment_id: assessmentId,
          student_id: student.id,
          score,
          total_marks: totalMarks,
          percentage: Math.round(percentage * 100) / 100,
          result_status: passed ? "passed" : "failed",
          attempt_number: attemptNumber,
          submitted_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (saveError) throw saveError;

    return NextResponse.json({
      success: true,
      message: passed
        ? "Congratulations! You passed."
        : "You did not reach the required pass mark.",
      result: {
        id: result.id,
        score,
        total_marks: totalMarks,
        pass_mark: passMark,
        percentage: Math.round(percentage),
        passed,
        attempt_number: attemptNumber,
      },
    });
  } catch (error) {
    console.error("Examination submission error:", error);

    return NextResponse.json(
      { error: "Unable to submit examination. Please try again." },
      { status: 500 }
    );
  }
}
