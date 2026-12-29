
import { NextRequest, NextResponse } from "next/server";

const GOOGLE_DRIVE_API = "https://www.googleapis.com/drive/v3/files";

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message, files: [] },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY;

  if (!apiKey) {
    return jsonError(
      "Google Drive API is not configured. Add GOOGLE_DRIVE_API_KEY to .env.local.",
      500
    );
  }

  const folderId = request.nextUrl.searchParams
    .get("folderId")
    ?.trim();

  if (!folderId || !/^[a-zA-Z0-9_-]+$/.test(folderId)) {
    return jsonError("A valid Google Drive folder ID is required.", 400);
  }

  try {
    const allFiles: Array<{
      id: string;
      name: string;
      mimeType: string;
      thumbnailLink?: string;
    }> = [];

    let pageToken: string | undefined;
    let pagesRead = 0;

    do {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and trashed = false`,
        key: apiKey,
        pageSize: "100",
        orderBy: "name",
        fields: "nextPageToken,files(id,name,mimeType,thumbnailLink)",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
      });

      if (pageToken) {
        params.set("pageToken", pageToken);
      }

      const response = await fetch(
        `${GOOGLE_DRIVE_API}?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          result?.error?.message ||
          "Google Drive could not list this folder. Check sharing permissions and API configuration.";

        return jsonError(String(message), response.status);
      }

      const files = Array.isArray(result.files)
        ? result.files
        : [];

      for (const file of files) {
        if (
          typeof file?.id === "string" &&
          typeof file?.name === "string" &&
          typeof file?.mimeType === "string" &&
          file.mimeType.startsWith("video/")
        ) {
          allFiles.push({
            id: file.id,
            name: file.name,
            mimeType: file.mimeType,
            ...(typeof file.thumbnailLink === "string"
              ? { thumbnailLink: file.thumbnailLink }
              : {}),
          });
        }
      }

      pageToken =
        typeof result.nextPageToken === "string"
          ? result.nextPageToken
          : undefined;

      pagesRead++;
    } while (pageToken && pagesRead < 5);

    return NextResponse.json(
      {
        success: true,
        files: allFiles,
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Google Drive video listing failed:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "Unable to load Google Drive videos.",
      500
    );
  }
}
