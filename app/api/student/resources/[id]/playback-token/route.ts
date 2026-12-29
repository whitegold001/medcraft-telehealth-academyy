
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getR2ObjectUrl } from "@/lib/cloudflare/r2";

const json = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

const normalize = (value: unknown) =>
  String(value ?? "").trim().toLowerCase();

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase configuration missing.");
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function authenticatedUser(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const bearer = request.headers.get("authorization");

  if (bearer?.startsWith("Bearer ")) {
    const { data, error } = await adminClient().auth.getUser(
      bearer.slice(7).trim()
    );

    return error ? null : data.user;
  }

  const cookieStore = await cookies();

  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {}
      },
    },
  });

  const { data, error } = await client.auth.getUser();

  return error ? null : data.user;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticatedUser(request);

    if (!user) {
      return json({
        success: false,
        error: "Authentication required.",
      }, 401);
    }

    const { id } = await context.params;

    if (!id) {
      return json({
        success: false,
        error: "Resource ID is required.",
      }, 400);
    }

    const db = adminClient();

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id, role, cohort_id, payment_status, enrollment_status")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || normalize(profile.role) !== "student") {
      return json({
        success: false,
        error: "Student access only.",
      }, 403);
    }

    const { data: enrollments, error: enrollmentError } = await db
      .from("course_enrollments")
      .select("cohort_id, payment_status, enrollment_status")
      .eq("student_id", user.id);

    if (enrollmentError) throw enrollmentError;

    const eligibleCohorts = new Set<string>();

    if (
      profile.cohort_id &&
      normalize(profile.payment_status) === "paid" &&
      normalize(profile.enrollment_status) === "active"
    ) {
      eligibleCohorts.add(String(profile.cohort_id));
    }

    for (const enrollment of enrollments || []) {
      if (
        enrollment.cohort_id &&
        normalize(enrollment.payment_status) === "paid" &&
        normalize(enrollment.enrollment_status) === "active"
      ) {
        eligibleCohorts.add(String(enrollment.cohort_id));
      }
    }

    const { data: resource, error: resourceError } = await db
      .from("learning_resource_files")
      .select(`
        id,
        cohort_id,
        folder_id,
        storage_path,
        resource_provider
      `)
      .eq("id", id)
      .maybeSingle();

    if (resourceError) throw resourceError;

    if (!resource) {
      return json({
        success: false,
        error: "Video not found.",
      }, 404);
    }

    let resourceCohort = resource.cohort_id
      ? String(resource.cohort_id)
      : null;

    if (!resourceCohort && resource.folder_id) {
      const { data: folders, error: folderError } = await db
        .from("learning_resource_folders")
        .select("id, parent_id, cohort_id");

      if (folderError) throw folderError;

      const folderMap = new Map(
        (folders || []).map((folder) => [
          String(folder.id),
          folder,
        ])
      );

      let currentId: string | null = String(resource.folder_id);
      const visited = new Set<string>();

      while (currentId && !visited.has(currentId)) {
        visited.add(currentId);

        const folder = folderMap.get(currentId);

        if (!folder) break;

        if (folder.cohort_id) {
          resourceCohort = String(folder.cohort_id);
          break;
        }

        currentId = folder.parent_id
          ? String(folder.parent_id)
          : null;
      }
    }

    if (
      resourceCohort &&
      !eligibleCohorts.has(resourceCohort)
    ) {
      return json({
        success: false,
        error: "You are not enrolled in this video's cohort.",
      }, 403);
    }

    if (
      normalize(resource.resource_provider) !== "r2" ||
      !resource.storage_path
    ) {
      return json({
        success: false,
        error: "Cloudflare R2 playback is not available for this video.",
      }, 409);
    }

    if (!resource.storage_path.startsWith("videos/")) {
      return json({
        success: false,
        error: "Invalid video storage location.",
      }, 400);
    }

const playbackUrl = await getR2ObjectUrl(
  resource.storage_path,
  900
);

    return json({
      success: true,
      provider: "r2",
      playbackUrl,
      expiresIn: 900,
    });

  } catch (error) {
    console.error("R2 PLAYBACK URL ERROR:", error);

    return json({
      success: false,
      error: "Unable to prepare video playback.",
    }, 500);
  }
}
