
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Clock,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Send,
  Loader2,
  BookOpen,
} from "lucide-react";

type Assessment = {
  id: string;
  title: string;
  description: string | null;
  total_marks: number;
  pass_mark: number;
  duration_minutes: number;
  status: string;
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

type ExamResult = {
  score: number;
  total_marks: number;
  pass_mark: number;
  percentage: number;
  passed: boolean;
  attempt_number: number;
};

type SubmittedAnswers = Record<string, string>;

function StudentAssessmentContent() {
  const params = useParams<{ assessmentId: string }>();
  const router = useRouter();
  const assessmentId = params.assessmentId;

  // Create one Supabase client for this component.
  const supabase = useMemo(() => createClient(), []);

  // Examination states.
  const [assessment, setAssessment] =
    useState<Assessment | null>(null);

  const [questions, setQuestions] =
    useState<Question[]>([]);

  const [answers, setAnswers] =
    useState<SubmittedAnswers>({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExamResult | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [started, setStarted] = useState(false);

  // Load examination and questions.
  const loadAssessment = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.push("/login");
        return;
      }

      // Retrieve student profile.
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("id, enrollment_status, cohort_id")
          .eq("id", user.id)
          .single();

      if (profileError || !profile) {
        throw new Error(
          "Your student profile could not be found."
        );
      }

      if (
        profile.enrollment_status?.toLowerCase() !== "active"
      ) {
        throw new Error("Your enrolment is not active.");
      }

      // Retrieve published assessment.
      const {
        data: assessmentData,
        error: assessmentError,
      } = await supabase
        .from("assessments")
        .select(
          "id, title, description, total_marks, pass_mark, duration_minutes, status, cohort_id"
        )
        .eq("id", assessmentId)
        .eq("status", "published")
        .single();

      if (assessmentError || !assessmentData) {
        throw new Error(
          "Assessment not found or unavailable."
        );
      }

      // Verify student's cohort.
      if (
        assessmentData.cohort_id &&
        assessmentData.cohort_id !== profile.cohort_id
      ) {
        throw new Error(
          "This examination is not assigned to your cohort."
        );
      }

      // Retrieve examination questions.
      const {
        data: questionData,
        error: questionError,
      } = await supabase
        .from("assessment_questions")
        .select(
          "id, question_text, option_a, option_b, option_c, option_d, marks, question_order"
        )
        .eq("assessment_id", assessmentId)
        .order("question_order", { ascending: true });

      if (questionError) {
        throw new Error(questionError.message);
      }

      if (!questionData || questionData.length === 0) {
        throw new Error(
          "No questions are available for this examination."
        );
      }

      setAssessment(assessmentData);
      setQuestions(questionData);

      setTimeLeft(
        Number(assessmentData.duration_minutes || 30) * 60
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load examination."
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId, router, supabase]);

  useEffect(() => {
    loadAssessment();
  }, [loadAssessment]);

  // Submit examination.
  const submitExam = useCallback(async () => {
    if (submitting || result || !assessment) return;

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `/api/student/assessments/${assessmentId}/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ answers }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Examination submission failed."
        );
      }

      setResult(data.result);
      setStarted(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit examination."
      );
    } finally {
      setSubmitting(false);
    }
  }, [
    answers,
    assessment,
    assessmentId,
    result,
    submitting,
  ]);

  // Examination countdown.
  useEffect(() => {
    if (!started || result || submitting) return;

    const timer = setInterval(() => {
      setTimeLeft((previous) => {
        if (previous <= 1) {
          clearInterval(timer);
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [started, result, submitting]);

  // Automatically submit when time expires.
  useEffect(() => {
    if (
      started &&
      timeLeft === 0 &&
      !result &&
      !submitting
    ) {
      submitExam();
    }
  }, [
    started,
    timeLeft,
    result,
    submitting,
    submitExam,
  ]);

  // Format countdown.
  function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }

  // Select answer.
  function selectAnswer(
    questionId: string,
    answer: string
  ) {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: answer,
    }));
  }

  // Confirm submission.
  function confirmSubmission() {
    const unanswered =
      questions.length - Object.keys(answers).length;

    const message =
      unanswered > 0
        ? `You have ${unanswered} unanswered question(s). Submit anyway?`
        : "Are you sure you want to submit your examination?";

    if (window.confirm(message)) {
      submitExam();
    }
  }

  // Loading screen.
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <Loader2
          className="animate-spin text-[#082C8B]"
          size={35}
        />
      </main>
    );
  }

  // Examination result screen.
  if (result) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-5 sm:p-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          {result.passed ? (
            <CheckCircle
              className="mx-auto mb-5 text-green-600"
              size={65}
            />
          ) : (
            <AlertCircle
              className="mx-auto mb-5 text-red-500"
              size={65}
            />
          )}

          <h1 className="text-3xl font-bold text-[#082C8B]">
            {result.passed
              ? "Congratulations!"
              : "Examination Completed"}
          </h1>

          <p className="mt-3 text-gray-600">
            {result.passed
              ? "You have successfully passed your examination."
              : "You did not reach the required pass mark. Please review your learning materials."}
          </p>

          <div className="my-8 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-blue-50 p-5">
              <p className="text-sm text-gray-600">
                Your Score
              </p>
              <p className="mt-2 text-3xl font-bold text-[#082C8B]">
                {result.score}/{result.total_marks}
              </p>
            </div>

            <div className="rounded-xl bg-teal-50 p-5">
              <p className="text-sm text-gray-600">
                Percentage
              </p>
              <p className="mt-2 text-3xl font-bold text-teal-700">
                {result.percentage}%
              </p>
            </div>

            <div className="rounded-xl bg-gray-50 p-5">
              <p className="text-sm text-gray-600">
                Pass Mark
              </p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {result.pass_mark}
              </p>
            </div>

            <div className="rounded-xl bg-gray-50 p-5">
              <p className="text-sm text-gray-600">
                Attempt Number
              </p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {result.attempt_number}
              </p>
            </div>
          </div>

          <p className="mb-6 font-semibold">
            Status:{" "}
            <span
              className={
                result.passed
                  ? "text-green-600"
                  : "text-red-600"
              }
            >
              {result.passed ? "PASSED" : "NOT PASSED"}
            </span>
          </p>

          <Link
            href="/student/dashboard"
            className="inline-flex items-center justify-center rounded-lg bg-[#082C8B] px-7 py-3 font-semibold text-white hover:bg-blue-900"
          >
            Return to Student Dashboard
          </Link>
        </div>
      </main>
    );
  }

  // Error screen.
  if (error && !assessment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-5">
        <div className="max-w-lg rounded-xl border border-red-200 bg-white p-7 text-center">
          <AlertCircle
            className="mx-auto mb-4 text-red-500"
            size={40}
          />

          <p className="font-semibold text-gray-800">
            {error}
          </p>

          <Link
            href="/student/dashboard"
            className="mt-5 inline-block font-semibold text-[#082C8B]"
          >
            Return to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  if (!assessment) return null;

  // Examination interface.
  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-4xl">

        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={17} />
          Student Dashboard
        </Link>

        <header className="mb-7 rounded-xl border border-gray-200 bg-white p-6">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#082C8B] sm:text-3xl">
            {assessment.title}
          </h1>

          {assessment.description && (
            <p className="mt-3 text-gray-600">
              {assessment.description}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-4 text-sm text-gray-600">
            <span className="flex items-center gap-2">
              <BookOpen size={17} />
              {questions.length} Questions
            </span>

            <span className="flex items-center gap-2">
              <Clock size={17} />
              {assessment.duration_minutes} Minutes
            </span>

            <span>
              Pass Mark: {assessment.pass_mark}
            </span>
          </div>
        </header>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {!started ? (
          <section className="rounded-xl border border-gray-200 bg-white p-7">
            <h2 className="text-xl font-bold text-[#082C8B]">
              Examination Instructions
            </h2>

            <ul className="mt-5 list-disc space-y-3 pl-5 text-gray-700">
              <li>Read every question carefully.</li>
              <li>Select the most appropriate answer.</li>
              <li>Each question carries the marks assigned to it.</li>
              <li>Your examination will be marked automatically.</li>
              <li>Your result will be saved to your student record.</li>
              <li>Ensure you submit before the countdown reaches zero.</li>
            </ul>

            <button
              onClick={() => setStarted(true)}
              className="mt-8 w-full rounded-lg bg-[#082C8B] px-6 py-4 font-semibold text-white hover:bg-blue-900"
            >
              Start Examination
            </button>
          </section>
        ) : (
          <>
            <div className="sticky top-2 z-10 mb-6 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div>
                <p className="text-xs text-gray-500">
                  Time Remaining
                </p>

                <p
                  className={`text-2xl font-bold ${
                    timeLeft <= 300
                      ? "text-red-600"
                      : "text-[#082C8B]"
                  }`}
                >
                  {formatTime(timeLeft)}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-gray-500">
                  Answered
                </p>

                <p className="text-xl font-bold text-teal-700">
                  {Object.keys(answers).length}/{questions.length}
                </p>
              </div>
            </div>

            <div className="space-y-5">
              {questions.map((question, index) => {
                const options = [
                  {
                    key: "A",
                    value: question.option_a,
                  },
                  {
                    key: "B",
                    value: question.option_b,
                  },
                  {
                    key: "C",
                    value: question.option_c,
                  },
                  {
                    key: "D",
                    value: question.option_d,
                  },
                ].filter(
                  (
                    option
                  ): option is {
                    key: string;
                    value: string;
                  } => Boolean(option.value?.trim())
                );

                return (
                  <article
                    key={question.id}
                    className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
                  >
                    <div className="mb-4 flex justify-between gap-3">
                      <h2 className="font-bold text-gray-900">
                        Question {index + 1}
                      </h2>

                      <span className="text-sm font-semibold text-teal-700">
                        {question.marks ?? 1} Mark(s)
                      </span>
                    </div>

                    <p className="mb-5 leading-relaxed text-gray-800">
                      {question.question_text}
                    </p>

                    <div className="space-y-3">
                      {options.map((option) => (
                        <label
                          key={option.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition ${
                            answers[question.id] === option.key
                              ? "border-[#12B6AE] bg-teal-50"
                              : "border-gray-200 hover:border-teal-400"
                          }`}
                        >
                          <input
                            type="radio"
                            name={question.id}
                            value={option.key}
                            checked={
                              answers[question.id] === option.key
                            }
                            onChange={() =>
                              selectAnswer(
                                question.id,
                                option.key
                              )
                            }
                            className="mt-1 accent-[#12B6AE]"
                          />

                          <span className="font-semibold">
                            {option.key}.
                          </span>

                          <span>{option.value}</span>
                        </label>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-8 rounded-xl border border-gray-200 bg-white p-6">
              <p className="mb-4 text-sm text-gray-600">
                You have answered{" "}
                {Object.keys(answers).length} out of{" "}
                {questions.length} questions.
              </p>

              <button
                onClick={confirmSubmission}
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-6 py-4 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="animate-spin"
                      size={19}
                    />
                    Submitting Examination...
                  </>
                ) : (
                  <>
                    <Send size={19} />
                    Submit Examination
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

// Main page.
export default function StudentAssessmentPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="text-center">
            <Loader2
              className="mx-auto mb-3 animate-spin text-[#082C8B]"
              size={30}
            />
            <p className="font-semibold text-[#082C8B]">
              Loading examination...
            </p>
          </div>
        </main>
      }
    >
      <StudentAssessmentContent />
    </Suspense>
  );
}
