
import {
  connection,
  NextResponse,
} from "next/server";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// ================================================
// MEDCRAFT STUDENT CERTIFICATE DOWNLOAD API
//
// - Authenticates the student.
// - Checks certificate ownership.
// - Checks certificate issuance status.
// - Generates a temporary signed Supabase URL.
// - Downloads the official PDF from the certificates bucket.
// ================================================

export async function GET(request: Request) {
  // IMPORTANT:
  // Keep connection() outside try/catch.
  // This allows Next.js 16 Cache Components to
  // handle its prerender interruption correctly.

  await connection();

  try {
    // ============================================
    // 1. READ CERTIFICATE RECORD ID
    // ============================================

    const requestUrl = new URL(request.url);

    const recordId = requestUrl.searchParams
      .get("id")
      ?.trim();

    if (!recordId) {
      return NextResponse.json(
        {
          success: false,
          error: "Certificate record ID is required.",
        },
        { status: 400 }
      );
    }

    // ============================================
    // 2. AUTHENTICATE STUDENT
    // ============================================

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "Please sign in to download your certificate.",
        },
        { status: 401 }
      );
    }

    // ============================================
    // 3. VALIDATE SUPABASE SERVER CONFIGURATION
    // ============================================

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error(
        "Certificate download: Supabase configuration missing."
      );

      return NextResponse.json(
        {
          success: false,
          error: "Certificate storage configuration is missing.",
        },
        { status: 500 }
      );
    }

    // ============================================
    // 4. CREATE SECURE ADMIN STORAGE CLIENT
    // ============================================

    const admin = createSupabaseAdmin<any>(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // ============================================
    // 5. RETRIEVE THE STUDENT'S CERTIFICATE
    //
    // The student_id restriction prevents another
    // student from downloading someone else's PDF.
    // ============================================

    const {
      data: certificate,
      error: certificateError,
    } = await admin
      .from("certificates")
      .select(
        "id, student_id, student_name, certificate_id, certificate_url, status"
      )
      .eq("id", recordId)
      .eq("student_id", user.id)
      .maybeSingle();

    if (certificateError) {
      console.error(
        "Certificate database lookup error:",
        certificateError
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to retrieve your certificate record.",
        },
        { status: 500 }
      );
    }

    if (!certificate) {
      return NextResponse.json(
        {
          success: false,
          error: "Certificate not found in your student account.",
        },
        { status: 404 }
      );
    }

    // ============================================
    // 6. CHECK CERTIFICATE STATUS
    // ============================================

    if (
      certificate.status?.toLowerCase() !== "issued"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "This certificate is not currently valid for download.",
        },
        { status: 403 }
      );
    }

    // ============================================
    // 7. CHECK STORAGE PATH
    // ============================================

    const storagePath = certificate.certificate_url;

    if (
      !storagePath ||
      typeof storagePath !== "string" ||
      storagePath.startsWith("/") ||
      /^https?:\/\//i.test(storagePath) ||
      storagePath.split("/").some(
        (segment: string) =>
          !segment || segment === "." || segment === ".."
      )
    ) {
      console.error(
        "Invalid certificate storage path:",
        certificate.id
      );

      return NextResponse.json(
        {
          success: false,
          error: "The official certificate PDF is not available in storage.",
        },
        { status: 404 }
      );
    }

    // ============================================
    // 8. GENERATE TEMPORARY SIGNED DOWNLOAD URL
    // ============================================

    const fileName =
      `MedCraft-Certificate-${certificate.certificate_id}.pdf`;

    const {
      data: signedFile,
      error: signedError,
    } = await admin.storage
      .from("certificates")
      .createSignedUrl(
        storagePath,
        300,
        {
          download: fileName,
        }
      );

    if (signedError || !signedFile?.signedUrl) {
      console.error(
        "Certificate signed URL error:",
        signedError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to generate your certificate download link. The PDF may be missing from storage.",
        },
        { status: 500 }
      );
    }

    // ============================================
    // 9. RETURN DOWNLOAD LINK
    // ============================================

    return NextResponse.json(
      {
        success: true,

        message: "Your official certificate is ready for download.",

        certificate: {
          id: certificate.id,
          certificate_id: certificate.certificate_id,
          student_name: certificate.student_name,
          status: certificate.status,
        },

        downloadUrl: signedFile.signedUrl,

        expiresIn: 300,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );

  } catch (error) {
    console.error(
      "Certificate download error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while downloading your certificate.",
      },
      { status: 500 }
    );
  }
}
