
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { generateCertificate } from "@/lib/certificates/generateCertificate";

export async function POST(request: NextRequest) {
  let uploadedPath: string | null = null;

  try {
    // 1. Authenticate the student
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to regenerate your certificate." },
        { status: 401 }
      );
    }

    // 2. Read certificate ID
    let body: { certificateId?: string };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const certificateId = body.certificateId?.trim();

    if (!certificateId) {
      return NextResponse.json(
        { error: "Certificate ID is required." },
        { status: 400 }
      );
    }

    // 3. Retrieve the existing certificate
    const { data: certificate, error: lookupError } =
      await supabase
        .from("certificates")
        .select(
          "id, student_id, student_name, programme_name, cohort_name, certificate_id, verification_token, issue_date, certificate_url, status"
        )
        .eq("certificate_id", certificateId)
        .eq("student_id", user.id)
        .maybeSingle();

    if (lookupError) {
      console.error("Certificate lookup error:", lookupError);

      return NextResponse.json(
        { error: "Unable to retrieve certificate record." },
        { status: 500 }
      );
    }

    if (!certificate) {
      return NextResponse.json(
        { error: "Certificate not found in your account." },
        { status: 404 }
      );
    }

    if (certificate.status?.toLowerCase() !== "issued") {
      return NextResponse.json(
        { error: "Only issued certificates can be regenerated." },
        { status: 403 }
      );
    }

    if (
      !certificate.student_name ||
      !certificate.programme_name ||
      !certificate.verification_token
    ) {
      return NextResponse.json(
        { error: "Required certificate information is missing." },
        { status: 400 }
      );
    }

    // 4. Initialize server-side Supabase admin
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      throw new Error(
        "Supabase server configuration is missing."
      );
    }

    const adminSupabase = createSupabaseAdmin(
      supabaseUrl,
      serviceKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // 5. Preserve original verification URL
    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000"
    ).replace(/\/$/, "");

    const verificationUrl =
      `${siteUrl}/verify-certificate/` +
      encodeURIComponent(certificate.verification_token);

    // 6. Generate a FRESH PDF using the latest generator
    const pdfBuffer = await generateCertificate({
      studentName: certificate.student_name,
      programmeName: certificate.programme_name,
      certificateId: certificate.certificate_id,
      issueDate:
        certificate.issue_date?.slice(0, 10) ||
        new Date().toISOString().slice(0, 10),
      cohortName: certificate.cohort_name,
      verificationUrl,
    });

    // 7. Create a NEW filename to avoid old cached PDFs
    const storagePath =
      `${user.id}/${certificate.certificate_id}-` +
      `${Date.now()}-${randomUUID().slice(0, 8)}.pdf`;

    // 8. Upload the newly generated PDF
    const { error: uploadError } =
      await adminSupabase.storage
        .from("certificates")
        .upload(storagePath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: false,
          cacheControl: "0",
        });

    if (uploadError) {
      console.error("New certificate upload error:", uploadError);

      return NextResponse.json(
        {
          error: `New certificate upload failed: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    uploadedPath = storagePath;

    // 9. Update the EXISTING database record
    const { data: updatedCertificate, error: updateError } =
      await adminSupabase
        .from("certificates")
        .update({
          certificate_url: storagePath,
        })
        .eq("id", certificate.id)
        .eq("student_id", user.id)
        .eq("status", "issued")
        .select(
          "id, student_id, student_name, programme_name, cohort_name, certificate_id, verification_token, issue_date, exam_score, pass_mark, certificate_url, status"
        )
        .single();

    if (updateError || !updatedCertificate) {
      console.error("Certificate database update error:", updateError);

      // Remove the new upload if the record could not be updated.
      await adminSupabase.storage
        .from("certificates")
        .remove([storagePath]);

      uploadedPath = null;

      return NextResponse.json(
        { error: "New PDF was created but its database path could not be saved." },
        { status: 500 }
      );
    }

    uploadedPath = null;

    // 10. Remove the previous PDF after successful database update
    const previousPath = certificate.certificate_url;

    if (
      previousPath &&
      previousPath !== storagePath
    ) {
      const { error: cleanupError } =
        await adminSupabase.storage
          .from("certificates")
          .remove([previousPath]);

      if (cleanupError) {
        console.warn(
          "Previous PDF cleanup warning:",
          cleanupError
        );
      }
    }

    // 11. Return the new certificate record
    return NextResponse.json(
      {
        success: true,
        message: "Certificate successfully regenerated using the latest design.",
        certificate: updatedCertificate,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Certificate regeneration error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected certificate regeneration error.",
      },
      { status: 500 }
    );
  }
}
