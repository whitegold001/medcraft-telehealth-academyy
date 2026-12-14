import { NextResponse, connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";
const SIGNED_URL_SECONDS = 4 * 60 * 60;

type JsonRecord = Record<string, unknown>;

function reply(body: JsonRecord, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
    },
  });
}

function getServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Server Supabase configuration is missing. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

const normalise = (value: unknown) => String(value ?? "").trim().toLowerCase();

export async function GET(request: Request) {
  await connection();

  try {
    const token = request.headers
      .get("authorization")
      ?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (!token) {
      return reply({ success: false, error: "Student login is required." }, 401);
    }

    const supabase = getServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;

    if (authError || !user) {
      return reply(
        { success: false, error: "Your session has expired. Please sign in again." },
        401
      );
    }

    // The MedCraft student profile is the primary source of cohort eligibility.
    // A student with a paid, active profile should not be blocked just because
    // a duplicate course_enrollments row is absent.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role, cohort_id, payment_status, enrollment_status")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(`Unable to verify your student profile: ${profileError.message}`);
    }

    if (!profile || normalise(profile.role) !== "student") {
      return reply(
        { success: false, error: "Student portal access is required." },
        403
      );
    }

    const profileEligible =
      normalise(profile.payment_status) === "paid" &&
      normalise(profile.enrollment_status) === "active";

    const cohortIds = new Set<string>();
    if (profileEligible && profile.cohort_id) {
      cohortIds.add(String(profile.cohort_id));
    }

    // Fallback for students whose profile has no assigned cohort. If the
    // profile has a cohort, never let an unrelated/stale enrolment row switch
    // the student into another cohort.
    let enrolmentWarning: string | null = null;
    if (!profile.cohort_id || !profileEligible) {
      const { data: enrolments, error: enrolmentError } = await supabase
        .from("course_enrollments")
        .select("cohort_id")
        .eq("student_id", user.id)
        .ilike("payment_status", "paid")
        .ilike("enrollment_status", "active")
        .not("cohort_id", "is", null)
        .range(0, 499);

      if (enrolmentError) {
        enrolmentWarning = enrolmentError.message;
      } else {
        for (const row of enrolments || []) {
          if (!row.cohort_id) continue;
          if (!profile.cohort_id || String(row.cohort_id) === String(profile.cohort_id)) {
            cohortIds.add(String(row.cohort_id));
          }
        }
      }
    }

    if (cohortIds.size === 0) {
      return reply({
        success: true,
        resources: [],
        message: enrolmentWarning
          ? `Your profile is not marked paid and active, and the enrolment check failed: ${enrolmentWarning}`
          : "Your account does not currently have an active, paid cohort assignment. Please contact MedCraft if this is unexpected.",
        diagnostics: {
          profileEligible,
          profileHasCohort: Boolean(profile.cohort_id),
          matchedCohorts: 0,
          matchedClasses: 0,
          publishedResources: 0,
          accessibleResources: 0,
        },
      });
    }

    const cohortList = Array.from(cohortIds);
    const { data: classes, error: classError } = await supabase
      .from("live_classes")
      .select("id, title, cohort_id")
      .in("cohort_id", cohortList)
      .range(0, 1999);

    if (classError) {
      throw new Error(`Unable to load live classes for your cohort: ${classError.message}`);
    }

    const classIds = (classes || []).map((item) => String(item.id));
    if (classIds.length === 0) {
      return reply({
        success: true,
        resources: [],
        message: "Your cohort is active, but no Zoom classes are assigned to it yet. Check the cohort selected when the admin created the class.",
        diagnostics: {
          profileEligible,
          matchedCohorts: cohortList.length,
          matchedClasses: 0,
          publishedResources: 0,
          accessibleResources: 0,
        },
      });
    }

    const { data: rows, error: resourceError } = await supabase
      .from("live_class_resources")
      .select(
        "id, live_class_id, title, description, resource_type, original_file_name, mime_type, file_size_bytes, storage_bucket, storage_path, is_published, created_at"
      )
      .in("live_class_id", classIds)
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .range(0, 999);

    if (resourceError) {
      throw new Error(`Unable to load published class resources: ${resourceError.message}`);
    }

    const classTitles = new Map<string, string>(
      (classes || []).map((item) => [String(item.id), String(item.title)])
    );

    const warnings: string[] = [];
    const signedRows = await Promise.all(
      (rows || []).map(async (resource) => {
        const storage = supabase.storage.from(resource.storage_bucket || BUCKET);
        const [view, download] = await Promise.all([
          storage.createSignedUrl(resource.storage_path, SIGNED_URL_SECONDS),
          storage.createSignedUrl(resource.storage_path, SIGNED_URL_SECONDS, {
            download: resource.original_file_name,
          }),
        ]);

        if (!view.data?.signedUrl || view.error || !download.data?.signedUrl || download.error) {
          const reason = view.error?.message || download.error?.message || "No signed URL was returned.";
          warnings.push(`${resource.title}: ${reason}`);
          console.error("MedCraft signed URL failed", resource.id, reason);
          return null;
        }

        return {
          id: resource.id,
          live_class_id: resource.live_class_id,
          class_title: classTitles.get(String(resource.live_class_id)) || "Class resource",
          title: resource.title,
          description: resource.description,
          resource_type: resource.resource_type,
          original_file_name: resource.original_file_name,
          mime_type: resource.mime_type,
          file_size_bytes: Number(resource.file_size_bytes),
          created_at: resource.created_at,
          signed_url: view.data.signedUrl,
          download_url: download.data.signedUrl,
        };
      })
    );

    const resources = signedRows.filter((item) => item !== null);
    const message = (rows || []).length === 0
      ? "No resources have been uploaded for your cohort's classes yet. Once the admin uploads a recording or PDF, it will appear here automatically."
      : warnings.length > 0
        ? `${warnings.length} published file(s) could not be opened. Other available resources are shown.`
        : "";

    return reply({
      success: true,
      resources,
      message,
      diagnostics: {
        profileEligible,
        matchedCohorts: cohortList.length,
        matchedClasses: classIds.length,
        publishedResources: (rows || []).length,
        accessibleResources: resources.length,
        signedUrlFailures: warnings.length,
      },
      warnings,
    });
  } catch (error) {
    console.error("Student class resources GET error:", error);
    return reply({
      success: false,
      error: error instanceof Error ? error.message : "Unable to load class resources.",
    }, 500);
  }
}
