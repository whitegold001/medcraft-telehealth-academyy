"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  X,
  ClipboardList,
  ArrowLeft,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Assessment = {
  id: string;
  course_id: string | null;
  cohort_id: string | null;
  title: string;
  description: string | null;
  assessment_type: string | null;
  total_marks: number | null;
  pass_mark: number | null;
  duration_minutes: number | null;
  status: string | null;
  created_at: string;
};

type Course = {
  id: string;
  title: string;
};

type Cohort = {
  id: string;
  name: string;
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

type QuestionForm = {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  marks: number;
};

const initialForm = {
  course_id: "",
  cohort_id: "",
  title: "",
  description: "",
  assessment_type: "quiz",
  total_marks: 100,
  pass_mark: 50,
  duration_minutes: 30,
  status: "draft",
};

const initialQuestion: QuestionForm = {
  question_text: "",
  option_a: "",
  option_b: "",
  option_c: "",
  option_d: "",
  correct_answer: "A",
  marks: 1,
};

export default function AssessmentsPage() {
  const supabase = createClient();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [form, setForm] = useState(initialForm);
  const [questionForm, setQuestionForm] =
    useState<QuestionForm>(initialQuestion);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedAssessment, setSelectedAssessment] =
    useState<Assessment | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null,
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void loadPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================
  // LOAD ASSESSMENTS, COURSES AND COHORTS
  // ==========================================

  async function loadPage() {
    setLoading(true);

    try {
      const [assessmentResult, courseResult, cohortResult] = await Promise.all([
        supabase
          .from("assessments")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase.from("courses").select("id, title").order("title"),

        supabase.from("cohorts").select("id, name").order("name"),
      ]);

      if (assessmentResult.error) {
        setMessage(
          "Unable to load assessments: " + assessmentResult.error.message,
        );
      } else {
        setAssessments(assessmentResult.data || []);
      }

      if (courseResult.error) {
        setMessage("Unable to load courses: " + courseResult.error.message);
      } else {
        setCourses(courseResult.data || []);
      }

      if (cohortResult.error) {
        setMessage("Unable to load cohorts: " + cohortResult.error.message);
      } else {
        setCohorts(cohortResult.data || []);
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load assessment data.",
      );
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // ASSESSMENT FORM
  // ==========================================

  function updateField(
    field: keyof typeof initialForm,
    value: string | number,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      setMessage("Please enter an assessment title.");
      return;
    }

    if (
      form.total_marks < 1 ||
      form.pass_mark < 0 ||
      form.pass_mark > form.total_marks
    ) {
      setMessage("Please enter valid assessment marks.");
      return;
    }

    if (form.duration_minutes < 1) {
      setMessage("Duration must be at least one minute.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const payload = {
        course_id: form.course_id || null,
        cohort_id: form.cohort_id || null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        assessment_type: form.assessment_type,
        total_marks: Number(form.total_marks),
        pass_mark: Number(form.pass_mark),
        duration_minutes: Number(form.duration_minutes),
        status: form.status,
      };

      const result = editingId
        ? await supabase.from("assessments").update(payload).eq("id", editingId)
        : await supabase.from("assessments").insert(payload);

      if (result.error) {
        throw new Error(result.error.message);
      }

      setMessage(
        editingId
          ? "Assessment updated successfully."
          : "Assessment created successfully.",
      );

      resetForm();
      await loadPage();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Unable to save assessment: " + error.message
          : "An unexpected error occurred.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(item: Assessment) {
    setEditingId(item.id);

    setForm({
      course_id: item.course_id || "",
      cohort_id: item.cohort_id || "",
      title: item.title,
      description: item.description || "",
      assessment_type: item.assessment_type || "quiz",
      total_marks: item.total_marks ?? 100,
      pass_mark: item.pass_mark ?? 50,
      duration_minutes: item.duration_minutes ?? 30,
      status: item.status || "draft",
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // ==========================================
  // DELETE ASSESSMENT
  // ==========================================

 async function handleDelete(item: Assessment) {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${item.title}"? This action cannot be undone.`
  );

  if (!confirmed) return;

  setSaving(true);
  setMessage("");

  try {
    const response = await fetch(
      `/api/admin/assessments/${item.id}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Unable to delete assessment."
      );
    }

    setMessage(
      result.message || "Assessment deleted successfully."
    );

    if (selectedAssessment?.id === item.id) {
      setSelectedAssessment(null);
      setQuestions([]);
      setShowQuestionForm(false);
    }

    if (editingId === item.id) {
      resetForm();
    }

    await loadPage();

  } catch (error) {
    setMessage(
      error instanceof Error
        ? error.message
        : "An unexpected error occurred."
    );
  } finally {
    setSaving(false);
  }
}
  // ==========================================
  // ADD NEW QUESTION
  // ==========================================

  // ==========================================
  // LOAD ASSESSMENT QUESTIONS
  // ==========================================

  async function openQuestions(item: Assessment) {
    setSelectedAssessment(item);
    setShowQuestionForm(false);
    setEditingQuestionId(null);
    setQuestions([]);
    setLoadingQuestions(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("assessment_questions")
        .select("*")
        .eq("assessment_id", item.id)
        .order("question_order", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      setQuestions(data || []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Unable to load questions: " + error.message
          : "Unable to load assessment questions."
      );
    } finally {
      setLoadingQuestions(false);
    }
  }
  function openNewQuestion() {
    setEditingQuestionId(null);
    setQuestionForm(initialQuestion);
    setShowQuestionForm(true);
  }

  // ==========================================
  // EDIT QUESTION
  // ==========================================

  function editQuestion(question: Question) {
    setEditingQuestionId(question.id);

    setQuestionForm({
      question_text: question.question_text,
      option_a: question.option_a,
      option_b: question.option_b,
      option_c: question.option_c || "",
      option_d: question.option_d || "",
      correct_answer: question.correct_answer,
      marks: question.marks ?? 1,
    });

    setShowQuestionForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // ==========================================
  // SAVE QUESTION
  // ==========================================

  async function saveQuestion(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedAssessment) return;

    if (
      !questionForm.question_text.trim() ||
      !questionForm.option_a.trim() ||
      !questionForm.option_b.trim()
    ) {
      setMessage("Question, Option A and Option B are required.");
      return;
    }

    if (questionForm.correct_answer === "C" && !questionForm.option_c.trim()) {
      setMessage("Please enter Option C.");
      return;
    }

    if (questionForm.correct_answer === "D" && !questionForm.option_d.trim()) {
      setMessage("Please enter Option D.");
      return;
    }

    if (questionForm.marks < 1) {
      setMessage("Question marks must be at least 1.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const existingQuestion = editingQuestionId
        ? questions.find((question) => question.id === editingQuestionId)
        : null;

      const payload = {
        assessment_id: selectedAssessment.id,
        question_text: questionForm.question_text.trim(),
        option_a: questionForm.option_a.trim(),
        option_b: questionForm.option_b.trim(),
        option_c: questionForm.option_c.trim() || null,
        option_d: questionForm.option_d.trim() || null,
        correct_answer: questionForm.correct_answer,
        marks: Number(questionForm.marks),
        question_order:
          existingQuestion?.question_order ?? questions.length + 1,
      };

      const result = editingQuestionId
        ? await supabase
            .from("assessment_questions")
            .update(payload)
            .eq("id", editingQuestionId)
        : await supabase.from("assessment_questions").insert(payload);

      if (result.error) {
        throw new Error(result.error.message);
      }

      setMessage(
        editingQuestionId
          ? "Question updated successfully."
          : "Question added successfully.",
      );

      setQuestionForm(initialQuestion);
      setEditingQuestionId(null);
      setShowQuestionForm(false);

      await openQuestions(selectedAssessment);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Unable to save question: " + error.message
          : "An unexpected error occurred.",
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // DELETE QUESTION
  // ==========================================

  async function deleteQuestion(question: Question) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this question?",
    );

    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("assessment_questions")
        .delete()
        .eq("id", question.id);

      if (error) {
        throw new Error(error.message);
      }

      setMessage("Question deleted successfully.");

      if (selectedAssessment) {
        await openQuestions(selectedAssessment);
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Unable to delete question: " + error.message
          : "An unexpected error occurred.",
      );
    }
  }

  // ==========================================
  // UPDATE TOTAL ASSESSMENT MARKS
  // ==========================================

  async function updateAssessmentMarks() {
    if (!selectedAssessment) return;

    const total = questions.reduce(
      (sum, question) => sum + (question.marks || 0),
      0,
    );

    if (total < 1) {
      setMessage("Add at least one question before updating total marks.");
      return;
    }

    try {
      const { error } = await supabase
        .from("assessments")
        .update({
          total_marks: total,
        })
        .eq("id", selectedAssessment.id);

      if (error) {
        throw new Error(error.message);
      }

      const updatedAssessment = {
        ...selectedAssessment,
        total_marks: total,
      };

      setSelectedAssessment(updatedAssessment);

      setAssessments((previous) =>
        previous.map((item) =>
          item.id === selectedAssessment.id ? updatedAssessment : item,
        ),
      );

      setMessage(`Assessment total marks updated to ${total}.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Unable to update total marks: " + error.message
          : "An unexpected error occurred.",
      );
    }
  }

  // ==========================================
  // RENDER PAGE
  // ==========================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">
        {/* NAVIGATION */}

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={17} />
          Admin Dashboard
        </Link>

        {/* PAGE HEADER */}

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Assessment Management
          </h1>

          <p className="mt-2 text-gray-600">
            Create assessments, manage questions and prepare student
            examinations.
          </p>
        </header>

        {/* NOTIFICATIONS */}

        {message && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800"
          >
            {message}
          </div>
        )}

        {/* CREATE / EDIT ASSESSMENT */}

        <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold text-[#082C8B]">
            {editingId ? "Edit Assessment" : "Create New Assessment"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold">
                Assessment Title *
              </label>

              <input
                required
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="e.g. Medical Virtual Assistant Final Examination"
                className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Description
              </label>

              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Describe this assessment."
                className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {/* PROGRAMME */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Training Programme
                </label>

                <select
                  value={form.course_id}
                  onChange={(e) => updateField("course_id", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="">Select a programme</option>

                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* COHORT */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Cohort
                </label>

                <select
                  value={form.cohort_id}
                  onChange={(e) => updateField("cohort_id", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="">All cohorts / Not assigned</option>

                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* ASSESSMENT TYPE */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Assessment Type
                </label>

                <select
                  value={form.assessment_type}
                  onChange={(e) =>
                    updateField("assessment_type", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="quiz">Quiz</option>
                  <option value="assignment">Assignment</option>
                  <option value="exam">Examination</option>
                  <option value="final">Final Assessment</option>
                  <option value="practical">Practical Assessment</option>
                </select>
              </div>

              {/* STATUS */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Status
                </label>

                <select
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              {/* TOTAL MARKS */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Total Marks
                </label>

                <input
                  type="number"
                  min="1"
                  required
                  value={form.total_marks}
                  onChange={(e) =>
                    updateField("total_marks", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                />
              </div>

              {/* PASS MARK */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Pass Mark
                </label>

                <input
                  type="number"
                  min="0"
                  required
                  value={form.pass_mark}
                  onChange={(e) =>
                    updateField("pass_mark", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                />
              </div>

              {/* DURATION */}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Duration (Minutes)
                </label>

                <input
                  type="number"
                  min="1"
                  required
                  value={form.duration_minutes}
                  onChange={(e) =>
                    updateField("duration_minutes", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                />
              </div>
            </div>

            {/* FORM BUTTONS */}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Assessment"
                    : "Create Assessment"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* =====================================
            QUESTION MANAGEMENT
        ===================================== */}

        {selectedAssessment && (
          <section className="mb-8 rounded-xl border border-teal-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Manage Questions
                </h2>

                <p className="mt-1 text-sm text-gray-600">
                  {selectedAssessment.title}
                </p>

                <p className="mt-1 text-sm font-semibold text-teal-700">
                  {questions.length} questions ·{" "}
                  {questions.reduce(
                    (sum, question) => sum + (question.marks || 0),
                    0,
                  )}{" "}
                  marks
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={updateAssessmentMarks}
                  className="rounded-lg border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                >
                  Update Total Marks
                </button>

                <button
                  type="button"
                  onClick={openNewQuestion}
                  className="flex items-center gap-2 rounded-lg bg-[#082C8B] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
                >
                  <Plus size={17} />
                  Add Question
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedAssessment(null);
                    setQuestions([]);
                    setShowQuestionForm(false);
                    setEditingQuestionId(null);
                  }}
                  className="rounded-lg border border-gray-300 p-2"
                  title="Close question manager"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* ADD / EDIT QUESTION FORM */}

            {showQuestionForm && (
              <form
                onSubmit={saveQuestion}
                className="mb-6 space-y-4 rounded-xl border border-gray-200 bg-slate-50 p-5"
              >
                <h3 className="font-bold text-[#082C8B]">
                  {editingQuestionId ? "Edit Question" : "Add New Question"}
                </h3>

                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Question *
                  </label>

                  <textarea
                    required
                    rows={3}
                    value={questionForm.question_text}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        question_text: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    placeholder="Enter your question"
                  />
                </div>

                {/* ANSWER OPTIONS */}

                {(["a", "b", "c", "d"] as const).map((option) => (
                  <div key={option}>
                    <label className="mb-1 block text-sm font-semibold">
                      Option {option.toUpperCase()}{" "}
                      {option === "a" || option === "b" ? "*" : ""}
                    </label>

                    <input
                      required={option === "a" || option === "b"}
                      value={
                        questionForm[
                          `option_${option}` as
                            "option_a" | "option_b" | "option_c" | "option_d"
                        ]
                      }
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          [`option_${option}`]: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                      placeholder={`Enter option ${option.toUpperCase()}`}
                    />
                  </div>
                ))}

                <div className="grid gap-4 sm:grid-cols-2">
                  {/* CORRECT ANSWER */}

                  <div>
                    <label className="mb-1 block text-sm font-semibold">
                      Correct Answer
                    </label>

                    <select
                      value={questionForm.correct_answer}
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          correct_answer: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    >
                      <option value="A">Option A</option>
                      <option value="B">Option B</option>

                      <option
                        value="C"
                        disabled={!questionForm.option_c.trim()}
                      >
                        Option C
                      </option>

                      <option
                        value="D"
                        disabled={!questionForm.option_d.trim()}
                      >
                        Option D
                      </option>
                    </select>
                  </div>

                  {/* QUESTION MARKS */}

                  <div>
                    <label className="mb-1 block text-sm font-semibold">
                      Marks
                    </label>

                    <input
                      type="number"
                      min="1"
                      required
                      value={questionForm.marks}
                      onChange={(e) =>
                        setQuestionForm({
                          ...questionForm,
                          marks: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    />
                  </div>
                </div>

                {/* QUESTION BUTTONS */}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-[#12B6AE] px-6 py-3 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingQuestionId
                        ? "Update Question"
                        : "Save Question"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowQuestionForm(false);
                      setEditingQuestionId(null);
                      setQuestionForm(initialQuestion);
                    }}
                    className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* QUESTION LIST */}

            {loadingQuestions ? (
              <p className="py-8 text-center text-gray-500">
                Loading questions...
              </p>
            ) : questions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-300 py-10 text-center">
                <ClipboardList
                  className="mx-auto mb-3 text-gray-400"
                  size={35}
                />

                <p className="font-semibold text-gray-700">
                  No questions added yet.
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  Add the first question to this assessment.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {questions.map((question, index) => (
                  <article
                    key={question.id}
                    className="rounded-lg border border-gray-200 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex-1">
                        <p className="font-bold text-gray-900">
                          {index + 1}. {question.question_text}
                        </p>

                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <p className="text-sm text-gray-600">
                            A. {question.option_a}
                          </p>

                          <p className="text-sm text-gray-600">
                            B. {question.option_b}
                          </p>

                          {question.option_c && (
                            <p className="text-sm text-gray-600">
                              C. {question.option_c}
                            </p>
                          )}

                          {question.option_d && (
                            <p className="text-sm text-gray-600">
                              D. {question.option_d}
                            </p>
                          )}
                        </div>

                        <p className="mt-3 text-sm font-semibold text-teal-700">
                          Correct answer: {question.correct_answer} ·{" "}
                          {question.marks ?? 1} mark(s)
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editQuestion(question)}
                          className="rounded-lg border border-gray-300 p-2 hover:bg-gray-50"
                          title="Edit question"
                        >
                          <Edit size={16} />
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteQuestion(question)}
                          className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                          title="Delete question"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* =====================================
            ALL ASSESSMENTS
        ===================================== */}

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#082C8B]">
              All Assessments ({assessments.length})
            </h2>

            <button
              type="button"
              onClick={() => void loadPage()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-gray-500">Loading assessments...</p>
          ) : assessments.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-600">
              No assessments created yet.
            </div>
          ) : (
            <div className="space-y-4">
              {assessments.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-[#082C8B]">
                        {item.title}
                      </h3>

                      <p className="mt-2 text-sm text-gray-600">
                        {item.description || "No description provided."}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-[#082C8B]">
                          {item.assessment_type || "quiz"}
                        </span>

                        <span className="rounded-full bg-teal-50 px-3 py-1 font-semibold text-teal-800">
                          {item.total_marks ?? 0} marks
                        </span>

                        <span className="rounded-full bg-gray-100 px-3 py-1 font-semibold capitalize text-gray-700">
                          {item.status || "draft"}
                        </span>
                      </div>
                    </div>

                    {/* ASSESSMENT ACTIONS */}

                    <div className="flex flex-wrap items-start gap-2">
                      <button
                        type="button"
                        onClick={() => void openQuestions(item)}
                        className="rounded-lg bg-[#12B6AE] px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                      >
                        Manage Questions
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        disabled={deletingId !== null}
                        className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingId === item.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
