import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing.");
  return createSupabaseAdmin<any>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function normalize(value: unknown) { return String(value ?? "").trim().toLowerCase(); }

async function authenticateAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { admin: null as any, userId: null as string | null, response: NextResponse.json({ success: false, error: "Administrator login is required." }, { status: 401 }) };
  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { admin: null as any, userId: null as string | null, response: NextResponse.json({ success: false, error: "Your session has expired." }, { status: 401 }) };
  const { data: profile, error: profileError } = await admin.from("profiles").select("id, role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile || !["admin", "super_admin"].includes(normalize(profile.role))) {
    return { admin: null as any, userId: null as string | null, response: NextResponse.json({ success: false, error: "Administrator access is required." }, { status: 403 }) };
  }
  return { admin, userId: data.user.id, response: null };
}

// GET: list submissions awaiting instructor review.
export async function GET(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;

    const { data: attempts, error: attemptsError } = await admin
      .from("skill_attempts")
      .select("id, student_id, scenario_id, status, score, max_score, pass_mark, is_late, started_at, submitted_at")
      .in("status", ["pending_review", "graded"])
      .order("submitted_at", { ascending: true })
      .limit(100);
    if (attemptsError) throw new Error(attemptsError.message);

    const attemptRows = attempts || [];
    const studentIds = [...new Set(attemptRows.map((row: any) => String(row.student_id)))];
    const scenarioIds = [...new Set(attemptRows.map((row: any) => String(row.scenario_id)))];
    const attemptIds = attemptRows.map((row: any) => String(row.id));

    const [profilesResult, scenariosResult, answersResult] = await Promise.all([
      studentIds.length ? admin.from("profiles").select("id, full_name, email, programme").in("id", studentIds) : Promise.resolve({ data: [], error: null }),
      scenarioIds.length ? admin.from("skill_scenarios").select("id, title, category").in("id", scenarioIds) : Promise.resolve({ data: [], error: null }),
      attemptIds.length ? admin.from("skill_attempt_answers").select("id, attempt_id, question_id, answer_text, awarded_points, instructor_feedback").in("attempt_id", attemptIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (profilesResult.error) throw new Error(profilesResult.error.message);
    if (scenariosResult.error) throw new Error(scenariosResult.error.message);
    if (answersResult.error) throw new Error(answersResult.error.message);

    const questionIds = [...new Set((answersResult.data || []).map((row: any) => String(row.question_id)))];
    const { data: questions, error: questionsError } = questionIds.length
      ? await admin.from("skill_questions").select("id, question_text, question_type, max_points, rubric, explanation").in("id", questionIds)
      : { data: [], error: null };
    if (questionsError) throw new Error(questionsError.message);

    const profiles = new Map<string, any>((profilesResult.data || []).map((row: any): [string, any] => [String(row.id), row]));
    const scenarios = new Map<string, any>((scenariosResult.data || []).map((row: any): [string, any] => [String(row.id), row]));
    const questionMap = new Map<string, any>((questions || []).map((row: any): [string, any] => [String(row.id), row]));
    const answersByAttempt = new Map<string, any[]>();
    for (const answer of answersResult.data || []) {
      const key = String(answer.attempt_id);
      if (!answersByAttempt.has(key)) answersByAttempt.set(key, []);
      answersByAttempt.get(key)!.push({ ...answer, question: questionMap.get(String(answer.question_id)) || null });
    }

    const reviewQueue = attemptRows.map((attempt: any) => ({
      ...attempt,
      student: profiles.get(String(attempt.student_id)) || { full_name: "Student", email: "" },
      scenario: scenarios.get(String(attempt.scenario_id)) || { title: "Skills scenario", category: "General" },
      answers: answersByAttempt.get(String(attempt.id)) || [],
    }));

    return NextResponse.json({
      success: true,
      reviewQueue,
      pendingCount: reviewQueue.filter((row: any) => row.status === "pending_review").length,
      gradedCount: reviewQueue.filter((row: any) => row.status === "graded").length,
      recordsLimitedTo: 100,
    }, { headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" } });
  } catch (error) {
    console.error("MedCraft admin skills lab GET error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to load skills reviews." }, { status: 500 });
  }
}

// PATCH: manually grade all written/documentation answers in a pending attempt.
export async function PATCH(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const reviewerId = auth.userId!;
    const body = await request.json().catch(() => ({}));
    const attemptId = String(body.attemptId || "").trim();
    const marks = Array.isArray(body.marks) ? body.marks : [];
    const overallFeedback = String(body.overallFeedback || "").trim().slice(0, 3000);

    if (!attemptId || marks.length === 0) {
      return NextResponse.json({ success: false, error: "Attempt ID and written response marks are required." }, { status: 400 });
    }

    const { data: attempt, error: attemptError } = await admin
      .from("skill_attempts")
      .select("id, scenario_id, status, score, max_score, pass_mark")
      .eq("id", attemptId)
      .maybeSingle();
    if (attemptError) throw new Error(attemptError.message);
    if (!attempt) return NextResponse.json({ success: false, error: "Attempt not found." }, { status: 404 });
    if (attempt.status !== "pending_review") return NextResponse.json({ success: false, error: "This attempt is not awaiting review." }, { status: 409 });

    const { data: answers, error: answersError } = await admin
      .from("skill_attempt_answers")
      .select("id, question_id, awarded_points")
      .eq("attempt_id", attemptId);
    if (answersError) throw new Error(answersError.message);
    const { data: questions, error: questionsError } = await admin
      .from("skill_questions")
      .select("id, question_type, max_points")
      .eq("scenario_id", attempt.scenario_id);
    if (questionsError) throw new Error(questionsError.message);

    const answerMap = new Map<string, any>((answers || []).map((row: any) => [String(row.id), row]));
    const questionMap = new Map<string, any>((questions || []).map((row: any): [string, any] => [String(row.id), row]));
    const writtenQuestions = new Set((questions || []).filter((question: any) => question.question_type !== "multiple_choice").map((question: any) => String(question.id)));
    const submitted = new Set<string>();

    for (const mark of marks) {
      const answerId = String(mark.answerId || "");
      const answer = answerMap.get(answerId);
      if (!answer || !writtenQuestions.has(String(answer.question_id))) {
        return NextResponse.json({ success: false, error: "A submitted review item does not belong to this attempt." }, { status: 400 });
      }
      const question = questionMap.get(String(answer.question_id));
      const points = Number(mark.awardedPoints);
      if (!Number.isInteger(points) || points < 0 || points > Number(question.max_points)) {
        return NextResponse.json({ success: false, error: `Marks must be between 0 and ${question.max_points}.` }, { status: 400 });
      }
      const { error: updateAnswerError } = await admin
        .from("skill_attempt_answers")
        .update({ awarded_points: points, instructor_feedback: String(mark.feedback || "").slice(0, 2000), updated_at: new Date().toISOString() })
        .eq("id", answerId)
        .eq("attempt_id", attemptId);
      if (updateAnswerError) throw new Error(updateAnswerError.message);
      submitted.add(String(answer.question_id));
    }

    if ([...writtenQuestions].some((questionId) => !submitted.has(questionId))) {
      return NextResponse.json({ success: false, error: "Please mark every written and documentation response before finalising this attempt." }, { status: 400 });
    }

    const { data: finalAnswers, error: finalAnswersError } = await admin
      .from("skill_attempt_answers")
      .select("awarded_points")
      .eq("attempt_id", attemptId);
    if (finalAnswersError) throw new Error(finalAnswersError.message);
    const score = (finalAnswers || []).reduce((sum: number, row: any) => sum + Number(row.awarded_points || 0), 0);
    const maxScore = Number(attempt.max_score || 0);
    const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;
    const passed = percentage >= Number(attempt.pass_mark);

    const { error: updateAttemptError } = await admin
      .from("skill_attempts")
      .update({
        status: "graded",
        score,
        passed,
        graded_at: new Date().toISOString(),
        reviewed_by: reviewerId,
        instructor_feedback: overallFeedback || null,
      })
      .eq("id", attemptId)
      .eq("status", "pending_review");
    if (updateAttemptError) throw new Error(updateAttemptError.message);

    return NextResponse.json({ success: true, score, maxScore, percentage: Math.round(percentage), passed, message: passed ? "Practical assessment passed and review saved." : "Review saved. The student did not meet the pass mark." });
  } catch (error) {
    console.error("MedCraft admin skills lab PATCH error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to save assessment review." }, { status: 500 });
  }
}
