import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

const XP_DESCRIPTION = "This training lab uses fictional cases only. Do not enter real patient information.";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) throw new Error("Supabase server configuration is missing.");
  return createSupabaseAdmin<any>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function normalize(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

async function authenticateStudent(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Student login is required." }, { status: 401 }) };

  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Your session has expired. Please sign in again." }, { status: 401 }) };

  const { data: profile, error: profileError } = await admin
    .from("profiles").select("id, role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile || normalize(profile.role) !== "student") {
    return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Student portal access is required." }, { status: 403 }) };
  }
  return { admin, studentId: data.user.id, response: null };
}

// GET /api/student/skills-lab
// GET /api/student/skills-lab?scenarioId=<uuid>
export async function GET(request: Request) {
  await connection();
  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const studentId = auth.studentId!;
    const scenarioId = new URL(request.url).searchParams.get("scenarioId");

    if (scenarioId) {
      const { data: scenario, error: scenarioError } = await admin
        .from("skill_scenarios")
        .select("id, slug, title, category, level, description, instructions, patient_case, time_limit_minutes, pass_mark")
        .eq("id", scenarioId)
        .eq("is_published", true)
        .maybeSingle();
      if (scenarioError) throw new Error(scenarioError.message);
      if (!scenario) return NextResponse.json({ success: false, error: "This skills scenario is unavailable." }, { status: 404 });

      const [{ data: questions, error: questionError }, { data: attempts, error: attemptError }] = await Promise.all([
        admin.from("skill_questions")
          .select("id, question_order, question_type, question_text, options, max_points")
          .eq("scenario_id", scenarioId)
          .order("question_order", { ascending: true }),
        admin.from("skill_attempts")
          .select("id, status, score, max_score, passed, is_late, started_at, submitted_at, graded_at, instructor_feedback")
          .eq("student_id", studentId)
          .eq("scenario_id", scenarioId)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);
      if (questionError) throw new Error(questionError.message);
      if (attemptError) throw new Error(attemptError.message);

      return NextResponse.json({
        success: true,
        safetyNotice: XP_DESCRIPTION,
        scenario,
        questions: questions || [],
        attempts: attempts || [],
      }, { headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" } });
    }

    const [{ data: scenarios, error: scenarioError }, { data: attempts, error: attemptError }] = await Promise.all([
      admin.from("skill_scenarios")
        .select("id, slug, title, category, level, description, time_limit_minutes, pass_mark")
        .eq("is_published", true)
        .order("category", { ascending: true })
        .order("title", { ascending: true }),
      admin.from("skill_attempts")
        .select("id, scenario_id, status, score, max_score, passed, is_late, submitted_at, graded_at, created_at")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (scenarioError) throw new Error(scenarioError.message);
    if (attemptError) throw new Error(attemptError.message);

    const attemptRows = attempts || [];
    const completed = attemptRows.filter((row: any) => row.status === "graded");
    const passedCount = completed.filter((row: any) => row.passed === true).length;
    const scenarioStats = (scenarios || []).map((scenario: any) => {
      const records = attemptRows.filter((attempt: any) => attempt.scenario_id === scenario.id);
      const latest = records[0] || null;
      return {
        ...scenario,
        attemptCount: records.length,
        latestAttempt: latest ? {
          id: latest.id,
          status: latest.status,
          score: latest.score,
          max_score: latest.max_score,
          passed: latest.passed,
          submitted_at: latest.submitted_at,
        } : null,
      };
    });

    return NextResponse.json({
      success: true,
      safetyNotice: XP_DESCRIPTION,
      scenarios: scenarioStats,
      summary: {
        attempts: attemptRows.length,
        gradedAttempts: completed.length,
        passedAttempts: passedCount,
        pendingReview: attemptRows.filter((row: any) => row.status === "pending_review").length,
        averageScore: completed.length
          ? Math.round(completed.reduce((sum: number, row: any) => sum + (row.max_score ? (row.score / row.max_score) * 100 : 0), 0) / completed.length)
          : null,
      },
      recentAttempts: attemptRows.slice(0, 8),
    }, { headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" } });
  } catch (error) {
    console.error("MedCraft student skills lab GET error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to load the skills lab." }, { status: 500 });
  }
}

// POST action=start  { scenarioId }
// POST action=submit { attemptId, answers: { [questionId]: string } }
export async function POST(request: Request) {
  await connection();
  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const studentId = auth.studentId!;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "start") {
      const scenarioId = String(body.scenarioId || "").trim();
      if (!scenarioId) return NextResponse.json({ success: false, error: "Scenario ID is required." }, { status: 400 });
      const { data: scenario, error: scenarioError } = await admin
        .from("skill_scenarios")
        .select("id, pass_mark")
        .eq("id", scenarioId)
        .eq("is_published", true)
        .maybeSingle();
      if (scenarioError) throw new Error(scenarioError.message);
      if (!scenario) return NextResponse.json({ success: false, error: "This scenario is not available." }, { status: 404 });

      const { data: questions, error: questionError } = await admin
        .from("skill_questions").select("id, max_points").eq("scenario_id", scenarioId);
      if (questionError) throw new Error(questionError.message);
      if (!questions?.length) return NextResponse.json({ success: false, error: "This scenario has no questions yet." }, { status: 409 });

      const maxScore = questions.reduce((sum: number, question: any) => sum + Number(question.max_points || 0), 0);
      const { data: attempt, error: insertError } = await admin
        .from("skill_attempts")
        .insert({ student_id: studentId, scenario_id: scenarioId, status: "in_progress", max_score: maxScore, pass_mark: scenario.pass_mark })
        .select("id, started_at, status, max_score")
        .single();
      if (insertError) throw new Error(insertError.message);
      return NextResponse.json({ success: true, attempt }, { status: 201 });
    }

    if (action === "abandon") {
      const attemptId = String(body.attemptId || "").trim();
      if (!attemptId) return NextResponse.json({ success: false, error: "Attempt ID is required." }, { status: 400 });
      const { data, error } = await admin
        .from("skill_attempts")
        .update({ status: "abandoned" })
        .eq("id", attemptId)
        .eq("student_id", studentId)
        .eq("status", "in_progress")
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, abandoned: Boolean(data) });
    }

    if (action === "submit") {
      const attemptId = String(body.attemptId || "").trim();
      const rawAnswers = body.answers && typeof body.answers === "object" ? body.answers : {};
      if (!attemptId) return NextResponse.json({ success: false, error: "Attempt ID is required." }, { status: 400 });

      const { data: attempt, error: attemptError } = await admin
        .from("skill_attempts")
        .select("id, scenario_id, status, started_at, pass_mark")
        .eq("id", attemptId)
        .eq("student_id", studentId)
        .maybeSingle();
      if (attemptError) throw new Error(attemptError.message);
      if (!attempt) return NextResponse.json({ success: false, error: "Assessment attempt not found." }, { status: 404 });
      if (attempt.status !== "in_progress") return NextResponse.json({ success: false, error: "This attempt has already been submitted." }, { status: 409 });

      const { data: scenario, error: scenarioError } = await admin
        .from("skill_scenarios")
        .select("id, time_limit_minutes")
        .eq("id", attempt.scenario_id)
        .single();
      if (scenarioError) throw new Error(scenarioError.message);

      const { data: questions, error: questionError } = await admin
        .from("skill_questions")
        .select("id, question_type, correct_answer, max_points, explanation")
        .eq("scenario_id", attempt.scenario_id);
      if (questionError) throw new Error(questionError.message);

      const questionIds = new Set((questions || []).map((question: any) => String(question.id)));
      const suppliedIds = Object.keys(rawAnswers);
      const unknownIds = suppliedIds.filter((id) => !questionIds.has(id));
      if (unknownIds.length) return NextResponse.json({ success: false, error: "One or more submitted answers do not belong to this scenario." }, { status: 400 });

      let objectiveScore = 0;
      let manualReviewRequired = false;
      const answerRows = (questions || []).map((question: any) => {
        const answerText = String(rawAnswers[question.id] ?? "").slice(0, 5000).trim();
        if (question.question_type === "multiple_choice") {
          const correct = normalize(answerText) === normalize(question.correct_answer);
          const points = correct ? Number(question.max_points) : 0;
          objectiveScore += points;
          return {
            attempt_id: attemptId,
            question_id: question.id,
            answer_text: answerText,
            awarded_points: points,
            instructor_feedback: null,
          };
        }
        manualReviewRequired = true;
        return {
          attempt_id: attemptId,
          question_id: question.id,
          answer_text: answerText,
          awarded_points: null,
          instructor_feedback: null,
        };
      });

      const startedAt = new Date(attempt.started_at).getTime();
      const elapsedMinutes = (Date.now() - startedAt) / 60000;
      const isLate = elapsedMinutes > Number(scenario.time_limit_minutes) + 2;
      const status = manualReviewRequired ? "pending_review" : "graded";
      const maxScore = (questions || []).reduce((sum: number, question: any) => sum + Number(question.max_points || 0), 0);
      const passed = status === "graded" ? (maxScore > 0 && (objectiveScore / maxScore) * 100 >= Number(attempt.pass_mark)) : null;

      const { error: answersError } = await admin
        .from("skill_attempt_answers")
        .upsert(answerRows, { onConflict: "attempt_id,question_id" });
      if (answersError) throw new Error(`Unable to save responses: ${answersError.message}`);

      const { error: updateError } = await admin
        .from("skill_attempts")
        .update({
          status,
          score: objectiveScore,
          max_score: maxScore,
          passed,
          is_late: isLate,
          submitted_at: new Date().toISOString(),
          graded_at: status === "graded" ? new Date().toISOString() : null,
        })
        .eq("id", attemptId)
        .eq("student_id", studentId);
      if (updateError) throw new Error(`Unable to finalise attempt: ${updateError.message}`);

      const resultReview = status === "graded"
        ? (questions || []).filter((question: any) => question.question_type === "multiple_choice").map((question: any) => ({
            questionId: question.id,
            correctAnswer: question.correct_answer,
            explanation: question.explanation,
          }))
        : [];

      return NextResponse.json({
        success: true,
        status,
        objectiveScore,
        maxScore,
        passed,
        isLate,
        manualReviewRequired,
        resultReview,
        message: manualReviewRequired
          ? "Your practical responses have been submitted for instructor review. Your final result will appear after marking."
          : (passed ? "Congratulations! You passed this skills assessment." : "Your result is ready. Review the explanations and practise again."),
      });
    }

    return NextResponse.json({ success: false, error: "Unsupported skills lab action." }, { status: 400 });
  } catch (error) {
    console.error("MedCraft student skills lab POST error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to process this skills assessment." }, { status: 500 });
  }
}
