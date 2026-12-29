import { NextResponse, connection } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";
const MAX_TITLE_LENGTH = 180;
type ResourceType = "recording" | "pdf";

type AdminAuth =
  | { admin: SupabaseClient; adminId: string; response: null }
  | { admin?: undefined; adminId?: undefined; response: NextResponse };

function getAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Server Supabase configuration is missing. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function getBearerToken(request: Request): string | null {
  return request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] || null;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function cleanFileName(value: unknown): string {
  return String(value || "file").split(/[\\/]/).pop()!.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 180);
}

async function authenticateAdmin(request: Request): Promise<AdminAuth> {
  const token = getBearerToken(request);
  if (!token) {
    return { response: NextResponse.json({ success: false, error: "Administrator login is required." }, { status: 401 }) };
  }

  const admin = getAdminClient();
  const { data: userData, error: authError } = await admin.auth.getUser(token);
  if (authError || !userData.user) {
    return { response: NextResponse.json({ success: false, error: "Your session has expired. Please sign in again." }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileError) throw new Error(`Unable to verify administrator role: ${profileError.message}`);
  if (!profile || !["admin", "super_admin"].includes(String(profile.role).trim().toLowerCase())) {
    return { response: NextResponse.json({ success: false, error: "Administrator access is required." }, { status: 403 }) };
  }

  return { admin, adminId: userData.user.id, response: null };
}

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

/**
 * Notify eligible students using BOTH the profile-level cohort eligibility
 * fields and active/paid course_enrollments rows. A notification failure
 * never undoes a successful resource publication.
 */
async function notifyCohortStudents(
  admin: SupabaseClient,
  input: {
    classId: string;
    classTitle: string;
    cohortId: string;
    resourceId: string;
    resourceTitle: string;
    resourceType: ResourceType;
  }
): Promise<{ notificationCount: number; notificationWarning: string | null }> {
  try {
    const studentIds = new Set<string>();

    const { data: profileStudents, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .eq("cohort_id", input.cohortId)
      .ilike("role", "student")
      .ilike("payment_status", "paid")
      .ilike("enrollment_status", "active")
      .range(0, 4999);

    if (profileError) throw new Error(`Could not check cohort student profiles: ${profileError.message}`);
    for (const student of profileStudents || []) {
      if (student.id) studentIds.add(String(student.id));
    }

    // Include students whose paid/active status is stored on course_enrollments.
    // If that table has no rows, the profile-level students above still receive
    // access and notifications.
    const { data: enrolments, error: enrolmentError } = await admin
      .from("course_enrollments")
      .select("student_id")
      .eq("cohort_id", input.cohortId)
      .ilike("payment_status", "paid")
      .ilike("enrollment_status", "active")
      .range(0, 4999);

    if (enrolmentError) {
      console.warn("MedCraft course_enrollments notification lookup warning:", enrolmentError.message);
    } else {
      const enrolledIds = [...new Set((enrolments || []).map((row: any) => String(row.student_id || "")).filter(Boolean))];
      if (enrolledIds.length > 0) {
        const { data: enrolledStudents, error: enrolledProfilesError } = await admin
          .from("profiles")
          .select("id")
          .in("id", enrolledIds)
          .ilike("role", "student")
          .range(0, 4999);
        if (enrolledProfilesError) throw new Error(`Could not verify enrolled student profiles: ${enrolledProfilesError.message}`);
        for (const student of enrolledStudents || []) {
          if (student.id) studentIds.add(String(student.id));
        }
      }
    }

    if (studentIds.size === 0) {
      return {
        notificationCount: 0,
        notificationWarning: "The file is published, but no paid/active student profiles were found for this class cohort. Verify that students' profiles.cohort_id, payment_status and enrollment_status are correct.",
      };
    }

    const resourceLabel = input.resourceType === "recording" ? "class recording" : "PDF class material";
    const notifications = Array.from(studentIds).map((studentId) => ({
      student_id: studentId,
      live_class_id: input.classId,
      title: input.resourceType === "recording" ? "New class recording available" : "New class PDF material available",
      message: `"${input.resourceTitle}" for ${input.classTitle} is now available in your Class Recordings & Materials section.`,
      notification_type: `class_resource_${input.resourceId}`,
      link: "/student/live-classes#class-resources",
      is_read: false,
    }));

    const { error: notificationError } = await admin
      .from("student_notifications")
      .upsert(notifications, {
        onConflict: "student_id,live_class_id,notification_type",
        ignoreDuplicates: true,
      });

    if (notificationError) {
      return {
        notificationCount: studentIds.size,
        notificationWarning: `The resource is published and available in the student portal, but notifications could not be saved: ${notificationError.message}`,
      };
    }

    return { notificationCount: studentIds.size, notificationWarning: null };
  } catch (error) {
    const warning = error instanceof Error ? error.message : "Notification delivery failed.";
    console.error("MedCraft cohort notification error:", warning);
    return { notificationCount: 0, notificationWarning: warning };
  }
}

export async function GET(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const classId = new URL(request.url).searchParams.get("classId") || "";
    if (!isUuid(classId)) return jsonError("A valid class ID is required.");

    const { data: liveClass, error: classError } = await auth.admin
      .from("live_classes")
      .select("id, title, description, cohort_id, status, start_time, scheduled_at, duration_minutes")
      .eq("id", classId)
      .maybeSingle();
    if (classError) throw new Error(`Unable to load the live class: ${classError.message}`);
    if (!liveClass) return jsonError("Live class not found.", 404);

    const { data: resources, error } = await auth.admin
      .from("live_class_resources")
      .select("id, live_class_id, title, description, resource_type, original_file_name, mime_type, file_size_bytes, storage_path, is_published, created_at, updated_at")
      .eq("live_class_id", classId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Unable to load class resources: ${error.message}`);

    return NextResponse.json(
      { success: true, liveClass, resources: resources || [] },
      { headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" } }
    );
  } catch (error) {
    console.error("Admin live-class resources GET error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to load class resources." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => ({}));
    const classId = String(body.classId || "");
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const resourceType = String(body.resourceType || "") as ResourceType;
    const storagePath = String(body.storagePath || "");
    const originalFileName = cleanFileName(body.originalFileName);
    const mimeType = String(body.mimeType || "").toLowerCase();
    const fileSizeBytes = Number(body.fileSizeBytes || 0);

    if (!isUuid(classId) || !title || title.length > MAX_TITLE_LENGTH) {
      return jsonError("A valid class and resource title (up to 180 characters) are required.");
    }
    if (resourceType !== "recording" && resourceType !== "pdf") {
      return jsonError("Choose a recording or PDF resource.");
    }

    const acceptedMimeTypes = resourceType === "recording"
      ? ["video/mp4", "video/webm", "video/quicktime"]
      : ["application/pdf"];
    if (!acceptedMimeTypes.includes(mimeType)) {
      return jsonError(resourceType === "recording" ? "Recording must be MP4, WebM or MOV." : "Material must be a PDF.");
    }

    const expectedFolder = resourceType === "recording" ? "recordings" : "pdfs";
    if (
      !storagePath.startsWith(`${classId}/${expectedFolder}/`) ||
      storagePath.includes("..") ||
      storagePath.length > 700 ||
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes < 1
    ) {
      return jsonError("The uploaded file path or file details are invalid. Upload the file again.");
    }

    const { data: liveClass, error: classError } = await auth.admin
      .from("live_classes")
      .select("id, title, cohort_id")
      .eq("id", classId)
      .maybeSingle();
    if (classError) throw new Error(classError.message);
    if (!liveClass) return jsonError("Live class not found.", 404);
    if (!liveClass.cohort_id) return jsonError("This live class has no cohort assigned. Edit the class cohort before uploading resources.", 409);

    // Verify the TUS object exists before saving a published resource record.
    const { data: fileCheck, error: fileCheckError } = await auth.admin.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 60);
    if (fileCheckError || !fileCheck?.signedUrl) {
      throw new Error(`The upload finished but the file cannot be found in the private class-resources bucket at ${storagePath}. ${fileCheckError?.message || "Check the TUS upload path and Storage RLS policy."}`);
    }

    // IMPORTANT: upload now publishes immediately. Students in the matching
    // active/paid cohort do not need a second manual Publish action.
    const { data: resource, error: insertError } = await auth.admin
      .from("live_class_resources")
      .insert({
        live_class_id: classId,
        title,
        description: description || null,
        resource_type: resourceType,
        original_file_name: originalFileName,
        mime_type: mimeType,
        file_size_bytes: fileSizeBytes,
        storage_bucket: BUCKET,
        storage_path: storagePath,
        is_published: true,
        created_by: auth.adminId,
      })
      .select("id, live_class_id, title, description, resource_type, original_file_name, mime_type, file_size_bytes, storage_path, is_published, created_at")
      .single();

    if (insertError) throw new Error(`The file is in Storage, but its resource record could not be saved: ${insertError.message}`);

    const notification = await notifyCohortStudents(auth.admin, {
      classId,
      classTitle: String(liveClass.title || "your class"),
      cohortId: String(liveClass.cohort_id),
      resourceId: String(resource.id),
      resourceTitle: title,
      resourceType,
    });

    return NextResponse.json({
      success: true,
      resource,
      isPublished: true,
      notificationCount: notification.notificationCount,
      notificationWarning: notification.notificationWarning,
      message: "Upload complete. The resource has been published automatically to eligible students in this class cohort.",
    }, { status: 201 });
  } catch (error) {
    console.error("Admin live-class resources POST error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to save the uploaded resource." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => ({}));
    const resourceId = String(body.resourceId || "");
    const classId = String(body.classId || "");
    if (!isUuid(resourceId) || !isUuid(classId) || typeof body.isPublished !== "boolean") {
      return jsonError("A resource, class and publication status are required.");
    }

    const { data: previous, error: previousError } = await auth.admin
      .from("live_class_resources")
      .select("id, title, resource_type, storage_path, storage_bucket, is_published")
      .eq("id", resourceId)
      .eq("live_class_id", classId)
      .maybeSingle();
    if (previousError) throw new Error(previousError.message);
    if (!previous) return jsonError("Resource not found.", 404);

    const { data: liveClass, error: classError } = await auth.admin
      .from("live_classes")
      .select("id, title, cohort_id")
      .eq("id", classId)
      .maybeSingle();
    if (classError) throw new Error(classError.message);
    if (!liveClass) return jsonError("Live class not found.", 404);

    if (body.isPublished) {
      const { data: fileCheck, error: fileError } = await auth.admin.storage
        .from(previous.storage_bucket || BUCKET)
        .createSignedUrl(previous.storage_path, 60);
      if (fileError || !fileCheck?.signedUrl) {
        throw new Error(`This resource cannot be published because its file is missing from Storage: ${fileError?.message || previous.storage_path}`);
      }
    }

    const { data, error } = await auth.admin
      .from("live_class_resources")
      .update({ is_published: body.isPublished, updated_at: new Date().toISOString() })
      .eq("id", resourceId)
      .eq("live_class_id", classId)
      .select("id, title, resource_type, is_published, updated_at")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return jsonError("Resource not found.", 404);

    let notificationCount = 0;
    let notificationWarning: string | null = null;
    if (body.isPublished && !previous.is_published && liveClass.cohort_id) {
      const notification = await notifyCohortStudents(auth.admin, {
        classId,
        classTitle: String(liveClass.title || "your class"),
        cohortId: String(liveClass.cohort_id),
        resourceId,
        resourceTitle: String(previous.title),
        resourceType: previous.resource_type as ResourceType,
      });
      notificationCount = notification.notificationCount;
      notificationWarning = notification.notificationWarning;
    }

    return NextResponse.json({
      success: true,
      resource: data,
      notificationCount,
      notificationWarning,
      message: body.isPublished
        ? "Resource published to students in the assigned cohort."
        : "Resource unpublished; students will no longer receive new access links.",
    });
  } catch (error) {
    console.error("Admin live-class resources PATCH error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to update resource." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  await connection();

  try {
    // 1. Authenticate administrator
    const auth = await authenticateAdmin(request);

    if (auth.response) {
      return auth.response;
    }

    // 2. Read request
    const body = await request.json().catch(() => ({}));

    const resourceId = String(body.resourceId || "").trim();
    const classId = String(body.classId || "").trim();

    if (!isUuid(resourceId) || !isUuid(classId)) {
      return jsonError("A valid class ID and resource ID are required.");
    }

    // 3. Retrieve resource
    const { data: resource, error: readError } =
      await auth.admin
        .from("live_class_resources")
        .select("id, storage_bucket, storage_path")
        .eq("id", resourceId)
        .eq("live_class_id", classId)
        .maybeSingle();

    if (readError) {
      throw new Error(
        `Unable to find resource: ${readError.message}`
      );
    }

    if (!resource) {
      return jsonError("Resource not found.", 404);
    }

    // 4. Delete database record first
    const { data: deletedResource, error: deleteError } =
      await auth.admin
        .from("live_class_resources")
        .delete()
        .eq("id", resourceId)
        .eq("live_class_id", classId)
        .select("id")
        .maybeSingle();

    if (deleteError) {
      throw new Error(
        `Database deletion failed: ${deleteError.message}`
      );
    }

    if (!deletedResource) {
      return jsonError(
        "Resource could not be deleted from the database.",
        404
      );
    }

    // 5. Remove physical file from Supabase Storage
    let storageWarning: string | null = null;

    if (resource.storage_path) {
      const bucketName = resource.storage_bucket || BUCKET;

      const { error: storageError } =
        await auth.admin.storage
          .from(bucketName)
          .remove([resource.storage_path]);

      if (storageError) {
        storageWarning =
          `Database record deleted, but Storage cleanup failed: ${storageError.message}`;

        console.error(
          "Live class resource Storage cleanup error:",
          storageError
        );
      }
    }

    // 6. Return success
    return NextResponse.json({
      success: true,
      message: storageWarning
        ? "Resource deleted from the database. Storage cleanup requires attention."
        : "Class resource and its stored file were successfully deleted.",
      storageWarning,
    });

  } catch (error) {
    console.error(
      "Admin live-class resources DELETE error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to delete resource.",
      },
      { status: 500 }
    );
  }
}
