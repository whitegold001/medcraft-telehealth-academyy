
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

import {
  ArrowLeft,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  Loader2,
} from "lucide-react";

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
].join("\r\n");

const REQUIRED_HEADERS = [
  "question_text",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "correct_answer",
  "marks",
];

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
    } else if (
      (char === "\n" || char === "\r") &&
      !quoted
    ) {
      if (char === "\r" && text[i + 1] === "\n") {
        i++;
      }

      row.push(value.trim());

      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  if (quoted) {
    throw new Error(
      "Your CSV contains an unclosed quotation mark."
    );
  }

  row.push(value.trim());

  if (row.some((cell) => cell !== "")) {
    rows.push(row);
  }

  return rows;
}

function downloadTemplate() {
  const blob = new Blob(
    ["\uFEFF" + CSV_TEMPLATE],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "medcraft-assessment-template.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export default function BulkAssessmentUploadPage() {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // -----------------------------------------
  // LOAD ASSESSMENTS AND COHORTS
  // -----------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [assessmentResult, cohortResult] =
        await Promise.all([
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
        throw new Error(
          "Unable to load assessments: " +
            assessmentResult.error.message
        );
      }

      if (cohortResult.error) {
        throw new Error(
          "Unable to load cohorts: " +
            cohortResult.error.message
        );
      }

      setAssessments(assessmentResult.data || []);
      setCohorts(cohortResult.data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessment data."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // -----------------------------------------
  // RESET CSV UPLOAD
  // -----------------------------------------

  function resetUpload() {
    setQuestions([]);
    setFileName("");
    setMessage("");
    setError("");
    setSuccessCount(0);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // -----------------------------------------
  // READ AND VALIDATE CSV FILE
  // -----------------------------------------

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setQuestions([]);
    setMessage("");
    setError("");
    setSuccessCount(0);
    setFileName(file.name);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file (.csv).");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("CSV file cannot exceed 5 MB.");
      event.target.value = "";
      return;
    }

    try {
      const content = await file.text();
      const rows = parseCSV(content);

      if (rows.length < 2) {
        throw new Error(
          "The CSV contains no questions."
        );
      }

      const headers = rows[0].map((header) =>
        header
          .replace(/^\uFEFF/, "")
          .trim()
          .toLowerCase()
      );

      const missingHeaders = REQUIRED_HEADERS.filter(
        (header) => !headers.includes(header)
      );

      if (missingHeaders.length > 0) {
        throw new Error(
          "Missing CSV columns: " +
            missingHeaders.join(", ")
        );
      }

      const duplicateHeaders = headers.filter(
        (header, index) =>
          headers.indexOf(header) !== index
      );

      if (duplicateHeaders.length > 0) {
        throw new Error(
          "Duplicate CSV columns found: " +
            [...new Set(duplicateHeaders)].join(", ")
        );
      }

      const parsed: ImportQuestion[] = rows
        .slice(1)
        .map((row, index) => {
          const get = (name: string) => {
            const position = headers.indexOf(name);

            return position >= 0
              ? row[position] || ""
              : "";
          };

          const question = get("question_text");
          const optionA = get("option_a");
          const optionB = get("option_b");
          const optionC = get("option_c");
          const optionD = get("option_d");

          const answer = get("correct_answer")
            .trim()
            .toUpperCase();

          const marksValue = get("marks");
          const marks = Number(marksValue);

          const errors: string[] = [];

          if (!question) {
            errors.push("Question is required.");
          }

          if (!optionA) {
            errors.push("Option A is required.");
          }

          if (!optionB) {
            errors.push("Option B is required.");
          }

          if (!["A", "B", "C", "D"].includes(answer)) {
            errors.push(
              "Correct answer must be A, B, C or D."
            );
          }

          if (answer === "C" && !optionC) {
            errors.push(
              "Option C is required for this answer."
            );
          }

          if (answer === "D" && !optionD) {
            errors.push(
              "Option D is required for this answer."
            );
          }

          if (
            !marksValue ||
            !Number.isInteger(marks) ||
            marks < 1
          ) {
            errors.push(
              "Marks must be a positive whole number."
            );
          }

          if (row.length > headers.length) {
            errors.push(
              "This row contains more values than the CSV headers."
            );
          }

          return {
            question_text: question,
            option_a: optionA,
            option_b: optionB,
            option_c: optionC || null,
            option_d: optionD || null,
            correct_answer: answer,
            marks: Number.isInteger(marks) ? marks : 0,
            question_order: index + 1,
            errors,
          };
        });

      setQuestions(parsed);

      const invalidCount = parsed.filter(
        (question) => question.errors.length > 0
      ).length;

      setMessage(
        `Loaded ${parsed.length} questions. ${invalidCount} question(s) need correction.`
      );

      event.target.value = "";
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read CSV file."
      );

      event.target.value = "";
    }
  }

  // -----------------------------------------
  // RECALCULATE ASSESSMENT TOTAL MARKS
  // -----------------------------------------

  async function recalculateTotalMarks(
    assessmentId: string
  ) {
    const { data, error: fetchError } = await supabase
      .from("assessment_questions")
      .select("marks")
      .eq("assessment_id", assessmentId);

    if (fetchError) {
      throw new Error(
        "Unable to calculate assessment marks: " +
          fetchError.message
      );
    }

    const questionsWithMarks = (data || []) as Array<{
  marks: number | string | null;
}>;

const total = questionsWithMarks.reduce<number>(
  (
    sum: number,
    question: { marks: number | string | null }
  ) => {
    return sum + (Number(question.marks) || 0);
  },
  0
);

    const { error: updateError } = await supabase
      .from("assessments")
      .update({ total_marks: total })
      .eq("id", assessmentId);

    if (updateError) {
      throw new Error(
        "Unable to update assessment total marks: " +
          updateError.message
      );
    }

    return total;
  }

  // -----------------------------------------
  // IMPORT QUESTIONS
  // -----------------------------------------

  async function importQuestions() {
    if (uploading) return;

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

    const invalidQuestions = questions.filter(
      (question) => question.errors.length > 0
    );

    if (invalidQuestions.length > 0) {
      setError(
        `Cannot import: ${invalidQuestions.length} question(s) contain errors.`
      );
      return;
    }

    const assessment = assessments.find(
      (item) => item.id === selectedAssessment
    );

    const cohort = cohorts.find(
      (item) => item.id === selectedCohort
    );

    if (!assessment || !cohort) {
      setError(
        "The selected assessment or cohort could not be found. Refresh and try again."
      );
      return;
    }

    const confirmed = window.confirm(
      `Import ${questions.length} questions into "${assessment.title}" for "${cohort.name}"?`
    );

    if (!confirmed) return;

    setUploading(true);
    setError("");
    setMessage("");
    setSuccessCount(0);

    let imported = 0;
    let finishedImport = false;

    try {
      // 1. Assign selected cohort to assessment.

      const { error: cohortUpdateError } = await supabase
        .from("assessments")
        .update({
          cohort_id: selectedCohort,
        })
        .eq("id", selectedAssessment);

      if (cohortUpdateError) {
        throw new Error(
          "Unable to assign cohort: " +
            cohortUpdateError.message
        );
      }

      // 2. Find existing question order.

      const { data: existing, error: fetchError } =
        await supabase
          .from("assessment_questions")
          .select("question_order")
          .eq("assessment_id", selectedAssessment)
          .order("question_order", {
            ascending: false,
          })
          .limit(1);

      if (fetchError) {
        throw new Error(
          "Unable to check existing questions: " +
            fetchError.message
        );
      }

      const startingOrder =
        Number(existing?.[0]?.question_order || 0) + 1;

      // 3. Prepare import payload.

      const payload = questions.map((question, index) => ({
        assessment_id: selectedAssessment,
        question_text: question.question_text,
        option_a: question.option_a,
        option_b: question.option_b,
        option_c: question.option_c,
        option_d: question.option_d,
        correct_answer: question.correct_answer,
        marks: question.marks,
        question_order: startingOrder + index,
      }));

      // 4. Import in batches of 100.

      for (
        let index = 0;
        index < payload.length;
        index += 100
      ) {
        const batch = payload.slice(index, index + 100);

        const { error: insertError } = await supabase
          .from("assessment_questions")
          .insert(batch);

        if (insertError) {
          throw new Error(
            `Import failed after ${imported} questions: ${insertError.message}`
          );
        }

        imported += batch.length;
        setSuccessCount(imported);
      }

      finishedImport = true;

      // 5. Recalculate total assessment marks.

      const totalMarks = await recalculateTotalMarks(
        selectedAssessment
      );

      setMessage(
        `Success! ${imported} questions imported into "${assessment.title}" and assigned to "${cohort.name}". Total assessment marks: ${totalMarks}.`
      );

      // 6. Reset upload after successful import.

      setQuestions([]);
      setFileName("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setSuccessCount(imported);
    } catch (err) {
      console.error("Assessment import error:", err);

      const errorMessage =
        err instanceof Error
          ? err.message
          : "Unable to import questions.";

      if (imported > 0) {
        // Keep total marks correct even if a later batch fails.
        try {
          await recalculateTotalMarks(selectedAssessment);
        } catch (recalculationError) {
          console.error(
            "Partial import marks recalculation failed:",
            recalculationError
          );
        }

        setError(
          `Import stopped after ${imported} question(s). ${errorMessage}`
        );
      } else {
        setError(errorMessage);
      }
    } finally {
      setUploading(false);
    }
  }

  // -----------------------------------------
  // CALCULATE PREVIEW STATISTICS
  // -----------------------------------------

  const invalidCount = questions.filter(
    (question) => question.errors.length > 0
  ).length;

  const totalMarks = questions.reduce(
    (sum, question) => sum + question.marks,
    0
  );

  const selectedAssessmentName = assessments.find(
    (item) => item.id === selectedAssessment
  )?.title;

  const selectedCohortName = cohorts.find(
    (item) => item.id === selectedCohort
  )?.name;

  // -----------------------------------------
  // RENDER PAGE
  // -----------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}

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
            Import multiple assessment questions and assign
            the assessment to a specific cohort.
          </p>
        </header>

        {/* SUCCESS MESSAGE */}

        {message && (
          <div className="mb-5 flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={20} className="shrink-0" />
            <p>{message}</p>
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle size={20} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* STEP 1: TEMPLATE */}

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
            className="inline-flex items-center gap-2 rounded-lg border border-[#082C8B] px-5 py-3 font-semibold text-[#082C8B] transition hover:bg-blue-50"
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

        {/* STEP 2: SELECT ASSESSMENT */}

        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-[#082C8B]">
            Step 2: Select Assessment
          </h2>

          {loading ? (
            <p className="flex items-center gap-2 text-gray-500">
              <Loader2 size={17} className="animate-spin" />
              Loading assessments...
            </p>
          ) : (
            <select
              value={selectedAssessment}
              onChange={(event) =>
                setSelectedAssessment(event.target.value)
              }
              disabled={uploading}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE] disabled:bg-gray-100"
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

        {/* STEP 3: SELECT COHORT */}

        <section className="mb-6 rounded-xl border border-teal-200 bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-xl font-bold text-[#082C8B]">
            Step 3: Select Cohort
          </h2>

          <p className="mb-4 text-sm text-gray-600">
            Choose which student cohort will take this
            assessment. This selection will be saved to the
            assessment.
          </p>

          {loading ? (
            <p className="flex items-center gap-2 text-gray-500">
              <Loader2 size={17} className="animate-spin" />
              Loading cohorts...
            </p>
          ) : (
            <select
              value={selectedCohort}
              onChange={(event) =>
                setSelectedCohort(event.target.value)
              }
              disabled={uploading}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE] disabled:bg-gray-100"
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

          {selectedCohortName && (
            <p className="mt-3 text-sm font-semibold text-teal-700">
              Selected cohort: {selectedCohortName}
            </p>
          )}
        </section>

        {/* STEP 4: UPLOAD CSV */}

        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#082C8B]">
              Step 4: Upload CSV File
            </h2>

            {questions.length > 0 && (
              <button
                type="button"
                onClick={resetUpload}
                disabled={uploading}
                className="inline-flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
              >
                <Trash2 size={16} />
                Clear file
              </button>
            )}
          </div>

          <label
            htmlFor="csv-file"
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-slate-50 p-10 text-center transition ${
              uploading
                ? "cursor-not-allowed opacity-50"
                : "cursor-pointer hover:border-[#12B6AE] hover:bg-teal-50"
            }`}
          >
            <Upload
              size={38}
              className="mb-3 text-[#12B6AE]"
            />

            <span className="font-bold text-[#082C8B]">
              Click to select your CSV file
            </span>

            <span className="mt-2 text-sm text-gray-500">
              CSV files only · Maximum 5 MB
            </span>

            <input
              ref={fileInputRef}
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />
          </label>

          {fileName && (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-blue-50 p-4">
              <FileSpreadsheet className="shrink-0 text-[#082C8B]" />

              <span className="flex-1 break-all text-sm font-semibold text-gray-800">
                {fileName}
              </span>

              <button
                type="button"
                onClick={resetUpload}
                disabled={uploading}
                className="text-red-600 disabled:opacity-50"
                title="Remove file"
              >
                <Trash2 size={18} />
              </button>
            </div>
          )}
        </section>

        {/* STEP 5: PREVIEW QUESTIONS */}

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
                    invalidCount > 0
                      ? "bg-red-50 text-red-700"
                      : "bg-green-50 text-green-700"
                  }`}
                >
                  {invalidCount} errors
                </span>
              </div>
            </div>

            {selectedAssessmentName && (
              <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                <strong>Assessment:</strong>{" "}
                {selectedAssessmentName}
                {selectedCohortName && (
                  <>
                    {" · "}
                    <strong>Cohort:</strong>{" "}
                    {selectedCohortName}
                  </>
                )}
              </div>
            )}

            <div className="max-h-[650px] space-y-4 overflow-y-auto">
              {questions.map((question, index) => (
                <article
                  key={index}
                  className={`rounded-lg border p-4 ${
                    question.errors.length > 0
                      ? "border-red-300 bg-red-50"
                      : "border-gray-200"
                  }`}
                >
                  <div className="flex justify-between gap-3">
                    <p className="font-bold text-gray-900">
                      {index + 1}.{" "}
                      {question.question_text || "Missing question"}
                    </p>

                    <span className="shrink-0 text-sm font-semibold text-teal-700">
                      {question.marks} marks
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                    <p>A. {question.option_a || "Missing"}</p>
                    <p>B. {question.option_b || "Missing"}</p>

                    {question.option_c && (
                      <p>C. {question.option_c}</p>
                    )}

                    {question.option_d && (
                      <p>D. {question.option_d}</p>
                    )}
                  </div>

                  <p className="mt-3 text-sm font-semibold text-teal-700">
                    Correct answer: {question.correct_answer}
                  </p>

                  {question.errors.length > 0 && (
                    <div className="mt-3 space-y-1 text-sm text-red-700">
                      {question.errors.map((item, errorIndex) => (
                        <p key={errorIndex}>
                          • {item}
                        </p>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* IMPORT PROGRESS */}

            {uploading && (
              <div className="mt-5 rounded-lg bg-blue-50 p-4">
                <div className="mb-2 flex justify-between text-sm font-semibold text-blue-800">
                  <span>Importing questions...</span>
                  <span>
                    {successCount}/{questions.length}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full rounded-full bg-[#12B6AE] transition-all"
                    style={{
                      width: `${
                        questions.length > 0
                          ? (successCount / questions.length) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* ACTION BUTTONS */}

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
                className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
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
