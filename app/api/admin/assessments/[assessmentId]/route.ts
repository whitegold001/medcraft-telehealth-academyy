
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ assessmentId: string }> }
) {
  try {
    const { assessmentId } = await params;

    if (!assessmentId) {
      return NextResponse.json(
        { error: "Assessment ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 1. Authenticate administrator
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    // 2. Verify administrator role
    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (
      profileError ||
      !profile ||
!["admin", "super_admin"].includes(
  profile.role?.toLowerCase() || ""
)
    ) {
      return NextResponse.json(
        { error: "Access denied. Administrators only." },
        { status: 403 }
      );
    }

    // 3. Confirm assessment exists
    const { data: assessment, error: fetchError } =
      await supabase
        .from("assessments")
        .select("id, title")
        .eq("id", assessmentId)
        .single();

    if (fetchError || !assessment) {
      return NextResponse.json(
        { error: "Assessment not found." },
        { status: 404 }
      );
    }

    // 4. Delete assessment
    // Related questions and assessment results are deleted
    // automatically through ON DELETE CASCADE.
    const { error: deleteError } = await supabase
      .from("assessments")
      .delete()
      .eq("id", assessmentId);

    if (deleteError) {
      console.error("Assessment deletion error:", deleteError);

      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `"${assessment.title}" was deleted successfully.`,
    });

  } catch (error) {
    console.error("Delete assessment API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
