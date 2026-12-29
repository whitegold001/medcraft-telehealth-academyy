
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  createMultipart,
  signUploadPart,
  completeMultipart,
  abortMultipart,
} from "@/lib/cloudflare/r2";

export const maxDuration = 60;

// --------------------------------------------------
// JSON RESPONSE
// --------------------------------------------------

function json(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// --------------------------------------------------
// TIMEOUT HANDLER
// --------------------------------------------------


async function withTimeout<T>(
  operation: PromiseLike<T>,
  label: string,
  timeoutMs = 25000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `${label} timed out after ${timeoutMs / 1000} seconds.`
            )
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

// --------------------------------------------------
// VERIFY RESOURCE OWNERSHIP
// --------------------------------------------------

async function getAdmin() {
  console.log("[R2] Checking administrator authentication");

  const supabase = await createClient();

  const { data: { user }, error } = await withTimeout(
    supabase.auth.getUser(),
    "Supabase authentication",
    15000
  );

  if (error || !user) {
    throw new Error("AUTH_REQUIRED");
  }

  const { data: profile, error: profileError } = await withTimeout(
    supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
    "Administrator profile lookup",
    15000
  );

  if (profileError) {
    console.error("[R2] Profile lookup failed:", profileError);
    throw new Error("Unable to verify administrator access.");
  }

  const role = String(profile?.role || "").trim().toLowerCase();

  if (!["admin", "super_admin"].includes(role)) {
    throw new Error("ADMIN_REQUIRED");
  }

  return user;
}

async function verifyResource(
  key: string,
  userId: string
) {
  const { data, error } = await withTimeout(
    supabaseAdmin
      .from("learning_resource_files")
      .select("id, storage_path, resource_provider, uploaded_by")
      .eq("storage_path", key)
      .eq("resource_provider", "r2")
      .eq("uploaded_by", userId)
      .maybeSingle(),
    "Resource verification",
    15000
  );

  if (error || !data) {
    throw new Error("RESOURCE_NOT_FOUND");
  }

  return data;
}

// --------------------------------------------------
// MAIN MULTIPART API
// --------------------------------------------------

export async function POST(request: Request) {
  console.log("[R2] Request received");

  try {
    // AUTHENTICATION

    const user = await getAdmin();

    console.log("[R2] Admin authenticated:", user.id);

    // READ REQUEST

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return json({
        success: false,
        error: "Invalid JSON request.",
      }, 400);
    }

    const action = String(body.action || "").trim();

    console.log("[R2] Action:", action);

    // ==============================================
    // CREATE MULTIPART UPLOAD
    // ==============================================

      
if (action === "create") {
  const fileName = String(body.fileName || "").trim();
  const fileType = String(body.fileType || "video/mp4").toLowerCase();
  const fileSize = Number(body.fileSize);
  const folderId = String(body.folderId || "").trim();

  if (
    !fileName ||
    !folderId ||
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0 ||
    fileSize > 80 * 1024 * 1024 * 1024 ||
    !fileType.startsWith("video/")
  ) {
    return json({
      success: false,
      error: "Invalid video information or unsupported file size.",
    }, 400);
  }

  const { data: folder, error: folderError } = await withTimeout(
    supabaseAdmin
      .from("learning_resource_folders")
      .select("id, cohort_id")
      .eq("id", folderId)
      .maybeSingle(),
    "Folder lookup",
    15000
  );

  if (folderError || !folder) {
    console.error("[R2] Folder lookup failed:", folderError);
    return json({ success: false, error: "Folder not found." }, 404);
  }

  const resourceId = crypto.randomUUID();

  const safeName = fileName.replace(/[^\w.-]/g, "_").slice(0, 150);
  const key = `videos/${resourceId}/${safeName}`;

  const { error: insertError } = await withTimeout(
    supabaseAdmin.from("learning_resource_files").insert({
      id: resourceId,
      name: fileName,
      folder_id: folder.id,
      cohort_id: folder.cohort_id,
      storage_path: key,
      file_type: fileType,
      file_size: fileSize,
      uploaded_by: user.id,
      resource_provider: "r2",
    }),
    "Resource database insert",
    15000
  );

  if (insertError) {
    console.error("[R2] Resource insert failed:", insertError);
    return json({ success: false, error: insertError.message }, 500);
  }

  try {
    console.log("[R2] Initializing multipart upload:", key);

    const uploadId = await withTimeout(
      createMultipart(key, fileType),
      "Cloudflare R2 multipart initialization",
      25000
    );

    console.log("[R2] Multipart upload initialized:", uploadId);

    return json({
      success: true,
      resourceId,
      key,
      uploadId,
    });
  } catch (error) {
    console.error("[R2] Multipart initialization failed:", error);

    await supabaseAdmin
      .from("learning_resource_files")
      .delete()
      .eq("id", resourceId)
      .eq("uploaded_by", user.id);

    throw error;
  }
}


    const key = String(body.key || "").trim();

    const uploadId = String(
      body.uploadId || ""
    ).trim();

    if (
      !key.startsWith("videos/") ||
      key.includes("..") ||
      key.startsWith("/") ||
      key.includes("\0") ||
      !uploadId
    ) {
      return json({
        success: false,
        error: "Invalid upload reference.",
      }, 400);
    }

    await verifyResource(key, user.id);

    // ==============================================
    // SIGN UPLOAD PART
    // ==============================================

    if (action === "sign") {
      const partNumber = Number(body.partNumber);

      if (
        !Number.isInteger(partNumber) ||
        partNumber < 1 ||
        partNumber > 10000
      ) {
        return json({
          success: false,
          error: "Invalid multipart upload part number.",
        }, 400);
      }

      console.log("[R2] Signing part:", partNumber);

      const url = await withTimeout(
        signUploadPart(key, uploadId, partNumber),
        "R2 part signing",
        20000
      );

      return json({
        success: true,
        url,
      });
    }

    // ==============================================
    // COMPLETE MULTIPART UPLOAD
    // ==============================================

    if (action === "complete") {
      const parts = body.parts;

      if (
        !Array.isArray(parts) ||
        parts.length === 0 ||
        parts.length > 10000
      ) {
        return json({
          success: false,
          error: "Invalid or missing upload parts.",
        }, 400);
      }

      console.log(
        "[R2] Completing multipart upload:",
        parts.length,
        "parts"
      );

      await withTimeout(
        completeMultipart(
          key,
          uploadId,
          parts
        ),
        "R2 multipart completion",
        25000
      );

      console.log("[R2] Video uploaded successfully");

      return json({
        success: true,
        message: "Video uploaded successfully to Cloudflare R2.",
      });
    }

    // ==============================================
    // ABORT MULTIPART UPLOAD
    // ==============================================

    if (action === "abort") {
      console.log("[R2] Aborting multipart upload");

      await withTimeout(
        abortMultipart(key, uploadId),
        "R2 multipart abort",
        20000
      );

      const { error: deleteError } = await withTimeout(
        supabaseAdmin
          .from("learning_resource_files")
          .delete()
          .eq("storage_path", key)
          .eq("resource_provider", "r2")
          .eq("uploaded_by", user.id),
        "Resource cleanup",
        15000
      );

      if (deleteError) {
        console.error("[R2] Resource cleanup failed:", deleteError);

        return json({
          success: false,
          error: "Upload aborted, but resource cleanup failed.",
        }, 500);
      }

      return json({
        success: true,
        message: "Multipart upload aborted.",
      });
    }

    // UNKNOWN ACTION

    return json({
      success: false,
      error: "Unknown upload action.",
    }, 400);

  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "R2 upload operation failed.";

    console.error("[R2] API ERROR:", error);

    if (message === "AUTH_REQUIRED") {
      return json({
        success: false,
        error: "Please sign in again.",
      }, 401);
    }

    if (message === "ADMIN_REQUIRED") {
      return json({
        success: false,
        error: "Administrator access required.",
      }, 403);
    }

    if (message === "RESOURCE_NOT_FOUND") {
      return json({
        success: false,
        error: "Upload resource not found or access denied.",
      }, 404);
    }

    return json({
      success: false,
      error: message,
    }, 500);
  }
}