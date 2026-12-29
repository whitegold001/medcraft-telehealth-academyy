
import { NextResponse, connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";
const SIGNED_URL_SECONDS = 60 * 60 * 4;

function response(payload: Record<string, unknown>, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
    },
  });
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function GET(request: Request) {
  await connection();

  try {
    const token = request.headers
      .get("authorization")
      ?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!token) {
      return response(
        { success: false, error: "Please sign in again." },
        401
      );
    }

    const admin = getAdminClient();

    const { data: authData, error: authError } =
      await admin.auth.getUser(token);

    const user = authData?.user;

    if (authError || !user) {
      return response(
        { success: false, error: "Your session has expired." },
        401
      );
    }

    // Verify student account.
    const { data: profile, error: profileError } =
      await admin
        .from("profiles")
        .select("id, role, cohort_id, payment_status, enrollment_status")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) throw profileError;

    if (
      !profile ||
      String(profile.role).toLowerCase() !== "student"
    ) {
      return response(
        { success: false, error: "Student access required." },
        403
      );
    }

    // Collect cohort assignments from all supported MedCraft records.
    const cohortIds = new Set<string>();

    // Profile cohort.
    if (
      profile.cohort_id &&
      String(profile.payment_status || "").toLowerCase() === "paid" &&
      String(profile.enrollment_status || "").toLowerCase() === "active"
    ) {
      cohortIds.add(String(profile.cohort_id));
    }

    // Student table cohort.
    const { data: student, error: studentError } =
      await admin
        .from("students")
        .select("id, cohort_id")
        .eq("id", user.id)
        .maybeSingle();

    if (studentError) {
      console.warn("Student cohort lookup:", studentError.message);
    }

    if (student?.cohort_id) {
      cohortIds.add(String(student.cohort_id));
    }

    // Active paid course enrolments.
    const { data: enrollments, error: enrollmentError } =
      await admin
        .from("course_enrollments")
        .select("cohort_id")
        .eq("student_id", user.id)
        .ilike("payment_status", "paid")
        .ilike("enrollment_status", "active")
        .not("cohort_id", "is", null);

    if (enrollmentError) throw enrollmentError;

    for (const enrollment of enrollments || []) {
      if (enrollment.cohort_id) {
        cohortIds.add(String(enrollment.cohort_id));
      }
    }

    if (cohortIds.size === 0) {
      return response({
        success: true,
        resources: [],
        message:
          "No cohort is assigned to your student account. Please contact the academy.",
      });
    }

    // Find classes belonging to the student's assigned cohorts.
    const { data: classes, error: classError } =
      await admin
        .from("live_classes")
        .select("id, title, cohort_id")
        .in("cohort_id", Array.from(cohortIds));

    if (classError) throw classError;

    const classIds = (classes || []).map((item) => item.id);

    if (classIds.length === 0) {
      return response({
        success: true,
        resources: [],
        message:
          "No live classes have been assigned to your cohort yet.",
      });
    }

    // Load published resources belonging to those classes.
    const { data: resourceRows, error: resourceError } =
      await admin
        .from("live_class_resources")
        .select(
          "id, live_class_id, title, description, resource_type, original_file_name, mime_type, file_size_bytes, storage_bucket, storage_path, created_at"
        )
        .in("live_class_id", classIds)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (resourceError) throw resourceError;

    const classMap = new Map(
      (classes || []).map((item) => [
        String(item.id),
        String(item.title),
      ])
    );

    // Generate secure download and viewing links.
    const resources = await Promise.all(
      (resourceRows || []).map(async (item) => {
        const storage = admin.storage.from(
          item.storage_bucket || BUCKET
        );

        const [view, download] = await Promise.all([
          storage.createSignedUrl(
            item.storage_path,
            SIGNED_URL_SECONDS
          ),
          storage.createSignedUrl(
            item.storage_path,
            SIGNED_URL_SECONDS,
            { download: item.original_file_name }
          ),
        ]);

        if (view.error || download.error) {
          console.error(
            "Unable to create resource links:",
            item.id,
            view.error || download.error
          );
          return null;
        }

        return {
          id: item.id,
          live_class_id: item.live_class_id,
          class_title:
            classMap.get(String(item.live_class_id)) || "Class Materials",
          title: item.title,
          description: item.description,
          resource_type: item.resource_type,
          original_file_name: item.original_file_name,
          mime_type: item.mime_type,
          file_size_bytes: Number(item.file_size_bytes),
          created_at: item.created_at,
          signed_url: view.data.signedUrl,
          download_url: download.data.signedUrl,
        };
      })
    );

    const availableResources = resources.filter(
      (item) => item !== null
    );

    return response({
      success: true,
      resources: availableResources,
      message:
        availableResources.length === 0
          ? "No published materials are available for your cohort yet."
          : "",
    });
  } catch (error) {
    console.error("Student class materials error:", error);

    return response(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load class materials.",
      },
      500
    );
  }
}
