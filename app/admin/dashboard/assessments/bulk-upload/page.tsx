
"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Assessment = {
  id: string;
  title: string;
};

type Cohort = {
  id: string;
  name: string;
};

type ImportQuestion = {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string | null;
  option_d: string | null;
  correct_answer: string;
  marks: number;
  question_order: number;
  errors: string[];
};

const CSV_TEMPLATE = [
  "question_text,option_a,option_b,option_c,option_d,correct_answer,marks",
  '"What does EHR stand for?","Electronic Health Record","Emergency Health Report","Electronic Hospital Register","Emergency Health Record","A",2',
  '"Which is important when handling patient information?","Confidentiality","Sharing passwords","Public access","Ignoring privacy","A",2',
].join("\n");

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;

      row.push(value.trim());

      if (row.some((cell) => cell !== "")) rows.push(row);

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  if (quoted) {
    throw new Error("Your CSV contains an unclosed quotation mark.");
  }

  row.push(value.trim());

  if (row.some((cell) => cell !== "")) rows.push(row);

  return rows;
}

function downloadTemplate() {
  const blob = new Blob(["\uFEFF" + CSV_TEMPLATE], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "medcraft-assessment-template.csv";
  link.click();

  URL.revokeObjectURL(url);
}

export default function BulkAssessmentUploadPage() {
  const supabase = createClient();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [selectedAssessment, setSelectedAssessment] = useState("");
  const [selectedCohort, setSelectedCohort] = useState("");

  const [questions, setQuestions] = useState<ImportQuestion[]>([]);
  const [fileName, setFileName] = useState("");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [successCount, setSuccessCount] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError("");

    const [assessmentResult, cohortResult] = await Promise.all([
      supabase
        .from("assessments")
        .select("id, title")
        .order("created_at", { ascending: false }),

      supabase
        .from("cohorts")
        .select("id, name")
        .order("name"),
    ]);

    if (assessmentResult.error) {
      setError(
        "Unable to load assessments: " +
          assessmentResult.error.message
      );
    } else {
      setAssessments(assessmentResult.data || []);
    }

    if (cohortResult.error) {
      setError(
        "Unable to load cohorts: " + cohortResult.error.message
      );
    } else {
      setCohorts(cohortResult.data || []);
    }

    setLoading(false);
  }

  function resetUpload() {
    setQuestions([]);
    setFileName("");
    setMessage("");
    setError("");
    setSuccessCount(0);

    const input = document.getElementById(
      "csv-file"
    ) as HTMLInputElement | null;

    if (input) input.value = "";
  }

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    resetUpload();
    setFileName(file.name);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file (.csv).");
      return;
    }

    try {
      const content = await file.text();
      const rows = parseCSV(content);

      if (rows.length < 2) {
        throw new Error("The CSV contains no questions.");
      }

      const headers = rows[0].map((h) =>
        h.replace(/^\uFEFF/, "").trim().toLowerCase()
      );

      const requiredHeaders = [
        "question_text",
        "option_a",
        "option_b",
        "option_c",
        "option_d",
        "correct_answer",
        "marks",
      ];

      const missing = requiredHeaders.filter(
        (header) => !headers.includes(header)
      );

      if (missing.length) {
        throw new Error(
          "Missing CSV columns: " + missing.join(", ")
        );
      }

      const parsed: ImportQuestion[] = rows
        .slice(1)
        .map((row, index) => {
          const get = (name: string) => {
            const position = headers.indexOf(name);
            return position >= 0 ? row[position] || "" : "";
          };

          const question = get("question_text");
          const a = get("option_a");
          const b = get("option_b");
          const c = get("option_c");
          const d = get("option_d");
          const answer = get("correct_answer").toUpperCase();
          const marksValue = get("marks");
          const marks = Number(marksValue);

          const errors: string[] = [];

          if (!question) errors.push("Question is required");
          if (!a) errors.push("Option A is required");
          if (!b) errors.push("Option B is required");

          if (!["A", "B", "C", "D"].includes(answer)) {
            errors.push("Correct answer must be A, B, C or D");
          }

          if (answer === "C" && !c) {
            errors.push("Option C is required for this answer");
          }

          if (answer === "D" && !d) {
            errors.push("Option D is required for this answer");
          }

          if (
            !marksValue ||
            !Number.isInteger(marks) ||
            marks < 1
          ) {
            errors.push("Marks must be a positive whole number");
          }

          return {
            question_text: question,
            option_a: a,
            option_b: b,
            option_c: c || null,
            option_d: d || null,
            correct_answer: answer,
            marks,
            question_order: index + 1,
            errors,
          };
        });

      setQuestions(parsed);

      const invalid = parsed.filter(
        (q) => q.errors.length
      ).length;

      setMessage(
        `Loaded ${parsed.length} questions. ${invalid} question(s) need correction.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read CSV file."
      );
    }
  }

  async function importQuestions() {
    if (!selectedAssessment) {
      setError("Please select an assessment.");
      return;
    }

    if (!selectedCohort) {
      setError("Please select a cohort.");
      return;
    }

    if (!questions.length) {
      setError("Please upload a CSV file first.");
      return;
    }

    const invalid = questions.filter(
      (q) => q.errors.length
    );

    if (invalid.length) {
      setError(
        `Cannot import: ${invalid.length} question(s) contain errors.`
      );
      return;
    }

    const assessment = assessments.find(
      (item) => item.id === selectedAssessment
    );

    const cohort = cohorts.find(
      (item) => item.id === selectedCohort
    );

    const confirmed = window.confirm(
      `Import ${questions.length} questions into "${assessment?.title}" for "${cohort?.name}"?`
    );

    if (!confirmed) return;

    setUploading(true);
    setError("");
    setMessage("");
    setSuccessCount(0);

    // Assign the selected cohort to the assessment.
    const { error: cohortUpdateError } = await supabase
      .from("assessments")
      .update({ cohort_id: selectedCohort })
      .eq("id", selectedAssessment);

    if (cohortUpdateError) {
      setError(
        "Unable to assign the selected cohort to this assessment: " +
          cohortUpdateError.message
      );
      setUploading(false);
      return;
    }

    // Find the current question order.
    const { data: existing, error: fetchError } = await supabase
      .from("assessment_questions")
      .select("question_order")
      .eq("assessment_id", selectedAssessment)
      .order("question_order", { ascending: false })
      .limit(1);

    if (fetchError) {
      setError(
        "Unable to check existing questions: " +
          fetchError.message
      );
      setUploading(false);
      return;
    }

    const startingOrder =
      (existing?.[0]?.question_order || 0) + 1;

    const payload = questions.map((q, index) => ({
      assessment_id: selectedAssessment,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_answer: q.correct_answer,
      marks: q.marks,
      question_order: startingOrder + index,
    }));

    let imported = 0;

    // Import in batches of 100.
    for (let i = 0; i < payload.length; i += 100) {
      const batch = payload.slice(i, i + 100);

      const { error: insertError } = await supabase
        .from("assessment_questions")
        .insert(batch);

      if (insertError) {
        setSuccessCount(imported);
        setError(
          `Import stopped after ${imported} questions. ${insertError.message}`
        );
        setUploading(false);
        return;
      }

      imported += batch.length;
      setSuccessCount(imported);
    }

    // Recalculate assessment total marks.
    const { data: allQuestions, error: marksError } =
      await supabase
        .from("assessment_questions")
        .select("marks")
        .eq("assessment_id", selectedAssessment);

    if (marksError) {
      setMessage(
        `${imported} questions imported and cohort assigned, but total marks could not be recalculated: ${marksError.message}`
      );
      setUploading(false);
      return;
    }

    if (allQuestions) {
     const totalMarks = (
  allQuestions as { marks: number | string | null }[]
).reduce(
  (sum: number, question) =>
    sum + (Number(question.marks) || 0),
  0
);

      const { error: updateError } = await supabase
        .from("assessments")
        .update({ total_marks: totalMarks })
        .eq("id", selectedAssessment);

      if (updateError) {
        setMessage(
          `${imported} questions imported, but total marks could not be updated: ${updateError.message}`
        );
        setUploading(false);
        return;
      }
    }

    setMessage(
      `Success! ${imported} questions imported into "${assessment?.title}" and assigned to "${cohort?.name}".`
    );

    setQuestions([]);
    setFileName("");

    const input = document.getElementById(
      "csv-file"
    ) as HTMLInputElement | null;

    if (input) input.value = "";

    setUploading(false);
  }

  const invalidCount = questions.filter(
    (q) => q.errors.length > 0
  ).length;

  const totalMarks = questions.reduce(
    (sum, q) =>
      sum + (Number.isFinite(q.marks) ? q.marks : 0),
    0
  );

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={18} />
          Back to Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Bulk Question Upload
          </h1>

          <p className="mt-2 text-gray-600">
            Import multiple assessment questions and assign the
            assessment to a specific cohort.
          </p>
        </header>

        {message && (
          <div className="mb-5 flex gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={20} className="shrink-0" />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle size={20} className="shrink-0" />
            {error}
          </div>
        )}

        {/* STEP 1 */}
        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-[#082C8B]">
            Step 1: Download CSV Template
          </h2>

          <p className="mb-5 text-sm text-gray-600">
            Download the template, enter your questions using
            Excel or Google Sheets, and save as CSV.
          </p>

          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-[#082C8B] px-5 py-3 font-semibold text-[#082C8B] hover:bg-blue-50"
          >
            <Download size={18} />
            Download CSV Template
          </button>

          <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-gray-600">
            <p className="mb-2 font-semibold text-gray-800">
              Required CSV columns:
            </p>
            <code className="break-all text-xs">
              question_text, option_a, option_b, option_c,
              option_d, correct_answer, marks
            </code>
            <p className="mt-2">
              Options C and D can be left blank.
              Correct answers must be A, B, C or D.
            </p>
          </div>
        </section>

        {/* STEP 2 */}
        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-[#082C8B]">
            Step 2: Select Assessment
          </h2>

          {loading ? (
            <p className="text-gray-500">
              Loading assessments...
            </p>
          ) : (
            <select
              value={selectedAssessment}
              onChange={(e) =>
                setSelectedAssessment(e.target.value)
              }
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="">
                Choose an existing assessment
              </option>

              {assessments.map((assessment) => (
                <option
                  key={assessment.id}
                  value={assessment.id}
                >
                  {assessment.title}
                </option>
              ))}
            </select>
          )}

          {!loading && assessments.length === 0 && (
            <p className="mt-3 text-sm text-red-600">
              No assessments found. Create an assessment first.
            </p>
          )}
        </section>

        {/* STEP 3 */}
        <section className="mb-6 rounded-xl border border-teal-200 bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-xl font-bold text-[#082C8B]">
            Step 3: Select Cohort
          </h2>

          <p className="mb-4 text-sm text-gray-600">
            Choose which student cohort will take this assessment.
            This selection will be saved to the assessment.
          </p>

          {loading ? (
            <p className="text-gray-500">
              Loading cohorts...
            </p>
          ) : (
            <select
              value={selectedCohort}
              onChange={(e) =>
                setSelectedCohort(e.target.value)
              }
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="">
                Choose a cohort
              </option>

              {cohorts.map((cohort) => (
                <option
                  key={cohort.id}
                  value={cohort.id}
                >
                  {cohort.name}
                </option>
              ))}
            </select>
          )}

          {!loading && cohorts.length === 0 && (
            <p className="mt-3 text-sm text-red-600">
              No cohorts found. Create a cohort before importing.
            </p>
          )}

          {selectedCohort && (
            <p className="mt-3 text-sm font-semibold text-teal-700">
              Selected cohort:{" "}
              {cohorts.find((c) => c.id === selectedCohort)?.name}
            </p>
          )}
        </section>

        {/* STEP 4 */}
        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-[#082C8B]">
            Step 4: Upload CSV File
          </h2>

          <label
            htmlFor="csv-file"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-slate-50 p-10 text-center transition hover:border-[#12B6AE] hover:bg-teal-50"
          >
            <Upload
              size={38}
              className="mb-3 text-[#12B6AE]"
            />

            <span className="font-bold text-[#082C8B]">
              Click to select your CSV file
            </span>

            <span className="mt-2 text-sm text-gray-500">
              CSV files only
            </span>

            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {fileName && (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-blue-50 p-4">
              <FileSpreadsheet className="text-[#082C8B]" />

              <span className="flex-1 text-sm font-semibold text-gray-800">
                {fileName}
              </span>

              <button
                type="button"
                onClick={resetUpload}
                className="text-red-600"
                title="Remove file"
              >
                <Trash2 size={18} />
              </button>
            </div>
          )}
        </section>

        {/* STEP 5 */}
        {questions.length > 0 && (
          <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Step 5: Preview Questions
                </h2>

                <p className="mt-1 text-sm text-gray-600">
                  Review your questions before importing.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 text-sm">
                <span className="rounded-lg bg-blue-50 px-3 py-2 font-semibold text-blue-800">
                  {questions.length} questions
                </span>

                <span className="rounded-lg bg-teal-50 px-3 py-2 font-semibold text-teal-800">
                  {totalMarks} marks
                </span>

                <span
                  className={`rounded-lg px-3 py-2 font-semibold ${
                    invalidCount
                      ? "bg-red-50 text-red-700"
                      : "bg-green-50 text-green-700"
                  }`}
                >
                  {invalidCount} errors
                </span>
              </div>
            </div>

            <div className="max-h-[650px] space-y-4 overflow-y-auto">
              {questions.map((q, index) => (
                <article
                  key={index}
                  className={`rounded-lg border p-4 ${
                    q.errors.length
                      ? "border-red-300 bg-red-50"
                      : "border-gray-200"
                  }`}
                >
                  <div className="flex justify-between gap-3">
                    <p className="font-bold text-gray-900">
                      {index + 1}.{" "}
                      {q.question_text || "Missing question"}
                    </p>

                    <span className="shrink-0 text-sm font-semibold text-teal-700">
                      {q.marks || 0} marks
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                    <p>A. {q.option_a || "Missing"}</p>
                    <p>B. {q.option_b || "Missing"}</p>
                    {q.option_c && <p>C. {q.option_c}</p>}
                    {q.option_d && <p>D. {q.option_d}</p>}
                  </div>

                  <p className="mt-3 text-sm font-semibold text-teal-700">
                    Correct answer: {q.correct_answer}
                  </p>

                  {q.errors.length > 0 && (
                    <div className="mt-3 text-sm text-red-700">
                      {q.errors.map((item, i) => (
                        <p key={i}>• {item}</p>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-gray-200 pt-5">
              <button
                type="button"
                onClick={importQuestions}
                disabled={
                  uploading ||
                  invalidCount > 0 ||
                  !selectedAssessment ||
                  !selectedCohort ||
                  loading
                }
                className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <RefreshCw
                      size={18}
                      className="animate-spin"
                    />
                    Importing {successCount}/{questions.length}...
                  </>
                ) : (
                  <>
                    <Upload size={18} />
                    Import All Questions
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetUpload}
                disabled={uploading}
                className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700"
              >
                Cancel Upload
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
