
import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { deleteR2Object } from "@/lib/cloudflare/r2";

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

async function authorizeAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, error: "Administrator login required." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !["admin", "super_admin"].includes(
      String(profile.role || "").toLowerCase().trim()
    )
  ) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, error: "Administrator permissions required." },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true as const,
    admin: getAdminClient(),
  };
}

export async function DELETE(request: Request) {
  await connection();

  try {
    const authorization = await authorizeAdmin();

    if (!authorization.authorized) {
      return authorization.response;
    }

    const { admin } = authorization;

    const body = await request.json();
    const id = String(body.id || "").trim();

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      return NextResponse.json(
        { success: false, error: "A valid resource ID is required." },
        { status: 400 }
      );
    }

    // Retrieve the exact resource.
    const { data: resource, error: lookupError } = await admin
      .from("learning_resource_files")
      .select("id, name, resource_provider, storage_path")
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      throw new Error(lookupError.message);
    }

    if (!resource) {
      return NextResponse.json(
        { success: false, error: "Resource not found." },
        { status: 404 }
      );
    }

    // Only delete R2 resources through this endpoint.
    if (
      String(resource.resource_provider).toLowerCase() !== "r2" ||
      !resource.storage_path
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "This resource is not an R2 resource or has no storage path.",
        },
        { status: 400 }
      );
    }

    // Delete the actual video from Cloudflare R2 first.
    await deleteR2Object(resource.storage_path);

    // Then remove the corresponding database record.
    const { data: deletedRows, error: deleteError } = await admin
      .from("learning_resource_files")
      .delete()
      .eq("id", id)
      .select("id");

    if (deleteError) {
      throw new Error(
        `R2 object was deleted, but database cleanup failed: ${deleteError.message}`
      );
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error(
        "R2 object was deleted, but the database record was not removed."
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `${resource.name} was permanently deleted from R2 and the database.`,
        deletedId: id,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Permanent resource deletion error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Permanent resource deletion failed.",
      },
      { status: 500 }
    );
  }
}
