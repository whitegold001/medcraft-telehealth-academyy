
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,

} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  ClipboardList,
  Edit,
  Trash2,
  X,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Assessment = {
  id: string;
  title: string;
  total_marks: number | null;
  status: string | null;
};

type Question = {
  id: string;
  assessment_id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
  correct_answer: string;
  marks: number | null;
  question_order: number | null;
};

const emptyForm = {
  question_text: "",
  option_a: "",
  option_b: "",
  option_c: "",
  option_d: "",
  correct_answer: "A",
  marks: "1",
};

function AssessmentQuestionsContent() {
  const params = useParams<{ assessmentId: string }>();
  const assessmentId = params.assessmentId;

  const supabase = createClient();

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    if (!assessmentId) return;

    setLoading(true);
    setError("");

    try {
      const { data: assessmentData, error: assessmentError } =
        await supabase
          .from("assessments")
          .select("id,title,total_marks,status")
          .eq("id", assessmentId)
          .maybeSingle();

      if (assessmentError) throw assessmentError;

      if (!assessmentData) {
        throw new Error("Assessment not found.");
      }

      setAssessment(assessmentData as Assessment);

      const { data: questionData, error: questionError } =
        await supabase
          .from("assessment_questions")
          .select("*")
          .eq("assessment_id", assessmentId)
          .order("question_order", { ascending: true });

      if (questionError) throw questionError;

      setQuestions((questionData || []) as Question[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment questions."
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  function editQuestion(question: Question) {
    setEditingId(question.id);

    setForm({
      question_text: question.question_text,
      option_a: question.option_a || "",
      option_b: question.option_b || "",
      option_c: question.option_c || "",
      option_d: question.option_d || "",
      correct_answer: question.correct_answer,
      marks: String(question.marks ?? 1),
    });

    setShowForm(true);
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveQuestion(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (saving) return;

    const marks = Number(form.marks);

    if (!form.question_text.trim()) {
      setError("Enter the question text.");
      return;
    }

    if (!form.option_a.trim() || !form.option_b.trim()) {
      setError("Options A and B are required.");
      return;
    }

    if (!Number.isInteger(marks) || marks < 1) {
      setError("Marks must be a whole number greater than zero.");
      return;
    }

    if (
      ![
        ["A", form.option_a],
        ["B", form.option_b],
        ["C", form.option_c],
        ["D", form.option_d],
      ].some(([letter, option]) =>
        letter === form.correct_answer && String(option).trim()
      )
    ) {
      setError("The correct answer must have an available option.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      assessment_id: assessmentId,
      question_text: form.question_text.trim(),
      option_a: form.option_a.trim(),
      option_b: form.option_b.trim(),
      option_c: form.option_c.trim() || null,
      option_d: form.option_d.trim() || null,
      correct_answer: form.correct_answer,
      marks,
      question_order: editingId
        ? questions.find((q) => q.id === editingId)?.question_order ??
          questions.length + 1
        : questions.length + 1,
    };

    try {
      const result = editingId
        ? await supabase
            .from("assessment_questions")
            .update(payload)
            .eq("id", editingId)
            .eq("assessment_id", assessmentId)
        : await supabase
            .from("assessment_questions")
            .insert(payload);

      if (result.error) throw result.error;

      setMessage(
        editingId
          ? "Question updated successfully."
          : "Question added successfully."
      );

      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save question."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuestion(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this question? This action cannot be undone."
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("assessment_questions")
      .delete()
      .eq("id", id)
      .eq("assessment_id", assessmentId);

    if (deleteError) {
      setError("Unable to delete question: " + deleteError.message);
      return;
    }

    setMessage("Question deleted successfully.");
    await loadData();
  }

  const totalQuestionMarks = questions.reduce(
    (sum, question) => sum + Number(question.marks || 0),
    0
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <RefreshCw className="animate-spin text-[#082C8B]" size={38} />
      </main>
    );
  }

  if (!assessment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow">
          <AlertCircle className="mx-auto mb-4 text-amber-500" size={40} />
          <h1 className="text-xl font-bold text-[#082C8B]">
            Assessment Not Found
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {error || "This assessment could not be found."}
          </p>
          <Link
            href="/admin/assessments"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-bold text-white"
          >
            <ArrowLeft size={17} />
            Back to Assessments
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/admin/assessments"
          className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Back to Assessment Management
        </Link>

        <div className="mb-8 rounded-3xl bg-[#082C8B] p-7 text-white shadow-lg md:p-10">
          <div className="flex items-center gap-3">
            <ClipboardList className="text-[#12B6AE]" size={30} />
            <span className="text-sm font-bold tracking-wider text-teal-200">
              MEDCRAFT ASSESSMENT MANAGEMENT
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-extrabold md:text-3xl">
            Manage Assessment Questions
          </h1>

          <p className="mt-3 text-blue-100">
            {assessment.title}
          </p>

          <div className="mt-6 flex flex-wrap gap-4">
            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Total Questions</p>
              <p className="mt-1 text-2xl font-extrabold">
                {questions.length}
              </p>
            </div>

            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Question Marks</p>
              <p className="mt-1 text-2xl font-extrabold">
                {totalQuestionMarks}
              </p>
            </div>

            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Assessment Marks</p>
              <p className="mt-1 text-2xl font-extrabold">
                {assessment.total_marks ?? 0}
              </p>
            </div>
          </div>
        </div>

        {message && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800">
            <CheckCircle2 size={19} />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#082C8B]">
              Assessment Questions
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add, edit and manage multiple-choice questions.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadData}
              className="rounded-lg border border-slate-300 bg-white p-3 text-[#082C8B]"
              aria-label="Refresh questions"
            >
              <RefreshCw size={18} />
            </button>

            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"
            >
              <Plus size={18} />
              Add Question
            </button>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={saveQuestion}
            className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                {editingId ? "Edit Question" : "Add New Question"}
              </h2>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close form"
              >
                <X size={22} />
              </button>
            </div>

            <div className="space-y-5">

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Question Text *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.question_text}
                  onChange={(e) =>
                    setForm({ ...form, question_text: e.target.value })
                  }
                  placeholder="Enter your assessment question..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-4 text-black outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {(["A", "B", "C", "D"] as const).map((letter) => {
                  const field = `option_${letter.toLowerCase()}` as
                    | "option_a"
                    | "option_b"
                    | "option_c"
                    | "option_d";

                  return (
                    <div key={letter}>
                      <label className="mb-2 block text-sm font-bold text-slate-800">
                        Option {letter} {letter === "A" || letter === "B" ? "*" : "(Optional)"}
                      </label>

                      <input
                        required={letter === "A" || letter === "B"}
                        value={form[field]}
                        onChange={(e) =>
                          setForm({ ...form, [field]: e.target.value })
                        }
                        placeholder={`Enter option ${letter}`}
                        className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Correct Answer *
                  </label>

                  <select
                    value={form.correct_answer}
                    onChange={(e) =>
                      setForm({ ...form, correct_answer: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black outline-none focus:border-[#12B6AE]"
                  >
                    {(["A", "B", "C", "D"] as const).map((letter) => (
                      <option
                        key={letter}
                        value={letter}
                        disabled={
                          !form[`option_${letter.toLowerCase()}` as
                            | "option_a"
                            | "option_b"
                            | "option_c"
                            | "option_d"].trim()
                        }
                      >
                        Option {letter}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Marks *
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.marks}
                    onChange={(e) =>
                      setForm({ ...form, marks: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black outline-none focus:border-[#12B6AE]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-7 py-3 font-bold text-white hover:bg-teal-600 disabled:opacity-50"
              >
                <Save size={18} />
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Question"
                    : "Save Question"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-extrabold text-[#082C8B]">
            All Questions ({questions.length})
          </h2>

          {questions.length === 0 ? (
            <div className="py-14 text-center">
              <ClipboardList
                size={48}
                className="mx-auto mb-4 text-slate-300"
              />
              <h3 className="font-bold text-slate-800">
                No Questions Added Yet
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Click Add Question to create the first question.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {questions.map((question, index) => (
                <article
                  key={question.id}
                  className="rounded-xl border border-slate-200 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#082C8B]">
                          QUESTION {index + 1}
                        </span>

                        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                          {question.marks ?? 1} Mark(s)
                        </span>
                      </div>

                      <h3 className="font-bold leading-7 text-slate-900">
                        {question.question_text}
                      </h3>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {(
                          [
                            ["A", question.option_a],
                            ["B", question.option_b],
                            ["C", question.option_c],
                            ["D", question.option_d],
                          ] as [string, string | null][]
                        )
                          .filter(([, value]) => Boolean(value))
                          .map(([letter, value]) => (
                            <div
                              key={letter}
                              className={`rounded-lg border p-3 text-sm ${
                                question.correct_answer === letter
                                  ? "border-green-300 bg-green-50 font-semibold text-green-800"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              <span className="mr-2 font-bold">
                                {letter}.
                              </span>
                              {value}
                              {question.correct_answer === letter && (
                                <CheckCircle2
                                  size={15}
                                  className="ml-2 inline"
                                />
                              )}
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => editQuestion(question)}
                        className="rounded-lg border border-slate-300 p-2 text-[#082C8B] hover:bg-blue-50"
                        aria-label="Edit question"
                      >
                        <Edit size={18} />
                      </button>

                      <button
                        onClick={() => deleteQuestion(question.id)}
                        className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                        aria-label="Delete question"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
          <Link
            href="/admin/assessments"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#082C8B]"
          >
            <ArrowLeft size={17} />
            Back to Assessment Management
          </Link>

          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} MedCraft Telehealth Academy.
          </p>
        </div>

      </div>
    </main>
  );
}
export default function AssessmentQuestionsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <RefreshCw
            className="animate-spin text-[#082C8B]"
            size={38}
          />
        </main>
      }
    >
      <AssessmentQuestionsContent />
    </Suspense>
  );
}