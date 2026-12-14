
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  BookOpen,
  Clock,
  ArrowLeft,
  ClipboardCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";

type Assessment = {
  id: string;
  title: string;
  description: string | null;
  assessment_type: string | null;
  total_marks: number | null;
  pass_mark: number | null;
  duration_minutes: number | null;
  cohort_id: string | null;
  status: string | null;
};

export default function StudentAssessmentsPage() {
  const supabase = createClient();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [studentName, setStudentName] = useState("");

  useEffect(() => {
    loadAssessments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadAssessments() {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setMessage("Please log in to access your examinations.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, programme, cohort_id, enrollment_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        setMessage("Your student profile could not be found.");
        return;
      }

      setStudentName(profile.full_name || "Student");

      if (profile.enrollment_status?.toLowerCase() !== "active") {
        setMessage("Your enrolment is not active. Please contact the academy.");
        return;
      }

      const { data, error } = await supabase
        .from("assessments")
        .select(
          "id, title, description, assessment_type, total_marks, pass_mark, duration_minutes, cohort_id, status"
        )
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (error) {
        setMessage("Unable to load examinations: " + error.message);
        return;
      }

      const eligible = (data || []).filter(
        (assessment) =>
          !assessment.cohort_id ||
          assessment.cohort_id === profile.cohort_id
      );

      setAssessments(eligible);
    } catch {
      setMessage("An unexpected error occurred while loading examinations.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-gray-900 sm:px-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/student/dashboard"
          className="mb-8 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Student Dashboard
        </Link>

        <header className="mb-8 rounded-2xl bg-[#082C8B] p-8 text-white">
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-200">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            My Examinations
          </h1>

          <p className="mt-3 text-blue-100">
            Welcome, {studentName || "Student"}.
            Access your available assessments and examinations here.
          </p>
        </header>

        {message && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} className="shrink-0" />
            {message}
          </div>
        )}

        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#082C8B]">
            Available Examinations
          </h2>

          <button
            onClick={loadAssessments}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-[#12B6AE]" size={35} />
          </div>
        ) : assessments.length === 0 && !message ? (
          <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
            <BookOpen className="mx-auto mb-4 text-gray-400" size={40} />
            <h3 className="font-bold text-gray-800">
              No examinations available
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Your examinations will appear here when published by the academy.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {assessments.map((assessment) => (
              <article
                key={assessment.id}
                className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-[#12B6AE]">
                  <ClipboardCheck size={26} />
                </div>

                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold capitalize text-[#082C8B]">
                  {assessment.assessment_type || "Assessment"}
                </span>

                <h3 className="mt-4 text-xl font-bold text-[#082C8B]">
                  {assessment.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-gray-600">
                  {assessment.description || "Complete this assessment as instructed by your academy."}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-gray-100 pt-5">
                  <div>
                    <p className="text-xs text-gray-500">Total Marks</p>
                    <p className="mt-1 font-bold">
                      {assessment.total_marks ?? 0}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Pass Mark</p>
                    <p className="mt-1 font-bold">
                      {assessment.pass_mark ?? 0}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Clock size={16} />
                    {assessment.duration_minutes ?? 30} minutes
                  </div>
                </div>

                <button
                  disabled
                  className="mt-6 w-full cursor-not-allowed rounded-lg bg-gray-200 px-5 py-3 font-bold text-gray-500"
                >
                  Examination Interface Coming Next
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}