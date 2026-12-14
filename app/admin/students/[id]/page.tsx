
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  BookOpen,
  GraduationCap,
  Loader2,
  ShieldCheck,
  CreditCard,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
  profile_photo_url: string | null;
};

function AdminStudentProfileContent() {
  const supabase = createClient();
  const params = useParams();
  const router = useRouter();

  const studentId = params.id as string;

  const [student, setStudent] = useState<Student | null>(null);
  const [cohortName, setCohortName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  async function loadStudent() {
    if (!studentId) return;

    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      router.replace("/login");
      return;
    }

    const { data: admin, error: adminError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const allowedRoles = ["admin", "super_admin"];

    if (
      adminError ||
      !admin ||
      !allowedRoles.includes(admin.role)
    ) {
      setError("Administrator access required.");
      setLoading(false);
      return;
    }

    const { data, error: studentError } = await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        phone,
        programme,
        cohort_id,
        payment_status,
        enrollment_status,
        profile_photo_url
      `)
      .eq("id", studentId)
      .eq("role", "student")
      .single();

    if (studentError || !data) {
      setError(studentError?.message || "Student not found.");
      setLoading(false);
      return;
    }

    setStudent(data as Student);

    if (data.cohort_id) {
      const { data: cohort } = await supabase
        .from("cohorts")
        .select("name")
        .eq("id", data.cohort_id)
        .maybeSingle();

      setCohortName(cohort?.name || "");
    }

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <Loader2 size={35} className="animate-spin text-[#082C8B]" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <main className="min-h-screen bg-[#F7FAFC] p-8">
        <div className="mx-auto max-w-3xl rounded-xl bg-white p-8">
          <h1 className="text-xl font-bold text-red-600">
            Unable to Load Student
          </h1>
          <p className="mt-3 text-gray-600">
            {error || "Student information is unavailable."}
          </p>
          <Link
            href="/admin/students"
            className="mt-5 inline-block font-semibold text-[#082C8B]"
          >
            Return to Students
          </Link>
        </div>
      </main>
    );
  }

  const details = [
    {
      label: "Email Address",
      value: student.email || "Not provided",
      icon: Mail,
    },
    {
      label: "Phone Number",
      value: student.phone || "Not provided",
      icon: Phone,
    },
    {
      label: "Training Programme",
      value: student.programme || "Not assigned",
      icon: BookOpen,
    },
    {
      label: "Cohort",
      value: cohortName || "Not assigned",
      icon: GraduationCap,
    },
    {
      label: "Payment Status",
      value: student.payment_status || "Not recorded",
      icon: CreditCard,
    },
    {
      label: "Enrolment Status",
      value: student.enrollment_status || "Not recorded",
      icon: ShieldCheck,
    },
  ];

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-gray-900 sm:px-8">
      <div className="mx-auto max-w-5xl">

        <Link
          href="/admin/students"
          className="mb-7 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Back to Students
        </Link>

        <header className="mb-8">
          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Student Profile
          </h1>
          <p className="mt-2 text-gray-600">
            View student information and enrolment details.
          </p>
        </header>

        <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-7 shadow-sm">
          <div className="flex flex-col items-center gap-5 sm:flex-row">

            {student.profile_photo_url ? (
              <img
                src={student.profile_photo_url}
                alt={student.full_name || "Student"}
                className="h-32 w-32 rounded-full border-4 border-blue-50 object-cover"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-full bg-blue-50">
                <User size={55} className="text-[#082C8B]" />
              </div>
            )}

            <div className="text-center sm:text-left">
              <h2 className="text-2xl font-bold text-[#082C8B]">
                {student.full_name || "Student"}
              </h2>

              <p className="mt-2 text-gray-500">
                {student.email}
              </p>

              <p className="mt-3 inline-block rounded-full bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800">
                Student Account
              </p>
            </div>

          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm">
          <h2 className="mb-6 text-xl font-bold text-[#082C8B]">
            Student Information
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            {details.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-gray-100 bg-[#F7FAFC] p-5"
                >
                  <div className="mb-3 flex items-center gap-2 text-[#12B6AE]">
                    <Icon size={19} />
                    <span className="text-sm font-semibold text-gray-600">
                      {item.label}
                    </span>
                  </div>

                  <p className="break-words font-bold capitalize text-gray-900">
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={loadStudent}
            className="rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white"
          >
            Refresh Student Details
          </button>

          <Link
            href="/admin/students"
            className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-gray-700"
          >
            All Students
          </Link>
        </div>

      </div>
    </main>
  );
}

export default function AdminStudentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading student profile...
        </div>
      }
    >
      <AdminStudentProfileContent />
    </Suspense>
  );
}
