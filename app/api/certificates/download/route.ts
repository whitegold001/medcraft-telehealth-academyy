import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { generateCertificate } from "@/lib/certificates/generateCertificate";
import { connection, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  await connection();

  try {
    const requestUrl = new URL(request.url);
    const recordId = requestUrl.searchParams.get("id")?.trim();

    if (!recordId) {
      return NextResponse.json(
        { success: false, error: "Certificate record ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // 1. Authenticate student.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Please sign in again." },
        { status: 401 }
      );
    }

    // 2. Find actual student database record.
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id, auth_user_id, user_id, enrollment_status")
      .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
      .maybeSingle();

    if (studentError) {
      console.error("Student lookup failed:", studentError);

      return NextResponse.json(
        { success: false, error: "Unable to retrieve student record." },
        { status: 500 }
      );
    }

    if (!student) {
      return NextResponse.json(
        { success: false, error: "Student record not found." },
        { status: 403 }
      );
    }

    if (student.enrollment_status?.toLowerCase() !== "active") {
      return NextResponse.json(
        { success: false, error: "Your enrolment is not active." },
        { status: 403 }
      );
    }

    // 3. Validate storage configuration.
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing Supabase service configuration.");

      return NextResponse.json(
        { success: false, error: "Certificate storage configuration is missing." },
        { status: 500 }
      );
    }

    // 4. Create privileged server-side client.
    const admin = createSupabaseAdmin(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // 5. Retrieve certificate belonging to this student.
    const { data: certificate, error: certificateError } = await admin
      .from("certificates")
      .select(
        "id, student_id, student_name, certificate_id, certificate_url, status"
      )
      .eq("id", recordId)
      .eq("student_id", student.id)
      .maybeSingle();

    if (certificateError) {
      console.error("Certificate lookup failed:", certificateError);

      return NextResponse.json(
        { success: false, error: "Unable to retrieve certificate." },
        { status: 500 }
      );
    }

    if (!certificate) {
      return NextResponse.json(
        { success: false, error: "Certificate not found in your account." },
        { status: 404 }
      );
    }

    // 6. Check issuance status.
    if (certificate.status?.toLowerCase() !== "issued") {
      return NextResponse.json(
        { success: false, error: "This certificate has not been issued." },
        { status: 403 }
      );
    }

    // 7. Validate storage path.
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
      return NextResponse.json(
        { success: false, error: "Certificate PDF is unavailable in storage." },
        { status: 404 }
      );
    }

    // 8. Generate secure temporary download URL.
    const fileName = `MedCraft-Certificate-${certificate.certificate_id}.pdf`;

    const { data: signedFile, error: signedError } = await admin.storage
      .from("certificates")
      .createSignedUrl(storagePath, 300, {
        download: fileName,
      });

    if (signedError || !signedFile?.signedUrl) {
      console.error("Signed URL generation failed:", signedError);

      return NextResponse.json(
        { success: false, error: "Unable to generate certificate download link." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Certificate ready for download.",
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
    console.error("Certificate download error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred while downloading your certificate.",
      },
      { status: 500 }
    );
  }
}
