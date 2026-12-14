
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type ApiError = {
  success: false;
  error: string;
};

function responseError(message: string, status = 400) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    } satisfies ApiError,
    { status }
  );
}

async function getActiveStudent() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: responseError("You must be logged in to access lesson progress.", 401),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, enrollment_status, cohort_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      error: responseError("Student profile could not be found.", 404),
    };
  }

  if (profile.role !== "student") {
    return {
      error: responseError("Only students can access lesson progress.", 403),
    };
  }

  if (
    typeof profile.enrollment_status !== "string" ||
    profile.enrollment_status.toLowerCase() !== "active"
  ) {
    return {
      error: responseError("Your student enrollment is not active.", 403),
    };
  }

  return {
    supabase,
    user,
    profile,
  };
}

// GET: Retrieve the logged-in student's lesson progress.
export async function GET() {
  try {
    const student = await getActiveStudent();

    if (student.error) {
      return student.error;
    }

    const { supabase, user } = student;

    const { data: progress, error } = await supabase
      .from("lesson_progress")
      .select(
        "id, lesson_id, completed, completed_at, last_accessed_at"
      )
      .eq("student_id", user.id)
      .order("last_accessed_at", { ascending: false });

    if (error) {
      console.error("Lesson progress fetch error:", error);

      return responseError("Unable to retrieve lesson progress.", 500);
    }

    const formattedProgress = (progress ?? []).map((item) => ({
      id: item.id,
      lesson_id: item.lesson_id,
      is_completed: item.completed,
      completed_at: item.completed_at,
      last_accessed_at: item.last_accessed_at,
    }));

    return NextResponse.json({
      success: true,
      progress: formattedProgress,
    });
  } catch (error) {
    console.error("Lesson progress GET error:", error);

    return responseError("An unexpected error occurred.", 500);
  }
}

// POST: Update or create lesson progress.
export async function POST(request: NextRequest) {
  try {
    const student = await getActiveStudent();

    if (student.error) {
      return student.error;
    }

    const { supabase, user, profile } = student;

    let body: {
      lesson_id?: unknown;
      is_completed?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return responseError("Invalid request body.");
    }

    const { lesson_id, is_completed } = body;

    if (
      typeof lesson_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        lesson_id
      )
    ) {
      return responseError("A valid lesson ID is required.");
    }

    if (typeof is_completed !== "boolean") {
      return responseError("is_completed must be true or false.");
    }

    // Verify that the lesson exists and is published.
    const { data: lesson, error: lessonError } = await supabase
      .from("course_lessons")
      .select("id, module_id, status")
      .eq("id", lesson_id)
      .maybeSingle();

    if (lessonError) {
      console.error("Lesson lookup error:", lessonError);

      return responseError("Unable to verify the requested lesson.", 500);
    }

    if (!lesson || lesson.status !== "published") {
      return responseError("This lesson is unavailable.", 404);
    }

    // Verify that the parent module exists and is published.
    const { data: module, error: moduleError } = await supabase
      .from("course_modules")
      .select("id, course_id, cohort_id, status")
      .eq("id", lesson.module_id)
      .maybeSingle();

    if (moduleError) {
      console.error("Module lookup error:", moduleError);

      return responseError("Unable to verify the lesson module.", 500);
    }

    if (!module || module.status !== "published") {
      return responseError("This lesson's module is unavailable.", 404);
    }

    // Restrict cohort-specific modules to the student's cohort.
    if (
      module.cohort_id &&
      module.cohort_id !== profile.cohort_id
    ) {
      return responseError(
        "You do not have access to this lesson.",
        403
      );
    }

    // Confirm that the student is enrolled in the course.
    const { data: enrollment, error: enrollmentError } = await supabase
      .from("course_enrollments")
      .select("id")
      .eq("student_id", user.id)
      .eq("course_id", module.course_id)
      .eq("enrollment_status", "active")
      .maybeSingle();

    if (enrollmentError) {
      console.error("Enrollment lookup error:", enrollmentError);

      return responseError("Unable to verify course enrollment.", 500);
    }

    if (!enrollment) {
      return responseError(
        "You are not actively enrolled in this course.",
        403
      );
    }

    const now = new Date().toISOString();

    // Store progress using the actual database column names.
    const { data: savedProgress, error: saveError } = await supabase
      .from("lesson_progress")
      .upsert(
        {
          student_id: user.id,
          lesson_id,
          completed: is_completed,
          completed_at: is_completed ? now : null,
          last_accessed_at: now,
        },
        {
          onConflict: "student_id,lesson_id",
        }
      )
      .select(
        "id, lesson_id, completed, completed_at, last_accessed_at"
      )
      .single();

    if (saveError) {
      console.error("Lesson progress save error:", saveError);

      return responseError("Unable to save lesson progress.", 500);
    }

    return NextResponse.json({
      success: true,
      message: is_completed
        ? "Lesson marked as completed successfully."
        : "Lesson progress updated successfully.",
      progress: {
        id: savedProgress.id,
        lesson_id: savedProgress.lesson_id,
        is_completed: savedProgress.completed,
        completed_at: savedProgress.completed_at,
        last_accessed_at: savedProgress.last_accessed_at,
      },
    });
  } catch (error) {
    console.error("Lesson progress POST error:", error);

    return responseError("An unexpected error occurred.", 500);
  }
}
