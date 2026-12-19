
import { NextResponse, connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";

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

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function jsonError(error: string, status = 400) {
  return NextResponse.json({ success: false, error }, { status });
}

async function authenticate(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) return { error: jsonError("Administrator login required.", 401) };

  const admin = getAdminClient();

  const { data, error } = await admin.auth.getUser(token);

  if (error || !data.user) {
    return { error: jsonError("Your session has expired.", 401) };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    return { error: jsonError(profileError.message, 500) };
  }

  if (!profile || !["admin", "super_admin"].includes(
    String(profile.role).toLowerCase()
  )) {
    return { error: jsonError("Administrator permission required.", 403) };
  }

  return { admin };
}

function getBasePath(classId: string, type: string) {
  if (!isUuid(classId)) throw new Error("Invalid class ID.");

  if (type !== "pdf" && type !== "recording") {
    throw new Error("Choose PDF materials or class recordings.");
  }

  return `${classId}/${type === "pdf" ? "pdfs" : "recordings"}/`;
}

function cleanFolderName(value: unknown) {
  const name = String(value || "").trim();

  if (
    !name ||
    name.length > 80 ||
    name === "." ||
    name === ".." ||
    /[\\/]/.test(name) ||
    /[<>:"|?*\x00-\x1F]/.test(name)
  ) {
    throw new Error("Enter a valid folder name (maximum 80 characters).");
  }

  return name.replace(/\s+/g, "-");
}

async function listAllFiles(admin: ReturnType<typeof getAdminClient>, prefix: string) {
  const files: string[] = [];
  const pending = [prefix];

  while (pending.length) {
    const current = pending.shift()!;

    const { data, error } = await admin.storage
      .from(BUCKET)
      .list(current, { limit: 1000 });

    if (error) throw new Error(error.message);

    for (const item of data || []) {
      const path = `${current}${item.name}`;

      if (item.id === null) {
        pending.push(`${path}/`);
      } else {
        files.push(path);
      }
    }
  }

  return files;
}

// GET: List folders
export async function GET(request: Request) {
  await connection();

  try {
    const auth = await authenticate(request);
    if (auth.error) return auth.error;

    const url = new URL(request.url);
    const classId = url.searchParams.get("classId") || "";
    const type = url.searchParams.get("type") || "";

    const base = getBasePath(classId, type);

    const { data, error } = await auth.admin.storage
      .from(BUCKET)
      .list(base, { limit: 1000 });

    if (error) throw new Error(error.message);

    const folders = (data || [])
      .filter((item) => item.id === null)
      .map((item) => ({
        name: item.name,
        path: `${base}${item.name}/`,
      }));

    return NextResponse.json({
      success: true,
      folders,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Unable to load folders.",
      500
    );
  }
}

// POST: Create folder
export async function POST(request: Request) {
  await connection();

  try {
    const auth = await authenticate(request);
    if (auth.error) return auth.error;

    const body = await request.json();

    const classId = String(body.classId || "");
    const type = String(body.type || "");
    const folderName = cleanFolderName(body.folderName);

    const base = getBasePath(classId, type);
    const folderPath = `${base}${folderName}/`;

    const { data: existing, error: listError } =
      await auth.admin.storage.from(BUCKET).list(base, {
        limit: 1000,
      });

    if (listError) throw new Error(listError.message);

    if ((existing || []).some((item) => item.name === folderName)) {
      return jsonError("A folder with this name already exists.");
    }

    const { error: uploadError } = await auth.admin.storage
      .from(BUCKET)
      .upload(`${folderPath}.folder`, new Blob(["MedCraft folder"]), {
        contentType: "text/plain",
        upsert: false,
      });

    if (uploadError) throw new Error(uploadError.message);

    return NextResponse.json({
      success: true,
      message: `Folder "${folderName}" created successfully.`,
      folder: {
        name: folderName,
        path: folderPath,
      },
    }, { status: 201 });

  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Unable to create folder.",
      500
    );
  }
}

// DELETE: Delete folder and all its files
export async function DELETE(request: Request) {
  await connection();

  try {
    const auth = await authenticate(request);
    if (auth.error) return auth.error;

    const body = await request.json();

    const classId = String(body.classId || "");
    const type = String(body.type || "");
    const folderName = cleanFolderName(body.folderName);

    const base = getBasePath(classId, type);
    const folderPath = `${base}${folderName}/`;

    // Do not allow deletion of files belonging to another class.
    const files = await listAllFiles(auth.admin, folderPath);

    if (files.length === 0) {
      return jsonError("This folder does not exist or is already empty.", 404);
    }

    // Protect registered resources from being orphaned in the database.
    const { data: registered, error: resourceError } = await auth.admin
      .from("live_class_resources")
      .select("id")
      .eq("live_class_id", classId)
      .eq("storage_bucket", BUCKET)
      .like("storage_path", `${folderPath}%`)
      .limit(1);

    if (resourceError) throw new Error(resourceError.message);

    if (registered && registered.length > 0) {
      return jsonError(
        "This folder contains registered class resources. Delete those resources individually before deleting the folder.",
        409
      );
    }

    // Remove in batches.
    for (let i = 0; i < files.length; i += 100) {
      const batch = files.slice(i, i + 100);

      const { error } = await auth.admin.storage
        .from(BUCKET)
        .remove(batch);

      if (error) throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      message: `Folder "${folderName}" and its files were deleted.`,
    });

  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Unable to delete folder.",
      500
    );
  }
}
