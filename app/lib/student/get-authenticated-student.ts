
import "server-only";

import { createClient } from "@/lib/supabase/server";

export type AuthenticatedStudent = {
  id: string;
  full_name: string;
  email: string;
  course_id: string | null;
  cohort: string | null;
  cohort_id: string | null;
  enrollment_status: string | null;
  payment_status: string | null;
};

export async function getAuthenticatedStudent(): Promise<{
  user: { id: string; email?: string };
  student: AuthenticatedStudent;
  supabase: Awaited<ReturnType<typeof createClient>>;
}> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please sign in to continue.");
  }

  // Look up the student using the authenticated Supabase user ID.
  const { data: student, error } = await supabase
    .from("students")
    .select(
      "id, full_name, email, course_id, cohort, cohort_id, enrollment_status, payment_status"
    )
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error) {
    console.error("Student lookup failed:", error.message);
    throw new Error("Unable to retrieve your student record.");
  }

  if (!student) {
    throw new Error(
      "Your student record is not linked to your login. Please contact the academy administrator."
    );
  }

  if (student.enrollment_status?.toLowerCase() !== "active") {
    throw new Error("Your student enrolment is not active.");
  }

  if (student.payment_status?.toLowerCase() !== "paid") {
    throw new Error("Your payment must be confirmed before accessing examinations.");
  }

  return {
    user: {
      id: user.id,
      email: user.email,
    },
    student: student as AuthenticatedStudent,
    supabase,
  };
}
