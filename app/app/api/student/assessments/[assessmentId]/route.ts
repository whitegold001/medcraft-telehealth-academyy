
import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/student/get-authenticated-student";

export async function GET(
  _request: Request,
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

    const { data: assessment, error: assessmentError } =
      await supabase
        .from("assessments")
        .select(`
          id,
          title,
          description,
          assessment_type,
          total_marks,
          pass_mark,
          duration_minutes,
          cohort_id,
          course_id,
          status
        `)
        .eq("id", assessmentId)
        .eq("status", "published")
        .maybeSingle();

    if (assessmentError || !assessment) {
      return NextResponse.json(
        { error: "Assessment not found or unavailable." },
        { status: 404 }
      );
    }

    if (
      assessment.cohort_id &&
      assessment.cohort_id !== student.cohort_id
    ) {
      return NextResponse.json(
        { error: "This assessment is not assigned to your cohort." },
        { status: 403 }
      );
    }

    if (
      assessment.course_id &&
      assessment.course_id !== student.course_id
    ) {
      return NextResponse.json(
        { error: "This assessment is not assigned to your programme." },
        { status: 403 }
      );
    }

    const { data: questions, error: questionError } =
      await supabase
        .from("assessment_questions")
        .select(`
          id,
          question_text,
          option_a,
          option_b,
          option_c,
          option_d,
          marks,
          question_order
        `)
        .eq("assessment_id", assessmentId)
        .order("question_order", { ascending: true });

    if (questionError) {
      throw questionError;
    }

    if (!questions?.length) {
      return NextResponse.json(
        { error: "This assessment has no questions yet." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      assessment,
      questions,
    });
  } catch (error) {
    console.error("Assessment retrieval error:", error);

    return NextResponse.json(
      { error: "Unable to load examination." },
      { status: 500 }
    );
  }
}
