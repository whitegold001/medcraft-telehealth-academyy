
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Clock,
  Award,
  RefreshCw,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Assessment = {
  id: string;
  title: string;
  description: string | null;
  assessment_type: string | null;
  total_marks: number | null;
  pass_mark: number | null;
  duration_minutes: number | null;
  cohort_id: string | null;
  created_at: string;
};

export default function StudentAssessmentsPage() {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAssessments() {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in to view your assessments.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, cohort_id, enrollment_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Student profile could not be found.");
      }

      if (profile.enrollment_status?.toLowerCase() !== "active") {
        throw new Error("Your enrolment is not active.");
      }

      let query = supabase
        .from("assessments")
        .select(`
          id,
          title,
          description,
          assessment_type,
          total_marks,
          pass_mark,
          duration_minutes,
          cohort_id,
          created_at
        `)
        .eq("status", "published");

      if (profile.cohort_id) {
        query = query.or(
          `cohort_id.is.null,cohort_id.eq.${profile.cohort_id}`
        );
      } else {
        query = query.is("cohort_id", null);
      }

      const { data, error: assessmentError } = await query
        .order("created_at", { ascending: false });

      if (assessmentError) throw assessmentError;

      setAssessments(data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assessments."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssessments();
  }, []);

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          ← Student Dashboard
        </Link>

        <header className="mb-8 rounded-2xl bg-[#082C8B] p-7 text-white">
          <div className="flex items-center gap-3">
            <ClipboardList size={30} className="text-[#12B6AE]" />
            <span className="font-semibold text-teal-200">
              MEDCRAFT TELEHEALTH ACADEMY
            </span>
          </div>

          <h1 className="mt-5 text-3xl font-bold">
            My Assessments
          </h1>

          <p className="mt-3 text-blue-100">
            View and complete assessments assigned to your training cohort.
          </p>
        </header>

        {error && (
          <div className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw className="animate-spin text-[#082C8B]" size={32} />
          </div>
        ) : assessments.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <ClipboardList className="mx-auto mb-4 text-gray-300" size={48} />
            <h2 className="text-xl font-bold text-[#082C8B]">
              No Assessments Available
            </h2>
            <p className="mt-2 text-gray-500">
              Your instructors have not published any assessments for your cohort yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {assessments.map((assessment) => (
              <article
                key={assessment.id}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]">
                    <BookOpen size={24} />
                  </div>

                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold capitalize text-teal-800">
                    {assessment.assessment_type || "Assessment"}
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-bold text-[#082C8B]">
                  {assessment.title}
                </h2>

                <p className="mt-2 text-sm leading-6 text-gray-600">
                  {assessment.description || "Complete this assessment to test your knowledge."}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-gray-50 p-3">
                    <Award size={18} className="text-[#12B6AE]" />
                    <p className="mt-2 text-xs text-gray-500">Total Marks</p>
                    <p className="font-bold">{assessment.total_marks ?? 0}</p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3">
                    <Clock size={18} className="text-[#12B6AE]" />
                    <p className="mt-2 text-xs text-gray-500">Duration</p>
                    <p className="font-bold">
                      {assessment.duration_minutes ?? 0} minutes
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="mb-3 text-sm text-gray-600">
                    Pass mark: <strong>{assessment.pass_mark ?? 0}</strong>
                  </p>

                  <Link
                    href={`/student/assessments/${assessment.id}`}
                    className="block rounded-xl bg-[#082C8B] px-5 py-3 text-center font-bold text-white hover:bg-blue-900"
                  >
                    View Assessment
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-8 text-right">
          <button
            onClick={loadAssessments}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-[#082C8B]"
          >
            <RefreshCw size={16} />
            Refresh Assessments
          </button>
        </div>
      </div>
    </main>
  );
}
