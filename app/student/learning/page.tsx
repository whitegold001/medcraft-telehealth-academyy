
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  RefreshCw,
  Search,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  programme: string | null;
  cohort_id: string | null;
  enrollment_status: string | null;
};

type Course = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string | null;
};

export default function StudentLearningPage() {
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function loadLearningPortal() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in to access your learning portal.");
        return;
      }

      const { data: student, error: profileError } = await supabase
        .from("profiles")
        .select(
          "id, full_name, programme, cohort_id, enrollment_status"
        )
        .eq("id", user.id)
        .single();

      if (profileError || !student) {
        setError("Unable to find your student profile.");
        return;
      }

      setProfile(student);

      if (
        student.enrollment_status?.toLowerCase() !== "active"
      ) {
        setError(
          "Your enrolment is not active. Please contact MedCraft administration."
        );
        return;
      }

      const { data: courseData, error: courseError } =
        await supabase
          .from("courses")
          .select(
            "id, title, description, thumbnail_url, status"
          )
          .eq("status", "published")
          .order("created_at", { ascending: false });

      if (courseError) {
        setError(
          "Unable to load courses: " + courseError.message
        );
        return;
      }

      setCourses(courseData || []);
    } catch {
      setError("Something went wrong. Please refresh the page.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLearningPortal();
  }, []);

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:underline"
        >
          ← Student Dashboard
        </Link>

        <header className="mb-8 rounded-2xl bg-[#082C8B] p-7 text-white sm:p-10">
          <div className="flex items-center gap-3">
            <GraduationCap size={35} className="text-[#12B6AE]" />
            <p className="font-semibold tracking-wide">
              MEDCRAFT TELEHEALTH ACADEMY
            </p>
          </div>

          <h1 className="mt-6 text-3xl font-bold sm:text-4xl">
            My Learning Portal
          </h1>

          <p className="mt-3 max-w-2xl text-blue-100">
            Welcome, {profile?.full_name || "Student"}.
            Continue your journey towards becoming a
            skilled healthcare professional.
          </p>

          <div className="mt-5 text-sm text-blue-100">
            Programme: {profile?.programme || "Not assigned"}
          </div>
        </header>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} />
            <div>
              <p className="font-semibold">Notice</p>
              <p className="text-sm">{error}</p>
            </div>
          </div>
        )}

        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-[#082C8B]">
              Available Courses
            </h2>
            <p className="mt-1 text-gray-600">
              Explore your published learning programmes.
            </p>
          </div>

          <button
            onClick={loadLearningPortal}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-3 font-semibold text-gray-700"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        <div className="relative mb-6">
          <Search
            className="absolute left-4 top-3.5 text-gray-400"
            size={19}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-12 pr-4 text-black outline-none focus:border-[#12B6AE]"
          />
        </div>

        {loading ? (
          <div className="rounded-xl bg-white p-12 text-center">
            <RefreshCw className="mx-auto mb-3 animate-spin text-[#12B6AE]" size={30} />
            <p className="text-gray-600">
              Loading your learning portal...
            </p>
          </div>
        ) : !error && filteredCourses.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
            <BookOpen className="mx-auto mb-4 text-gray-400" size={40} />
            <h3 className="font-bold text-gray-800">
              No courses available
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Published courses will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
              >
                {course.thumbnail_url ? (
                  <img
                    src={course.thumbnail_url}
                    alt={course.title}
                    className="h-48 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-blue-50">
                    <BookOpen size={55} className="text-[#082C8B]" />
                  </div>
                )}

                <div className="p-5">
                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    Published Course
                  </span>

                  <h3 className="mt-4 text-lg font-bold text-[#082C8B]">
                    {course.title}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-sm text-gray-600">
                    {course.description || "Explore this learning programme."}
                  </p>

                  <Link
                    href={`/student/learning/${course.id}`}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-3 font-semibold text-white hover:bg-blue-900"
                  >
                    Open Course
                    <ArrowRight size={17} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <footer className="mt-12 border-t border-gray-200 py-6 text-center text-sm text-gray-500">
          MedCraft Telehealth Academy
          <br />
          Bridging Skills to Virtual Healthcare
        </footer>

      </div>
    </main>
  );
}
