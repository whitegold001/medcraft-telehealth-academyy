
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { google } from "googleapis";
import {
  createHmac,
  createHash,
  createPrivateKey,
  timingSafeEqual,
} from "node:crypto";
import { Readable } from "node:stream";

// Do not export runtime or dynamic.
// Next.js uses the Node.js runtime by default.

const WEEK_FOLDERS: Record<number, string[]> = {
  1: [
    "1FJpAoU97qu8PGP40-TrZdUZ4zaf3G6wH",
    "1NE897Lj_YBvIrfZ8_UcJoFKPIEXlb5sp",
    "19t_43KXGoLGq3-ORseLA6zeZzvh-8Ohm",
  ],
  2: [
    "1a4sPAxyKxYdaKk7qXQyakJsqBQMTXnpo",
    "11pTpbd5hUthV1HWS4NcjveMPIiStsqw1",
  ],
  3: [
    "1UFt_rVPLN_1Wx-DLmVzuR9PVXYZ5ikMs",
    "1hzz_hAexdUofKaEysvaKH8b2_VjIhaUH",
  ],
  4: [
    "1m0HCe3zftdJsQf9TRN7L8BSwDIvlqQiw",
    "1QtyMzOWdksaUd20NiC1hJIO96zVCpwCU",
  ],
};

const GOOGLE_DRIVE_SCOPE =
  "https://www.googleapis.com/auth/drive.readonly";

const TOKEN_LIFETIME = 4 * 60 * 60;

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

const GOOGLE_FOLDER_MIME =
  "application/vnd.google-apps.folder";

type ServiceAccountCredentials = {
  client_email: string;
  private_key: string;
  project_id?: string;
};

// =====================================================
// JSON RESPONSES
// =====================================================

function jsonError(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    {
      status,
      headers: NO_STORE_HEADERS,
    }
  );
}

// =====================================================
// GOOGLE SERVICE ACCOUNT CREDENTIALS
// =====================================================

function getServiceAccount(): ServiceAccountCredentials {
  const encoded = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64?.trim();
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();

  if (!encoded && !raw) {
    throw new Error(
      "Google Service Account is not configured. Add GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 or GOOGLE_SERVICE_ACCOUNT_JSON to your server environment."
    );
  }

  let credentials: ServiceAccountCredentials;

  try {
    let json: string;

    if (encoded) {
      json = Buffer.from(encoded, "base64").toString("utf8");
    } else {
      json = raw!;
    }

    json = json.replace(/^\uFEFF/, "").trim();

    credentials = JSON.parse(json);
  } catch {
    throw new Error(
      "Google Service Account JSON could not be decoded. Check your Base64 value or JSON formatting."
    );
  }

  if (
    !credentials.client_email ||
    !credentials.private_key
  ) {
    throw new Error(
      "Google Service Account is missing client_email or private_key."
    );
  }

  // Normalize the private key.
  let privateKey = String(credentials.private_key)
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();

  // Remove accidental surrounding quotation marks.
  privateKey = privateKey.replace(/^["']|["']$/g, "").trim();

  if (
    !privateKey.includes("-----BEGIN PRIVATE KEY-----") &&
    !privateKey.includes("-----BEGIN RSA PRIVATE KEY-----")
  ) {
    throw new Error(
      "Invalid Google private key. Your service account must contain a valid PEM private key. Download a new JSON key from Google Cloud if necessary."
    );
  }

  try {
    // Validate the actual PEM key.
    const keyObject = createPrivateKey({
      key: privateKey,
      format: "pem",
    });

    if (keyObject.asymmetricKeyType !== "rsa") {
      throw new Error("The Google service account key must be RSA.");
    }

    if (!keyObject.asymmetricKeyDetails?.modulusLength ||
        keyObject.asymmetricKeyDetails.modulusLength < 2048) {
      throw new Error("The RSA private key must be at least 2048 bits.");
    }
  } catch (error) {
    console.error(
      "Google private key validation failed:",
      error instanceof Error ? error.message : error
    );

    throw new Error(
      "Invalid Google private key. The PEM key could not be decoded. Download a fresh Google Service Account JSON key and update your server environment variable."
    );
  }

  return {
    client_email: credentials.client_email,
    private_key: privateKey,
    project_id: credentials.project_id,
  };
}

// =====================================================
// GOOGLE DRIVE CLIENT
// =====================================================

function getDrive() {
  const credentials = getServiceAccount();

  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: [GOOGLE_DRIVE_SCOPE],
  });

  return google.drive({
    version: "v3",
    auth,
  });
}

// =====================================================
// PLAYBACK TOKEN SECRET
// =====================================================

function getPlaybackSecret(): Buffer {
  const customSecret =
    process.env.DRIVE_PLAYBACK_TOKEN_SECRET?.trim();

  if (customSecret && customSecret.length >= 32) {
    return createHash("sha256")
      .update(customSecret)
      .digest();
  }

  // Derive a separate signing secret from the validated
  // service account key when no custom secret is supplied.

  const credentials = getServiceAccount();

  return createHash("sha256")
    .update("MedCraft-Drive-Playback-v1:")
    .update(credentials.private_key)
    .digest();
}

// =====================================================
// CREATE PLAYBACK TOKEN
// =====================================================

function signPlaybackToken(fileId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      fileId,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME,
    })
  ).toString("base64url");

  const signature = createHmac(
    "sha256",
    getPlaybackSecret()
  )
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

// =====================================================
// VERIFY PLAYBACK TOKEN
// =====================================================

function verifyPlaybackToken(
  fileId: string,
  token: string
): boolean {
  try {
    const parts = token.split(".");

    if (parts.length !== 2) return false;

    const [payload, signature] = parts;

    if (!payload || !signature) return false;

    const expected = createHmac(
      "sha256",
      getPlaybackSecret()
    )
      .update(payload)
      .digest();

    const supplied = Buffer.from(
      signature,
      "base64url"
    );

    if (
      expected.length !== supplied.length ||
      !timingSafeEqual(expected, supplied)
    ) {
      return false;
    }

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    return (
      decoded.fileId === fileId &&
      Number(decoded.exp) > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

// =====================================================
// SUPABASE STUDENT AUTHENTICATION
// =====================================================

async function requireStudent(request: NextRequest) {
  const authorization =
    request.headers.get("authorization") || "";

  const accessToken = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!accessToken) {
    return {
      error: jsonError("Authentication required.", 401),
    };
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return {
      error: jsonError(
        "Supabase server configuration is incomplete.",
        500
      ),
    };
  }

  const supabase = createClient(
    supabaseUrl,
    supabaseKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    }
  );

  const {
    data: userData,
    error: userError,
  } = await supabase.auth.getUser(accessToken);

  if (userError || !userData.user) {
    return {
      error: jsonError(
        "Your session is invalid. Please sign in again.",
        401
      ),
    };
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (
    profileError ||
    String(profile?.role || "").toLowerCase() !== "student"
  ) {
    return {
      error: jsonError(
        "Student access is required.",
        403
      ),
    };
  }

  return {
    userId: userData.user.id,
  };
}

// =====================================================
// LIST VIDEOS IN GOOGLE DRIVE FOLDERS
// =====================================================

async function listFolderVideos(
  drive: ReturnType<typeof getDrive>,
  folderId: string,
  folderName: string,
  depth = 0,
  visited = new Set<string>()
): Promise<Array<Record<string, unknown>>> {
  if (depth > 4 || visited.has(folderId)) {
    return [];
  }

  visited.add(folderId);

  const videos: Array<Record<string, unknown>> = [];

  let pageToken: string | undefined;

  do {
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      pageSize: 1000,
      pageToken,
      orderBy: "name",
      fields:
        "nextPageToken,files(id,name,mimeType,size,createdTime,modifiedTime)",
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    const files = response.data.files || [];

    for (const file of files) {
      if (!file.id) continue;

      if (file.mimeType === GOOGLE_FOLDER_MIME) {
        const nested = await listFolderVideos(
          drive,
          file.id,
          `${folderName} / ${file.name || "Folder"}`,
          depth + 1,
          visited
        );

        videos.push(...nested);
      } else if (
        String(file.mimeType || "").startsWith("video/")
      ) {
        videos.push({
          id: file.id,
          name: file.name || "Untitled video",
          mimeType: file.mimeType,
          size: file.size || undefined,
          createdTime: file.createdTime || undefined,
          folderName,

          playbackUrl:
            `/api/student/drive-recordings?fileId=${encodeURIComponent(
              file.id
            )}&token=${encodeURIComponent(
              signPlaybackToken(file.id)
            )}`,
        });
      }
    }

    pageToken = response.data.nextPageToken || undefined;
  } while (pageToken);

  return videos;
}

// =====================================================
// VERIFY VIDEO BELONGS TO MEDCRAFT TRAINING FOLDERS
// =====================================================

async function isInsideConfiguredFolder(
  drive: ReturnType<typeof getDrive>,
  fileId: string
): Promise<boolean> {
  const allowedRoots = new Set(
    Object.values(WEEK_FOLDERS).flat()
  );

  const visited = new Set<string>();

  const walk = async (
    id: string,
    depth: number
  ): Promise<boolean> => {
    if (depth > 6 || visited.has(id)) {
      return false;
    }

    if (allowedRoots.has(id)) return true;

    visited.add(id);

    const response = await drive.files.get({
      fileId: id,
      fields: "id,mimeType,parents",
      supportsAllDrives: true,
    });

    for (const parentId of response.data.parents || []) {
      if (allowedRoots.has(parentId)) {
        return true;
      }

      if (await walk(parentId, depth + 1)) {
        return true;
      }
    }

    return false;
  };

  const file = await drive.files.get({
    fileId,
    fields: "id,mimeType,parents",
    supportsAllDrives: true,
  });

  if (
    !String(file.data.mimeType || "").startsWith("video/")
  ) {
    return false;
  }

  for (const parentId of file.data.parents || []) {
    if (allowedRoots.has(parentId)) return true;

    if (await walk(parentId, 1)) return true;
  }

  return false;
}

// =====================================================
// STREAM GOOGLE DRIVE VIDEO
// Supports HTTP Range and browser seeking.
// =====================================================

async function streamVideo(
  request: NextRequest,
  fileId: string,
  token: string
) {
  if (!verifyPlaybackToken(fileId, token)) {
    return jsonError(
      "This playback link has expired. Refresh the recordings page.",
      403
    );
  }

  const drive = getDrive();

  const metadataResponse = await drive.files.get({
    fileId,
    fields: "id,name,mimeType,size",
    supportsAllDrives: true,
  });

  const metadata = metadataResponse.data;

  if (
    !String(metadata.mimeType || "").startsWith("video/")
  ) {
    return jsonError(
      "The requested file is not a video.",
      415
    );
  }

  const range = request.headers.get("range");

  const mediaResponse = await drive.files.get(
    {
      fileId,
      alt: "media",
      supportsAllDrives: true,
    },
    {
      responseType: "stream",
      headers: range
        ? { Range: range }
        : undefined,
    }
  );

  const source = mediaResponse.data as unknown as Readable;

  const responseHeaders =
    mediaResponse.headers as Record<string, string | undefined>;

  const headers = new Headers({
    "Content-Type":
      metadata.mimeType || "application/octet-stream",

    "Accept-Ranges": "bytes",

    "Content-Disposition":
      `inline; filename*=UTF-8''${encodeURIComponent(
        metadata.name || "recording"
      )}`,

    "Cache-Control": "private, no-store, max-age=0",

    "X-Content-Type-Options": "nosniff",
  });

  const contentLength =
    responseHeaders["content-length"];

  const contentRange =
    responseHeaders["content-range"];

  const acceptRanges =
    responseHeaders["accept-ranges"];

  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }

  if (contentRange) {
    headers.set("Content-Range", contentRange);
  }

  if (acceptRanges) {
    headers.set("Accept-Ranges", acceptRanges);
  }

  return new Response(
    Readable.toWeb(source) as ReadableStream,
    {
      status: mediaResponse.status || (range ? 206 : 200),
      headers,
    }
  );
}

// =====================================================
// MAIN GET HANDLER
// =====================================================

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);

    const fileId = url.searchParams.get("fileId");
    const token = url.searchParams.get("token");

    // -------------------------------------------------
    // VIDEO STREAMING
    // -------------------------------------------------

    if (fileId && token) {
      return await streamVideo(
        request,
        fileId,
        token
      );
    }

    // -------------------------------------------------
    // STUDENT AUTHENTICATION
    // -------------------------------------------------

    const auth = await requireStudent(request);

    if ("error" in auth) {
      return auth.error;
    }

    const drive = getDrive();

    // -------------------------------------------------
    // GENERATE AUTHENTICATED PLAYBACK URL
    // -------------------------------------------------

    if (fileId) {
      const allowed = await isInsideConfiguredFolder(
        drive,
        fileId
      );

      if (!allowed) {
        return jsonError(
          "This video is not in the MedCraft training folders.",
          403
        );
      }

      const metadata = await drive.files.get({
        fileId,
        fields: "id,name,mimeType,size",
        supportsAllDrives: true,
      });

      const playbackUrl =
        `/api/student/drive-recordings?fileId=${encodeURIComponent(
          fileId
        )}&token=${encodeURIComponent(
          signPlaybackToken(fileId)
        )}`;

      return NextResponse.json(
        {
          success: true,
          video: {
            id: metadata.data.id,
            name: metadata.data.name,
            mimeType: metadata.data.mimeType,
            size: metadata.data.size,
            playbackUrl,
          },
        },
        {
          headers: NO_STORE_HEADERS,
        }
      );
    }

    // -------------------------------------------------
    // LOAD WEEKLY RECORDINGS
    // -------------------------------------------------

    const week = Number(
      url.searchParams.get("week")
    );

    const folderIds = WEEK_FOLDERS[week];

    if (!folderIds) {
      return jsonError(
        "Choose a valid week from 1 to 4.",
        400
      );
    }

    const videosByFolder = await Promise.all(
      folderIds.map(async (folderId) => {
        const folder = await drive.files.get({
          fileId: folderId,
          fields: "id,name,mimeType",
          supportsAllDrives: true,
        });

        if (
          folder.data.mimeType !== GOOGLE_FOLDER_MIME
        ) {
          throw new Error(
            `A configured Week ${week} Drive item is not a folder.`
          );
        }

        return listFolderVideos(
          drive,
          folderId,
          folder.data.name || `Week ${week} folder`
        );
      })
    );

    const videos = videosByFolder
      .flat()
      .sort((a, b) =>
        String(a.name).localeCompare(String(b.name))
      );

    return NextResponse.json(
      {
        success: true,
        week,
        videos,
      },
      {
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (error) {
    console.error(
      "MedCraft Google Drive recordings API error:",
      error
    );

    const message =
      error instanceof Error
        ? error.message
        : "Unable to access Google Drive recordings.";

    return jsonError(message, 500);
  }
}
