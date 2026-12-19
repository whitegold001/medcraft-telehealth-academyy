
"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type Question = {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
  marks: number;
  question_order: number;
};

type Assessment = {
  id: string;
  title: string;
  description: string | null;
  total_marks: number;
  pass_mark: number;
  duration_minutes: number;
};

type Result = {
  score: number;
  total_marks: number;
  pass_mark: number;
  percentage: number;
  passed: boolean;
  attempt_number: number;
};

function ExaminationContent() {
  const params = useParams<{ assessmentId: string }>();
  const router = useRouter();
  const assessmentId = params.assessmentId;

  const [assessment, setAssessment] =
    useState<Assessment | null>(null);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch(
          `/api/student/assessments/${assessmentId}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load assessment.");
        }

        setAssessment(data.assessment);
        setQuestions(data.questions);
        setSeconds(
          Number(data.assessment.duration_minutes || 30) * 60
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load assessment."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [assessmentId]);

  const submitExam = useCallback(async () => {
    if (submitting || result) return;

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

      if (!response.ok) {
        throw new Error(data.error || "Submission failed.");
      }

      setResult(data.result);
      setStarted(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  }, [assessmentId, answers, submitting, result]);

  useEffect(() => {
    if (!started || result || submitting) return;

    const timer = window.setInterval(() => {
      setSeconds(previous => {
        if (previous <= 1) {
          window.clearInterval(timer);
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [started, result, submitting]);

  useEffect(() => {
    if (started && seconds === 0 && !result && !submitting) {
      void submitExam();
    }
  }, [started, seconds, result, submitting, submitExam]);

  const formatTime = (value: number) => {
    const minutes = Math.floor(value / 60);
    const remaining = value % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remaining
    ).padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <RefreshCw className="animate-spin text-[#082C8B]" size={36} />
      </main>
    );
  }

  if (error && !assessment) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-8">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8">
          <AlertCircle className="mb-4 text-red-500" size={35} />
          <h1 className="text-xl font-bold text-[#082C8B]">
            Unable to Open Assessment
          </h1>
          <p className="mt-3 text-gray-600">{error}</p>
          <Link href="/student/assessments"
            className="mt-6 inline-block font-bold text-[#082C8B]">
            Return to Assessments
          </Link>
        </div>
      </main>
    );
  }

  if (result) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-5">
        <div className="mx-auto mt-12 max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
          <CheckCircle2
            className="mx-auto mb-5 text-[#12B6AE]"
            size={60}
          />

          <h1 className="text-2xl font-extrabold text-[#082C8B]">
            Examination Submitted
          </h1>

          <p className="mt-3 text-gray-600">
            {result.passed
              ? "Congratulations! You passed."
              : "You did not reach the required pass mark."}
          </p>

          <div className="my-8 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-blue-50 p-5">
              <p className="text-sm text-gray-500">Your Score</p>
              <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                {result.score}/{result.total_marks}
              </p>
            </div>

            <div className="rounded-xl bg-teal-50 p-5">
              <p className="text-sm text-gray-500">Percentage</p>
              <p className="mt-2 text-3xl font-extrabold text-teal-700">
                {result.percentage}%
              </p>
            </div>
          </div>

          <p className="text-sm text-gray-600">
            Pass mark: {result.pass_mark}
          </p>

          <p className="mt-2 text-sm font-semibold text-gray-700">
            Attempt number: {result.attempt_number}
          </p>

          <Link
            href="/student/assessments"
            className="mt-8 block rounded-xl bg-[#082C8B] p-4 font-bold text-white"
          >
            Return to My Assessments
          </Link>
        </div>
      </main>
    );
  }

  if (!assessment || !questions.length) return null;

  const question = questions[current];

  const options = [
    ["A", question.option_a],
    ["B", question.option_b],
    ["C", question.option_c],
    ["D", question.option_d],
  ].filter((item): item is [string, string] => Boolean(item[1]));

  const answered = Object.keys(answers).length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 sm:p-8">
      <div className="mx-auto max-w-4xl">

        <Link
          href="/student/assessments"
          className="mb-6 inline-flex font-semibold text-[#082C8B]"
        >
          <ChevronLeft /> Exit Assessment
        </Link>

        <header className="mb-6 rounded-2xl bg-[#082C8B] p-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-wider text-teal-200">
                MEDCRAFT EXAMINATION
              </p>
              <h1 className="mt-3 text-2xl font-bold">
                {assessment.title}
              </h1>
            </div>

            <div className="rounded-xl bg-white/10 p-4 text-center">
              <Clock className="mx-auto mb-2 text-teal-300" />
              <p className="text-xs">Time Remaining</p>
              <p className="text-2xl font-extrabold tabular-nums">
                {formatTime(seconds)}
              </p>
            </div>
          </div>
        </header>

        {error && (
          <div className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {!started ? (
          <section className="rounded-2xl bg-white p-8 shadow-sm">
            <ClipboardList size={40} className="text-[#12B6AE]" />

            <h2 className="mt-5 text-2xl font-bold text-[#082C8B]">
              Examination Instructions
            </h2>

            <p className="mt-3 text-gray-600">
              {assessment.description || "Please read each question carefully before selecting your answer."}
            </p>

            <div className="my-6 space-y-3 text-sm text-gray-700">
              <p>Total Questions: {questions.length}</p>
              <p>Total Marks: {assessment.total_marks}</p>
              <p>Pass Mark: {assessment.pass_mark}</p>
              <p>Duration: {assessment.duration_minutes} minutes</p>
              <p>Attempts: Multiple attempts permitted.</p>
            </div>

            <button
              onClick={() => setStarted(true)}
              className="w-full rounded-xl bg-[#082C8B] p-4 font-bold text-white"
            >
              Start Examination
            </button>
          </section>
        ) : (
          <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="font-bold text-[#082C8B]">
                Question {current + 1} of {questions.length}
              </p>

              <p className="text-sm font-semibold text-teal-700">
                {answered} answered
              </p>
            </div>

            <div className="mb-7 h-2 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-[#12B6AE]"
                style={{
                  width: `${((current + 1) / questions.length) * 100}%`,
                }}
              />
            </div>

            <div className="flex justify-between gap-3">
              <h2 className="text-lg font-bold leading-8 text-gray-900">
                {question.question_text}
              </h2>

              <span className="whitespace-nowrap text-sm text-teal-700">
                {question.marks} marks
              </span>
            </div>

            <div className="mt-7 space-y-3">
              {options.map(([letter, value]) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() =>
                    setAnswers(previous => ({
                      ...previous,
                      [question.id]: letter,
                    }))
                  }
                  className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                    answers[question.id] === letter
                      ? "border-[#12B6AE] bg-teal-50 text-teal-900"
                      : "border-gray-200 hover:border-blue-300"
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 font-bold">
                    {letter}
                  </span>
                  {value}
                </button>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap justify-between gap-3">
              <button
                disabled={current === 0}
                onClick={() => setCurrent(value => value - 1)}
                className="inline-flex items-center gap-2 rounded-lg border px-5 py-3 disabled:opacity-40"
              >
                <ChevronLeft size={18} /> Previous
              </button>

              {current < questions.length - 1 ? (
                <button
                  onClick={() => setCurrent(value => value + 1)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-bold text-white"
                >
                  Next <ChevronRight size={18} />
                </button>
              ) : (
                <button
                  disabled={submitting}
                  onClick={() => {
                    if (window.confirm("Are you sure you want to submit your examination?")) {
                      void submitExam();
                    }
                  }}
                  className="rounded-lg bg-[#12B6AE] px-7 py-3 font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Examination"}
                </button>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
export default function ExaminationPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#12B6AE] border-t-transparent" />
            <p className="font-semibold text-[#082C8B]">
              Loading examination...
            </p>
          </div>
        </main>
      }
    >
      <ExaminationContent />
    </Suspense>
  );
}