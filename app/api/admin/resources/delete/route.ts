
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { deleteR2Object } from "@/lib/cloudflare/r2";

// =====================================================
// MEDCRAFT ADMIN RESOURCE DELETION
// Only the three explicitly approved videos can be deleted.
// Deletes R2 objects and Supabase Storage objects where applicable.
// =====================================================

const APPROVED_VIDEOS = [
  "onboarding session - nov'26 cohort",
  "bmc",
  "recording",
];

function normalizeName(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\.[^/.]+$/, "")
    .replace(/\s+/g, " ");
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function DELETE(request: Request) {
  try {
    // 1. Verify administrator session.

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Administrator login required." },
        { status: 401 }
      );
    }

    // 2. Verify administrator role.

    const admin = getAdminClient();

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, error: "Administrator profile not found." },
        { status: 403 }
      );
    }

    const role = String(profile.role || "").toLowerCase().trim();

    if (!["admin", "super_admin"].includes(role)) {
      return NextResponse.json(
        { success: false, error: "Administrator permissions required." },
        { status: 403 }
      );
    }

    // 3. Read resource ID.

    const body = await request.json();
    const resourceId = String(body.id || "").trim();

    if (!resourceId) {
      return NextResponse.json(
        { success: false, error: "Resource ID is required." },
        { status: 400 }
      );
    }

    // 4. Find resource.

    const { data: resource, error: resourceError } = await admin
      .from("learning_resource_files")
      .select("*")
      .eq("id", resourceId)
      .maybeSingle();

    if (resourceError) {
      throw new Error(resourceError.message);
    }

    if (!resource) {
      return NextResponse.json(
        { success: false, error: "Resource not found." },
        { status: 404 }
      );
    }

    // 5. Protect every other resource.

    const normalizedName = normalizeName(resource.name);

    if (!APPROVED_VIDEOS.includes(normalizedName)) {
      return NextResponse.json(
        {
          success: false,
          error: "This resource is not on the approved deletion list.",
        },
        { status: 403 }
      );
    }

    const storagePath = String(resource.storage_path || "").trim();
    const provider = String(
      resource.resource_provider || "supabase"
    ).toLowerCase().trim();

    // 6. Delete the actual stored object.

    if (provider === "r2") {
      if (!storagePath) {
        throw new Error("The Cloudflare R2 storage path is missing.");
      }

      await deleteR2Object(storagePath);

    } else if (
      provider === "supabase" ||
      provider === "supabase_storage"
    ) {
      if (storagePath) {
        const { error: storageError } = await admin.storage
          .from("class-resources")
          .remove([storagePath]);

        if (storageError) {
          throw new Error(
            `Supabase Storage deletion failed: ${storageError.message}`
          );
        }
      }

    } else if (provider === "mux") {
      // Remove the legacy Mux database reference.
      // No Mux API or Mux dependency is used.
      // This does not delete the remote Mux asset itself.

    } else {
      throw new Error(
        `Unsupported resource provider: ${provider}`
      );
    }

    // 7. Remove the database record.

    const { error: deleteError } = await admin
      .from("learning_resource_files")
      .delete()
      .eq("id", resourceId);

    if (deleteError) {
      throw new Error(
        `Storage was processed, but database deletion failed: ${deleteError.message}`
      );
    }

    return NextResponse.json({
      success: true,
      message: `${resource.name} was removed successfully.`,
      deletedId: resourceId,
      deletedName: resource.name,
    });

  } catch (error) {
    console.error("MedCraft resource deletion error:", error);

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
