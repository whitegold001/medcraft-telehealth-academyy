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

type StudentAuthResult = {
  user: Awaited<ReturnType<Awaited<ReturnType<typeof createClient>>["auth"]["getUser"]>>["data"]["user"];
  student: AuthenticatedStudent | null;
  supabase: Awaited<ReturnType<typeof createClient>>;
  error: string | null;
  status: number;
};

export async function getAuthenticatedStudent(): Promise<StudentAuthResult> {
  const supabase = await createClient();

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        user: null,
        student: null,
        supabase,
        error: "Please sign in to continue.",
        status: 401,
      };
    }

    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(`
        id,
        full_name,
        email,
        course_id,
        cohort,
        cohort_id,
        enrollment_status,
        payment_status
      `)
      .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
      .maybeSingle();

    if (studentError) {
      console.error("Student lookup error:", studentError);

      return {
        user,
        student: null,
        supabase,
        error: "Unable to retrieve your student record.",
        status: 500,
      };
    }

    if (!student) {
      return {
        user,
        student: null,
        supabase,
        error: "Your student record is not linked to your login. Please contact the academy administrator.",
        status: 404,
      };
    }

    if (student.enrollment_status?.toLowerCase() !== "active") {
      return {
        user,
        student: null,
        supabase,
        error: "Your student enrolment is not active.",
        status: 403,
      };
    }

    if (student.payment_status?.toLowerCase() !== "paid") {
      return {
        user,
        student: null,
        supabase,
        error: "Your payment has not been confirmed.",
        status: 403,
      };
    }

    return {
      user,
      student: student as AuthenticatedStudent,
      supabase,
      error: null,
      status: 200,
    };
  } catch (error) {
    console.error("Student authentication error:", error);

    return {
      user: null,
      student: null,
      supabase,
      error: "An unexpected authentication error occurred.",
      status: 500,
    };
  }
}
