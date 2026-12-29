
<<<<<<< HEAD
import { NextResponse, connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";
const SIGNED_URL_SECONDS = 60 * 60 * 4;

function response(payload: Record<string, unknown>, status = 200) {
  return NextResponse.json(payload, {
=======
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import {
  getR2ObjectUrl,
  getR2DownloadUrl,
} from "@/lib/cloudflare/r2";

const BUCKET = "class-resources";
const SIGNED_URL_EXPIRY = 3600;

type Resource = Record<string, any>;

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function json(data: object, status = 200) {
  return NextResponse.json(data, {
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
<<<<<<< HEAD
=======
      Expires: "0",
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
    },
  });
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

<<<<<<< HEAD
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
=======
async function authenticate(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Supabase authentication configuration is missing.");
  }

  const authorization = request.headers.get("authorization");

  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice(7).trim();

    if (!token) return null;

    const admin = getAdminClient();
    const { data, error } = await admin.auth.getUser(token);

    return !error ? data.user : null;
  }

  const cookieStore = await cookies();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Cookie writes may not be available in this route.
        }
      },
    },
  });

  const { data, error } = await supabase.auth.getUser();

  return !error ? data.user : null;
}

function eligible(payment: unknown, enrollment: unknown) {
  return (
    normalize(payment) === "paid" &&
    normalize(enrollment) === "active"
  );
}

function isVideo(
  type: unknown,
  name: unknown,
  resourceType?: unknown
): boolean {
  const mime = normalize(type);
  const filename = normalize(name);
  const kind = normalize(resourceType);

  return (
    mime.startsWith("video/") ||
    [
      "video",
      "recording",
      "class_recording",
      "class recording",
      "lecture_recording",
    ].includes(kind) ||
    [
      ".mp4",
      ".mov",
      ".m4v",
      ".webm",
      ".mkv",
      ".avi",
      ".ogv",
    ].some((extension) => filename.endsWith(extension))
  );
}

function isR2(provider: unknown): boolean {
  const value = normalize(provider);

  return (
    !value ||
    [
      "r2",
      "cloudflare",
      "cloudflare_r2",
      "cloudflare-r2",
      "cloudflare r2",
    ].includes(value)
  );
}

async function signedSupabaseUrls(
  admin: ReturnType<typeof getAdminClient>,
  path: string,
  filename: string
) {
  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRY);

  if (error || !data?.signedUrl) {
    return { playback: null, download: null };
  }

  const { data: download } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRY, {
      download: filename,
    });

  return {
    playback: data.signedUrl,
    download: download?.signedUrl || null,
  };
}

async function getResourceUrls(
  admin: ReturnType<typeof getAdminClient>,
  storagePath: string,
  filename: string,
  provider: unknown
) {
  if (isR2(provider)) {
    // IMPORTANT: A signed URL can be generated for an object
    // that no longer exists. Check the actual R2 object first.
    const exists = await checkR2Object(storagePath);

    if (!exists) {
      return null;
    }

    const [playback, download] = await Promise.all([
      getR2ObjectUrl(storagePath, SIGNED_URL_EXPIRY),
      getR2DownloadUrl(storagePath, filename, SIGNED_URL_EXPIRY),
    ]);

    return {
      playback,
      download,
      provider: "r2",
    };
  }

  const urls = await signedSupabaseUrls(
    admin,
    storagePath,
    filename
  );

  if (!urls.playback) return null;

  return {
    playback: urls.playback,
    download: urls.download,
    provider: "supabase",
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await authenticate(request);

    if (!user) {
      return json({
        success: false,
        error: "Authentication required. Please sign in again.",
      }, 401);
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
    }

    const admin = getAdminClient();

<<<<<<< HEAD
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
=======
    // Verify student profile.
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select(
        "id, role, cohort_id, payment_status, enrollment_status, full_name"
      )
      .eq("id", user.id)
      .maybeSingle();
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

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

<<<<<<< HEAD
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
=======
    // Retrieve paid, active course enrolments.
    const { data: enrollments, error: enrollmentError } = await admin
      .from("course_enrollments")
      .select("cohort_id, payment_status, enrollment_status")
      .eq("student_id", user.id);

    if (enrollmentError) throw enrollmentError;

    const cohortIds = new Set<string>();

    if (
      profile.cohort_id &&
      eligible(profile.payment_status, profile.enrollment_status)
    ) {
      cohortIds.add(String(profile.cohort_id));
    }

    for (const enrollment of enrollments || []) {
      if (
        enrollment.cohort_id &&
        eligible(
          enrollment.payment_status,
          enrollment.enrollment_status
        )
      ) {
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
        cohortIds.add(String(enrollment.cohort_id));
      }
    }

<<<<<<< HEAD
    if (cohortIds.size === 0) {
      return response({
=======
    const eligibleCohorts = [...cohortIds];

    if (!eligibleCohorts.length) {
      return json({
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
        success: true,
        student: {
          id: user.id,
          name: profile.full_name || "Student",
        },
        cohort_ids: [],
        folders: [],
        resources: [],
<<<<<<< HEAD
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
=======
        message: "No active paid cohort assignment found.",
      });
    }

    // Retrieve folders.
    const { data: folders, error: folderError } = await admin
      .from("learning_resource_folders")
      .select("id, name, parent_id, cohort_id, created_at");

    if (folderError) throw folderError;

    const allFolders = folders || [];

    const folderMap = new Map(
      allFolders.map((folder) => [String(folder.id), folder])
    );

    function folderCohort(
      id: string,
      visited = new Set<string>()
    ): string | null {
      if (visited.has(id)) return null;

      visited.add(id);

      const folder = folderMap.get(id);
      if (!folder) return null;

      if (folder.cohort_id) {
        return String(folder.cohort_id);
      }

      return folder.parent_id
        ? folderCohort(String(folder.parent_id), visited)
        : null;
    }

    const accessibleFolders = allFolders.filter((folder) => {
      const assignedCohort = folderCohort(String(folder.id));

      return (
        !assignedCohort ||
        cohortIds.has(assignedCohort)
      );
    });

    const folderIds = new Set(
      accessibleFolders.map((folder) => String(folder.id))
    );

    const resources: Resource[] = [];

    // =================================================
    // 1. GENERAL MEDIA LIBRARY
    // =================================================

    const { data: libraryFiles, error: libraryError } = await admin
      .from("learning_resource_files")
      .select(`
        id,
        name,
        description,
        folder_id,
        cohort_id,
        storage_path,
        file_type,
        file_size,
        created_at,
        resource_provider
      `)
      .order("created_at", { ascending: false });

    if (libraryError) throw libraryError;

    for (const file of libraryFiles || []) {
      if (
        file.cohort_id &&
        !cohortIds.has(String(file.cohort_id))
      ) {
        continue;
      }

      if (
        file.folder_id &&
        !folderIds.has(String(file.folder_id))
      ) {
        continue;
      }

      if (!file.storage_path) continue;

      const filename = file.name || "Resource";

      try {
        const urls = await getResourceUrls(
          admin,
          file.storage_path,
          filename,
          file.resource_provider
        );

        // Do not show missing or inaccessible resources.
        if (!urls) continue;

        const video = isVideo(file.file_type, filename);

        resources.push({
          id: file.id,
          title: filename,
          name: filename,
          description: file.description,
          folder_id: file.folder_id,
          cohort_id: file.cohort_id,
          storage_path: file.storage_path,
          file_type: file.file_type,
          mime_type: file.file_type,
          file_size: file.file_size || 0,
          file_size_bytes: file.file_size || 0,
          created_at: file.created_at,
          resource_provider: urls.provider,
          signed_url: urls.playback,
          playback_url: urls.playback,
          download_url: urls.download,
          hls_url: null,
          video_status: "ready",
          resource_type: video ? "recording" : "document",
          is_video: video,
        });
      } catch (error) {
        console.error(
          `Skipping unavailable library resource ${filename}:`,
          error
        );
      }
    }

    // =================================================
    // 2. LIVE CLASS RECORDINGS AND RESOURCES
    // =================================================

    const { data: classes, error: classesError } = await admin
      .from("live_classes")
      .select("id, title")
      .in("cohort_id", eligibleCohorts);
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

    if (classError) throw classError;

    const classIds = (classes || []).map((item) => item.id);

<<<<<<< HEAD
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
=======
    const classTitles = new Map(
      (classes || []).map((item) => [item.id, item.title])
    );

    if (classIds.length > 0) {
      const { data: classFiles, error: classFilesError } = await admin
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
        .from("live_class_resources")
        .select(
          "id, live_class_id, title, description, resource_type, original_file_name, mime_type, file_size_bytes, storage_bucket, storage_path, created_at"
        )
        .in("live_class_id", classIds)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

<<<<<<< HEAD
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
=======
      if (classFilesError) throw classFilesError;

      for (const file of classFiles || []) {
        if (!file.storage_path) continue;

        const filename =
          file.original_file_name ||
          file.title ||
          "Live class resource";

        try {
          // Live class resources are stored in R2.
          const exists = await checkR2Object(file.storage_path);

          if (!exists) continue;

          const [playbackUrl, downloadUrl] = await Promise.all([
            getR2ObjectUrl(
              file.storage_path,
              SIGNED_URL_EXPIRY
            ),
            getR2DownloadUrl(
              file.storage_path,
              filename,
              SIGNED_URL_EXPIRY
            ),
          ]);

          const video =
            isVideo(file.mime_type, filename, file.resource_type);

          const classTitle =
            classTitles.get(file.live_class_id) || "Live Class";

          resources.push({
            id: `live-${file.id}`,
            live_class_id: file.live_class_id,
            live_class_title: classTitle,
            class_title: classTitle,
            title: file.title || filename,
            name: file.title || filename,
            description: file.description,
            original_file_name: file.original_file_name,
            file_type: file.mime_type,
            mime_type: file.mime_type,
            file_size: file.file_size_bytes || 0,
            file_size_bytes: file.file_size_bytes || 0,
            storage_path: file.storage_path,
            created_at: file.created_at,
            resource_type: video
              ? "recording"
              : file.resource_type,
            resource_provider: "r2",
            signed_url: playbackUrl,
            playback_url: playbackUrl,
            download_url: downloadUrl,
            hls_url: null,
            video_status: "ready",
            is_video: video,
          });
        } catch (error) {
          console.error(
            `Skipping unavailable live class resource ${filename}:`,
            error
          );
        }
      }
    }

    // Newest resources first.
    resources.sort((a, b) => {
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();

      return dateB - dateA;
    });
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)

    return response({
      success: true,
<<<<<<< HEAD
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
=======
      student: {
        id: user.id,
        name: profile.full_name || "Student",
      },
      cohort_ids: eligibleCohorts,
      folders: accessibleFolders,
      resources,
      message: resources.length
        ? "Your learning materials are available."
        : "No learning materials have been shared yet.",
    });
  } catch (error) {
    console.error("MEDCRAFT STUDENT RESOURCES API ERROR:", error);

    return json({
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to load learning resources.",
    }, 500);
>>>>>>> c92400d (Update MedCraft homepage and Explore Topics navigation)
  }
}
