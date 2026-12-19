
"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ChangeEvent,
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
  Upload,
  FileSpreadsheet,
  Download,
  Eye,
  FileCheck,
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

type CsvQuestion = {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
  correct_answer: string;
  marks: number;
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

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  text = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;

      row.push(cell.trim());

      if (row.some((v) => v !== "")) rows.push(row);

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted) {
    throw new Error("CSV contains an unclosed quotation mark.");
  }

  row.push(cell.trim());

  if (row.some((v) => v !== "")) rows.push(row);

  return rows;
}

function downloadCsvTemplate() {
  const headers = [
    "question_text",
    "option_a",
    "option_b",
    "option_c",
    "option_d",
    "correct_answer",
    "marks",
  ];

  const examples = [
    [
      "What does EHR stand for?",
      "Electronic Health Record",
      "Electronic Hospital Report",
      "Electronic Health Register",
      "Electronic Hospital Record",
      "A",
      "2",
    ],
    [
      "What is the purpose of patient intake?",
      "To collect patient information",
      "To prescribe medication",
      "To discharge patients",
      "To process payments",
      "A",
      "2",
    ],
  ];

  const escape = (value: string) =>
    `"${value.replace(/"/g, '""')}"`;

  const csv = [
    headers.map(escape).join(","),
    ...examples.map((r) => r.map(escape).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = "medcraft-assessment-template.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

function AssessmentQuestionsContent() {
  const params = useParams<{ assessmentId: string }>();
  const assessmentId = params.assessmentId;

  const [supabase] = useState(() => createClient());

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [csvQuestions, setCsvQuestions] = useState<CsvQuestion[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvFileName, setCsvFileName] = useState("");
  const [showPreview, setShowPreview] = useState(false);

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

      const { data, error: questionError } = await supabase
        .from("assessment_questions")
        .select("*")
        .eq("assessment_id", assessmentId)
        .order("question_order", { ascending: true });

      if (questionError) throw questionError;

      setQuestions((data || []) as Question[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment."
      );
    } finally {
      setLoading(false);
    }
  }, [assessmentId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalQuestionMarks = questions.reduce(
    (sum, q) => sum + Number(q.marks || 0),
    0
  );

  const csvTotalMarks = csvQuestions.reduce(
    (sum, q) => sum + q.marks,
    0
  );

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
      setError("Enter the question.");
      return;
    }

    if (!form.option_a.trim() || !form.option_b.trim()) {
      setError("Options A and B are required.");
      return;
    }

    if (!Number.isInteger(marks) || marks < 1) {
      setError("Marks must be a positive whole number.");
      return;
    }

    const options: Record<string, string> = {
      A: form.option_a,
      B: form.option_b,
      C: form.option_c,
      D: form.option_d,
    };

    if (!options[form.correct_answer]?.trim()) {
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
        err instanceof Error ? err.message : "Unable to save question."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");
    setCsvQuestions([]);
    setCsvErrors([]);
    setCsvFileName("");
    setShowPreview(false);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please select a CSV file.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Maximum CSV file size is 5 MB.");
      e.target.value = "";
      return;
    }

    try {
      const rows = parseCSV(await file.text());

      if (rows.length < 2) {
        throw new Error("Your CSV has no questions.");
      }

      const headers = rows[0].map((h) =>
        h.toLowerCase().trim().replace(/^\uFEFF/, "")
      );

      const aliases: Record<string, string[]> = {
        question_text: ["question_text", "question"],
        option_a: ["option_a"],
        option_b: ["option_b"],
        option_c: ["option_c"],
        option_d: ["option_d"],
        correct_answer: ["correct_answer", "answer"],
        marks: ["marks", "mark"],
      };

      const indexes: Record<string, number> = {};

      for (const [field, names] of Object.entries(aliases)) {
        indexes[field] = headers.findIndex((h) => names.includes(h));
      }

      const required = [
        "question_text",
        "option_a",
        "option_b",
        "correct_answer",
        "marks",
      ];

      const missing = required.filter((f) => indexes[f] === -1);

      if (missing.length) {
        throw new Error("Missing columns: " + missing.join(", "));
      }

      if (rows.length - 1 > 500) {
        throw new Error("Maximum 500 questions per upload.");
      }

      const valid: CsvQuestion[] = [];
      const invalid: string[] = [];

      rows.slice(1).forEach((row, index) => {
        const get = (field: string) => {
          const position = indexes[field];
          return position < 0 ? "" : (row[position] || "").trim();
        };

        const question = get("question_text");
        const a = get("option_a");
        const b = get("option_b");
        const c = get("option_c");
        const d = get("option_d");
        const answer = get("correct_answer").toUpperCase();
        const marks = Number(get("marks"));

        const problems: string[] = [];

        if (!question) problems.push("Question is empty");
        if (!a || !b) problems.push("Options A and B are required");

        if (!["A", "B", "C", "D"].includes(answer)) {
          problems.push("Answer must be A, B, C or D");
        }

        const options: Record<string, string> = {
          A: a,
          B: b,
          C: c,
          D: d,
        };

        if (
          ["A", "B", "C", "D"].includes(answer) &&
          !options[answer]
        ) {
          problems.push("Correct answer option is empty");
        }

        if (!Number.isInteger(marks) || marks < 1) {
          problems.push("Marks must be a positive whole number");
        }

        if (problems.length) {
          invalid.push(`Row ${index + 2}: ${problems.join("; ")}`);
          return;
        }

        valid.push({
          question_text: question,
          option_a: a,
          option_b: b,
          option_c: c || null,
          option_d: d || null,
          correct_answer: answer,
          marks,
        });
      });

      setCsvQuestions(valid);
      setCsvErrors(invalid);
      setCsvFileName(file.name);
      setShowPreview(true);

      if (!valid.length) {
        setError("No valid questions found in this CSV.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to read CSV."
      );
    } finally {
      e.target.value = "";
    }
  }

  async function importCsvQuestions() {
    if (importing || !csvQuestions.length) return;

    const total =
      totalQuestionMarks + csvTotalMarks;

    if (
      assessment?.total_marks != null &&
      total > assessment.total_marks
    ) {
      setError(
        `Import cancelled. Total marks would be ${total}, exceeding the assessment limit of ${assessment.total_marks}.`
      );
      return;
    }

    if (
      !window.confirm(
        `Import ${csvQuestions.length} questions into "${assessment?.title}"?`
      )
    ) {
      return;
    }

    setImporting(true);
    setError("");
    setMessage("");

    try {
      const payload = csvQuestions.map((q, index) => ({
        assessment_id: assessmentId,
        question_text: q.question_text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        correct_answer: q.correct_answer,
        marks: q.marks,
        question_order: questions.length + index + 1,
      }));

      const { error: insertError } = await supabase
        .from("assessment_questions")
        .insert(payload);

      if (insertError) throw insertError;

      const count = csvQuestions.length;

      setCsvQuestions([]);
      setCsvErrors([]);
      setCsvFileName("");
      setShowPreview(false);

      setMessage(`Successfully imported ${count} questions.`);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? "CSV import failed: " + err.message
          : "Unable to import questions."
      );
    } finally {
      setImporting(false);
    }
  }

  async function deleteQuestion(id: string) {
    if (
      !window.confirm(
        "Are you sure you want to delete this question?"
      )
    ) {
      return;
    }

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("assessment_questions")
      .delete()
      .eq("id", id)
      .eq("assessment_id", assessmentId);

    if (deleteError) {
      setError("Unable to delete: " + deleteError.message);
      return;
    }

    setMessage("Question deleted successfully.");
    await loadData();
  }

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
        <div className="rounded-2xl bg-white p-8 text-center shadow">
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
          className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Back to Assessment Management
        </Link>

        <header className="mb-8 rounded-3xl bg-[#082C8B] p-7 text-white shadow-lg md:p-10">
          <div className="flex items-center gap-3">
            <ClipboardList className="text-[#12B6AE]" size={30} />
            <span className="text-sm font-bold tracking-wider text-teal-200">
              MEDCRAFT ASSESSMENT MANAGEMENT
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-extrabold md:text-3xl">
            Manage Assessment Questions
          </h1>

          <p className="mt-3 text-blue-100">{assessment.title}</p>

          <div className="mt-6 flex flex-wrap gap-4">
            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Total Questions</p>
              <p className="mt-1 text-2xl font-extrabold">{questions.length}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Question Marks</p>
              <p className="mt-1 text-2xl font-extrabold">{totalQuestionMarks}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-5 py-3">
              <p className="text-xs text-blue-100">Assessment Marks</p>
              <p className="mt-1 text-2xl font-extrabold">
                {assessment.total_marks ?? 0}
              </p>
            </div>
          </div>
        </header>

        {message && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-800">
            <CheckCircle2 size={19} />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            <span>{error}</span>
          </div>
        )}

        {/* CSV UPLOAD SECTION */}
        <section className="mb-8 rounded-2xl border-2 border-teal-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <FileSpreadsheet size={28} className="text-[#12B6AE]" />
                <h2 className="text-xl font-extrabold text-[#082C8B]">
                  Bulk Upload Questions (CSV)
                </h2>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Upload multiple assessment questions at once using an Excel
                or Google Sheets CSV file.
              </p>
            </div>

            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="inline-flex items-center gap-2 rounded-xl border border-[#12B6AE] px-4 py-3 text-sm font-bold text-teal-700 hover:bg-teal-50"
            >
              <Download size={18} />
              Download CSV Template
            </button>
          </div>

          <div className="mt-6 rounded-xl border-2 border-dashed border-teal-300 bg-teal-50 p-8 text-center">
            <Upload size={44} className="mx-auto text-[#12B6AE]" />

            <h3 className="mt-4 text-lg font-extrabold text-slate-800">
              Upload Your Assessment Questions
            </h3>

            <p className="mt-2 text-sm text-slate-600">
              Select a CSV file from your computer.
            </p>

            <label
              className={`mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#082C8B] px-8 py-4 text-sm font-bold text-white shadow-md transition hover:bg-blue-900 ${
                importing ? "pointer-events-none opacity-50" : ""
              }`}
            >
              {importing ? (
                <RefreshCw size={20} className="animate-spin" />
              ) : (
                <Upload size={20} />
              )}
              {importing ? "Importing..." : "CHOOSE CSV FILE"}

              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                disabled={importing}
                className="sr-only"
              />
            </label>

            <p className="mt-4 text-xs text-slate-500">
              CSV files only | Maximum 5 MB | Maximum 500 questions
            </p>
          </div>

          {csvFileName && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <FileSpreadsheet size={28} className="text-green-600" />
                <div>
                  <p className="font-bold text-slate-800">{csvFileName}</p>
                  <p className="text-xs text-slate-500">
                    {csvQuestions.length} valid questions found
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPreview(!showPreview)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#082C8B]"
              >
                <Eye size={16} />
                {showPreview ? "Hide Preview" : "View Preview"}
              </button>
            </div>
          )}

          {showPreview && (
            <div className="mt-6 space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-xs text-slate-500">Valid Questions</p>
                  <p className="mt-1 text-2xl font-extrabold text-[#082C8B]">
                    {csvQuestions.length}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50 p-4">
                  <p className="text-xs text-slate-500">Imported Marks</p>
                  <p className="mt-1 text-2xl font-extrabold text-teal-700">
                    {csvTotalMarks}
                  </p>
                </div>
                <div className="rounded-xl bg-red-50 p-4">
                  <p className="text-xs text-slate-500">Invalid Rows</p>
                  <p className="mt-1 text-2xl font-extrabold text-red-600">
                    {csvErrors.length}
                  </p>
                </div>
              </div>

              {csvErrors.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="font-bold text-amber-900">
                    Rows requiring correction
                  </h3>
                  <ul className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm text-amber-800">
                    {csvErrors.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {csvQuestions.length > 0 && (
                <>
                  <h3 className="font-extrabold text-[#082C8B]">
                    Question Preview
                  </h3>

                  <div className="max-h-[450px] space-y-3 overflow-y-auto">
                    {csvQuestions.slice(0, 20).map((q, index) => (
                      <article key={index} className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-2 flex justify-between gap-2">
                          <span className="text-xs font-bold text-[#082C8B]">
                            QUESTION {index + 1}
                          </span>
                          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                            {q.marks} mark(s)
                          </span>
                        </div>

                        <p className="font-semibold">{q.question_text}</p>

                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              ["A", q.option_a],
                              ["B", q.option_b],
                              ["C", q.option_c],
                              ["D", q.option_d],
                            ] as [string, string | null][]
                          )
                            .filter(([, value]) => Boolean(value))
                            .map(([letter, value]) => (
                              <div
                                key={letter}
                                className={`rounded-lg border p-3 text-sm ${
                                  q.correct_answer === letter
                                    ? "border-green-300 bg-green-50 font-semibold text-green-800"
                                    : "border-slate-200 bg-slate-50 text-slate-700"
                                }`}
                              >
                                {letter}. {value}
                                {q.correct_answer === letter && (
                                  <CheckCircle2 size={15} className="ml-2 inline" />
                                )}
                              </div>
                            ))}
                        </div>
                      </article>
                    ))}
                  </div>

                  {csvQuestions.length > 20 && (
                    <p className="text-center text-sm text-slate-500">
                      Showing first 20 of {csvQuestions.length} questions.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                    <button
                      type="button"
                      onClick={importCsvQuestions}
                      disabled={importing}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-7 py-3 font-bold text-white hover:bg-teal-600 disabled:opacity-50"
                    >
                      {importing ? (
                        <RefreshCw size={18} className="animate-spin" />
                      ) : (
                        <FileCheck size={18} />
                      )}
                      {importing
                        ? "Importing Questions..."
                        : `Import ${csvQuestions.length} Questions`}
                    </button>

                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => {
                        setCsvQuestions([]);
                        setCsvErrors([]);
                        setCsvFileName("");
                        setShowPreview(false);
                      }}
                      className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700"
                    >
                      Cancel Upload
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* MANUAL QUESTION MANAGEMENT */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#082C8B]">
              Assessment Questions
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add, edit and manage questions manually.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading || importing}
              className="rounded-lg border border-slate-300 bg-white p-3 text-[#082C8B]"
              aria-label="Refresh questions"
            >
              <RefreshCw size={18} />
            </button>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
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
              <button type="button" onClick={resetForm}>
                <X size={22} />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-bold">
                  Question Text *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.question_text}
                  onChange={(e) =>
                    setForm({ ...form, question_text: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-4 text-black"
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
                      <label className="mb-2 block text-sm font-bold">
                        Option {letter} {letter === "A" || letter === "B" ? "*" : "(Optional)"}
                      </label>
                      <input
                        required={letter === "A" || letter === "B"}
                        value={form[field]}
                        onChange={(e) =>
                          setForm({ ...form, [field]: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold">
                    Correct Answer *
                  </label>
                  <select
                    value={form.correct_answer}
                    onChange={(e) =>
                      setForm({ ...form, correct_answer: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                  >
                    {(["A", "B", "C", "D"] as const).map((letter) => (
                      <option
                        key={letter}
                        value={letter}
                        disabled={
                          !form[
                            `option_${letter.toLowerCase()}` as
                              | "option_a"
                              | "option_b"
                              | "option_c"
                              | "option_d"
                          ].trim()
                        }
                      >
                        Option {letter}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold">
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
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                  />
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-7 py-3 font-bold text-white disabled:opacity-50"
              >
                <Save size={18} />
                {saving ? "Saving..." : editingId ? "Update Question" : "Save Question"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-6 py-3 font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* ALL QUESTIONS */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-extrabold text-[#082C8B]">
            All Questions ({questions.length})
          </h2>

          {questions.length === 0 ? (
            <div className="py-14 text-center">
              <ClipboardList size={48} className="mx-auto mb-4 text-slate-300" />
              <h3 className="font-bold text-slate-800">
                No Questions Added Yet
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Upload a CSV file or click Add Question.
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

                      <h3 className="font-bold leading-7">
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
                              <span className="mr-2 font-bold">{letter}.</span>
                              {value}
                              {question.correct_answer === letter && (
                                <CheckCircle2 size={15} className="ml-2 inline" />
                              )}
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => editQuestion(question)}
                        className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-[#082C8B]"
                        aria-label="Edit question"
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuestion(question.id)}
                        className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-600"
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
          <RefreshCw className="animate-spin text-[#082C8B]" size={38} />
        </main>
      }
    >
      <AssessmentQuestionsContent />
    </Suspense>
  );
}
