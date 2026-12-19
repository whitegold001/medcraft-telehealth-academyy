
import { NextResponse, connection } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";

function getAdminClient(): SupabaseClient {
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

function jsonError(error: string, status = 400) {
  return NextResponse.json(
    { success: false, error },
    { status }
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function authenticateAdmin(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return {
      admin: null,
      response: jsonError("Administrator login is required.", 401),
    };
  }

  const admin = getAdminClient();

  const { data, error } = await admin.auth.getUser(token);

  if (error || !data.user) {
    return {
      admin: null,
      response: jsonError("Your session has expired.", 401),
    };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !["admin", "super_admin"].includes(
      String(profile.role).toLowerCase()
    )
  ) {
    return {
      admin: null,
      response: jsonError("Administrator access is required.", 403),
    };
  }

  return { admin, response: null };
}

function validRoot(classId: string, path: string) {
  return (
    path === `${classId}/pdfs` ||
    path.startsWith(`${classId}/pdfs/`) ||
    path === `${classId}/recordings` ||
    path.startsWith(`${classId}/recordings/`)
  );
}

function validFolderName(name: string) {
  return (
    name.length > 0 &&
    name.length <= 80 &&
    /^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/.test(name) &&
    ![".", ".."].includes(name)
  );
}

async function listAllFiles(
  admin: SupabaseClient,
  folderPath: string
): Promise<string[]> {
  const files: string[] = [];

  let offset = 0;
  const limit = 1000;

  while (true) {
    const { data, error } = await admin.storage
      .from(BUCKET)
      .list(folderPath, {
        limit,
        offset,
        sortBy: { column: "name", order: "asc" },
      });

    if (error) {
      throw new Error(
        `Unable to inspect folder ${folderPath}: ${error.message}`
      );
    }

    if (!data || data.length === 0) break;

    for (const item of data) {
      const itemPath = `${folderPath}/${item.name}`;

      if (item.id === null) {
        const nestedFiles = await listAllFiles(
          admin,
          itemPath
        );

        files.push(...nestedFiles);
      } else {
        files.push(itemPath);
      }
    }

    if (data.length < limit) break;

    offset += limit;
  }

  return files;
}

// GET: LIST FOLDERS
export async function GET(request: Request) {
  await connection();

  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const params = new URL(request.url).searchParams;

    const classId = params.get("classId") || "";
    const parentPath = params.get("parentPath") || "";

    if (!isUuid(classId)) {
      return jsonError("A valid class ID is required.");
    }

    const allowed =
      parentPath === `${classId}/pdfs` ||
      parentPath === `${classId}/recordings` ||
      validRoot(classId, parentPath);

    if (!allowed) {
      return jsonError("Invalid folder location.");
    }

    const { data, error } = await auth.admin!
      .storage
      .from(BUCKET)
      .list(parentPath, {
        limit: 1000,
        sortBy: { column: "name", order: "asc" },
      });

    if (error) throw new Error(error.message);

    const folders = (data || [])
      .filter((item) => item.id === null)
      .filter((item) => item.name !== ".keep")
      .map((item) => ({
        name: item.name,
        path: `${parentPath}/${item.name}`,
      }));

    return NextResponse.json({
      success: true,
      folders,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Unable to list folders.",
      500
    );
  }
}

// POST: CREATE FOLDER
export async function POST(request: Request) {
  await connection();

  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => ({}));

    const classId = String(body.classId || "");
    const parentPath = String(body.parentPath || "");
    const folderName = String(body.folderName || "").trim();

    if (!isUuid(classId)) {
      return jsonError("A valid class ID is required.");
    }

    if (!validRoot(classId, parentPath)) {
      return jsonError("Invalid parent folder.");
    }

    if (!validFolderName(folderName)) {
      return jsonError(
        "Folder name must contain only letters, numbers, spaces, underscores or hyphens."
      );
    }

    const folderPath = `${parentPath}/${folderName}`;
    const placeholderPath = `${folderPath}/.keep`;

    // Check whether the folder already exists.
    const { data: existing, error: listError } =
      await auth.admin!.storage
        .from(BUCKET)
        .list(parentPath, { limit: 1000 });

    if (listError) throw new Error(listError.message);

    if (existing?.some((item) => item.name === folderName)) {
      return jsonError("A folder with this name already exists.", 409);
    }

    // Supabase Storage folders are virtual.
    // A placeholder object makes the empty folder persist.
    const { error: uploadError } = await auth.admin!.storage
      .from(BUCKET)
      .upload(
        placeholderPath,
        new Uint8Array([0]),
        {
          contentType: "application/octet-stream",
          upsert: false,
        }
      );

    if (uploadError) {
      throw new Error(
        `Unable to create folder: ${uploadError.message}`
      );
    }

    return NextResponse.json({
      success: true,
      folder: {
        name: folderName,
        path: folderPath,
      },
      message: "Folder created successfully.",
    }, { status: 201 });

  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Unable to create folder.",
      500
    );
  }
}

// DELETE: DELETE FOLDER AND ALL ITS CONTENTS
export async function DELETE(request: Request) {
  await connection();

  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => ({}));

    const classId = String(body.classId || "");
    const folderPath = String(body.folderPath || "");

    if (!isUuid(classId)) {
      return jsonError("A valid class ID is required.");
    }

    if (!validRoot(classId, folderPath)) {
      return jsonError("Invalid folder path.");
    }

    // Protect the main PDFs and recordings directories.
    if (
      folderPath === `${classId}/pdfs` ||
      folderPath === `${classId}/recordings`
    ) {
      return jsonError(
        "The main resource directories cannot be deleted. Delete their contents or individual subfolders instead.",
        403
      );
    }

    // Confirm folder existence.
    const { data: folderItems, error: folderError } =
      await auth.admin!.storage
        .from(BUCKET)
        .list(folderPath, { limit: 1 });

    if (folderError) throw new Error(folderError.message);

    // Recursively collect every file.
    const files = await listAllFiles(
      auth.admin!,
      folderPath
    );

    if (files.length === 0 && !folderItems?.length) {
      return jsonError("Folder not found.", 404);
    }

    // Supabase remove supports batches of up to 1000 files.
    for (let i = 0; i < files.length; i += 1000) {
      const batch = files.slice(i, i + 1000);

      const { error: removeError } = await auth.admin!.storage
        .from(BUCKET)
        .remove(batch);

      if (removeError) {
        throw new Error(
          `Unable to delete folder contents: ${removeError.message}`
        );
      }
    }

    // Remove associated database resource records.
    const { error: databaseError } = await auth.admin!
      .from("live_class_resources")
      .delete()
      .eq("live_class_id", classId)
      .like("storage_path", `${folderPath}/%`);

    if (databaseError) {
      throw new Error(
        `Storage files were removed, but database cleanup failed: ${databaseError.message}`
      );
    }

    return NextResponse.json({
      success: true,
      deletedFiles: files.length,
      message: "Folder and all its contents were permanently deleted.",
    });

  } catch (error) {
    console.error("MedCraft folder deletion error:", error);

    return jsonError(
      error instanceof Error ? error.message : "Unable to delete folder.",
      500
    );
  }
}
