
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Loader2,
  Send,
  AlertCircle,
  Trophy,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// =====================================================
// TYPES
// =====================================================

type Assessment = {
  id: string;
  title: string;
  description: string | null;
  total_marks: number | null;
  pass_mark: number | null;
  duration_minutes: number | null;
};

type Question = {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
  marks: number | null;
  question_order: number | null;
};

type Result = {
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
};

// =====================================================
// LOADING COMPONENT
// =====================================================

function AssessmentLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="text-center">
        <Loader2
          className="mx-auto animate-spin text-[#082C8B]"
          size={40}
        />
        <p className="mt-4 font-semibold text-slate-600">
          Loading assessment...
        </p>
      </div>
    </main>
  );
}

// =====================================================
// MAIN ASSESSMENT COMPONENT
// =====================================================

function StudentAssessmentContent() {
  const params = useParams<{ assessmentId: string }>();
  const router = useRouter();

  const assessmentId = params.assessmentId;

  const [supabase] = useState(() => createClient());

  const [assessment, setAssessment] =
    useState<Assessment | null>(null);

  const [questions, setQuestions] =
    useState<Question[]>([]);

  const [answers, setAnswers] =
    useState<Record<string, string>>({});

  const [result, setResult] =
    useState<Result | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // =====================================================
  // LOAD ASSESSMENT
  // =====================================================

  useEffect(() => {
    let active = true;

    async function loadAssessment() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.push("/student/login");
          return;
        }

        // Retrieve assessment

        const {
          data: assessmentData,
          error: assessmentError,
        } = await supabase
          .from("assessments")
          .select(
            "id, title, description, total_marks, pass_mark, duration_minutes"
          )
          .eq("id", assessmentId)
          .eq("status", "published")
          .maybeSingle();

        if (assessmentError) {
          throw assessmentError;
        }

        if (!assessmentData) {
          throw new Error(
            "This assessment is unavailable or has not been published."
          );
        }

        // Retrieve assessment questions

        const {
          data: questionData,
          error: questionError,
        } = await supabase
          .from("assessment_questions")
          .select(
            "id, question_text, option_a, option_b, option_c, option_d, marks, question_order"
          )
          .eq("assessment_id", assessmentId)
          .order("question_order", {
            ascending: true,
          });

        if (questionError) {
          throw questionError;
        }

        if (!questionData || questionData.length === 0) {
          throw new Error(
            "There are no questions in this assessment yet."
          );
        }

        // Check whether the student has already submitted.
        // The submission API must also enforce this check
        // using the linked students database record.

        const {
          data: previousResult,
          error: resultError,
        } = await supabase
          .from("assessment_results")
          .select("id")
          .eq("assessment_id", assessmentId)
          .eq("student_id", user.id)
          .not("submitted_at", "is", null)
          .limit(1)
          .maybeSingle();

        if (resultError) {
          throw resultError;
        }

        if (previousResult) {
          throw new Error(
            "You have already submitted this assessment."
          );
        }

        if (!active) return;

        setAssessment(assessmentData as Assessment);
        setQuestions(questionData as Question[]);

      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load this assessment."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (assessmentId) {
      void loadAssessment();
    }

    return () => {
      active = false;
    };
  }, [assessmentId, router, supabase]);

  // =====================================================
  // SELECT ANSWER
  // =====================================================

  function selectAnswer(
    questionId: string,
    answer: string
  ) {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: answer,
    }));

    setError("");
  }

  // =====================================================
  // SUBMIT ASSESSMENT
  // =====================================================

  async function submitAssessment() {
    if (submitting || !assessment) return;

    if (Object.keys(answers).length !== questions.length) {
      setError(
        "Please answer every question before submitting."
      );
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to submit your assessment? You cannot submit it again."
    );

    if (!confirmed) return;

    setSubmitting(true);
    setError("");

    try {
      // IMPORTANT:
      // This URL matches:
      // app/api/student/assessments/[assessmentId]/submit/route.ts

      const response = await fetch(
        `/api/student/assessments/${encodeURIComponent(
          assessmentId
        )}/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assessmentId,
            answers,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
            "Assessment submission failed."
        );
      }

      // Display submitted result

      setResult({
        score: Number(data.score),
        total_marks: Number(data.total_marks),
        percentage: Number(data.percentage),
        passed: Boolean(data.passed),
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your assessment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // =====================================================
  // LOADING STATE
  // =====================================================

  if (loading) {
    return <AssessmentLoading />;
  }

  // =====================================================
  // RESULT SCREEN
  // =====================================================

  if (result) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">

          <Trophy
            className="mx-auto text-[#12B6AE]"
            size={55}
          />

          <h1 className="mt-5 text-3xl font-extrabold text-[#082C8B]">
            Assessment Submitted
          </h1>

          <p className="mt-2 text-slate-500">
            Your assessment has been successfully submitted.
          </p>

          <div className="my-8 rounded-2xl bg-slate-50 p-6">

            <p className="text-sm font-semibold text-slate-500">
              Your Score
            </p>

            <p className="mt-2 text-5xl font-extrabold text-[#082C8B]">
              {result.percentage}%
            </p>

            <p className="mt-3 text-slate-600">
              {result.score} / {result.total_marks} marks
            </p>

            <div
              className={`mt-5 inline-flex rounded-full px-5 py-2 text-sm font-bold ${
                result.passed
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {result.passed ? "PASSED" : "NOT PASSED"}
            </div>

          </div>

          <Link
            href="/student/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-[#082C8B] px-7 py-3 font-bold text-white hover:bg-blue-900"
          >
            Return to Dashboard
          </Link>

        </div>
      </main>
    );
  }

  // =====================================================
  // ASSESSMENT ERROR SCREEN
  // =====================================================

  if (error && !assessment) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center">

          <AlertCircle
            className="mx-auto text-red-500"
            size={40}
          />

          <h1 className="mt-4 text-xl font-bold text-slate-800">
            Assessment unavailable
          </h1>

          <p className="mt-3 text-sm text-red-600">
            {error}
          </p>

          <Link
            href="/student/dashboard"
            className="mt-6 inline-block rounded-xl bg-[#082C8B] px-6 py-3 font-bold text-white"
          >
            Return to Dashboard
          </Link>

        </div>
      </main>
    );
  }

  if (!assessment) return null;

  // =====================================================
  // ASSESSMENT INTERFACE
  // =====================================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8">

      <div className="mx-auto max-w-4xl">

        {/* BACK BUTTON */}

        <Link
          href="/student/dashboard"
          className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        {/* ASSESSMENT HEADER */}

        <div className="rounded-3xl bg-[#082C8B] p-7 text-white md:p-10">

          <p className="text-sm font-semibold uppercase tracking-wider text-blue-200">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-4 text-3xl font-extrabold md:text-4xl">
            {assessment.title}
          </h1>

          {assessment.description && (
            <p className="mt-4 leading-7 text-blue-100">
              {assessment.description}
            </p>
          )}

          <div className="mt-7 flex flex-wrap gap-5 text-sm">

            <span className="flex items-center gap-2">
              <CheckCircle size={17} />
              {questions.length} Questions
            </span>

            <span className="flex items-center gap-2">
              <Trophy size={17} />
              {assessment.total_marks ?? 0} Total Marks
            </span>

            {assessment.duration_minutes && (
              <span className="flex items-center gap-2">
                <Clock size={17} />
                {assessment.duration_minutes} Minutes
              </span>
            )}

          </div>
        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* QUESTIONS */}

        <div className="mt-7 space-y-5">

          {questions.map((question, index) => {

            const options = [
              ["A", question.option_a],
              ["B", question.option_b],
              ["C", question.option_c],
              ["D", question.option_d],
            ].filter(
              (option): option is [string, string] =>
                Boolean(option[1])
            );

            return (
              <section
                key={question.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >

                <div className="flex items-start justify-between gap-4">

                  <h2 className="font-bold leading-7 text-slate-800">

                    <span className="mr-2 text-[#12B6AE]">
                      Question {index + 1}.
                    </span>

                    {question.question_text}

                  </h2>

                  <span className="whitespace-nowrap rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#082C8B]">
                    {question.marks ?? 1} mark(s)
                  </span>

                </div>

                {/* ANSWER OPTIONS */}

                <div className="mt-5 space-y-3">

                  {options.map(([letter, value]) => {

                    const selected =
                      answers[question.id] === letter;

                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() =>
                          selectAnswer(question.id, letter)
                        }
                        className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition ${
                          selected
                            ? "border-[#12B6AE] bg-teal-50"
                            : "border-slate-200 hover:border-[#12B6AE] hover:bg-slate-50"
                        }`}
                      >

                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                            selected
                              ? "bg-[#12B6AE] text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {letter}
                        </span>

                        <span className="text-sm text-slate-700">
                          {value}
                        </span>

                        {selected && (
                          <CheckCircle
                            className="ml-auto text-[#12B6AE]"
                            size={19}
                          />
                        )}

                      </button>
                    );
                  })}

                </div>

              </section>
            );
          })}

        </div>

        {/* SUBMISSION SECTION */}

        <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-6">

          <div className="flex items-center justify-between gap-3">

            <p className="text-sm font-semibold text-slate-600">
              Answered: {Object.keys(answers).length} of {questions.length}
            </p>

            <p className="text-sm font-bold text-[#082C8B]">
              {Math.round(
                (Object.keys(answers).length /
                  questions.length) *
                  100
              )}%
            </p>

          </div>

          {/* PROGRESS BAR */}

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">

            <div
              className="h-full rounded-full bg-[#12B6AE] transition-all duration-300"
              style={{
                width: `${
                  (Object.keys(answers).length /
                    questions.length) *
                  100
                }%`,
              }}
            />

          </div>

          {/* SUBMIT BUTTON */}

          <button
            type="button"
            onClick={submitAssessment}
            disabled={submitting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-4 font-bold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
          >

            {submitting ? (
              <>
                <Loader2
                  className="animate-spin"
                  size={19}
                />
                Submitting...
              </>
            ) : (
              <>
                <Send size={18} />
                Submit Assessment
              </>
            )}

          </button>

        </div>

      </div>

    </main>
  );
}

// =====================================================
// PAGE EXPORT WITH SUSPENSE
// =====================================================

export default function StudentAssessmentPage() {
  return (
    <Suspense fallback={<AssessmentLoading />}>
      <StudentAssessmentContent />
    </Suspense>
  );
}
