
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const params = request.nextUrl.searchParams;

    const token = (params.get("token") || "").trim();

    const certificateId = (
      params.get("certificateId") ||
      params.get("certificate_id") ||
      params.get("id") ||
      ""
    ).trim();

    if (!token && !certificateId) {
      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: "Certificate verification reference is required.",
          certificate: null,
        },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error(
        "Supabase server configuration is missing."
      );
    }

    const admin = createSupabaseAdmin<any>(
      url,
      serviceKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    let query = admin
      .from("certificates")
      .select(
        "student_name, programme_name, cohort_name, certificate_id, issue_date, exam_score, status, certificate_url"
      );

    if (token) {
      query = query.eq("verification_token", token);
    } else {
      query = query.eq("certificate_id", certificateId);
    }

    const { data: certificate, error } =
      await query.maybeSingle();

    if (error) {
      console.error(
        "Certificate verification database error:",
        error
      );

      return NextResponse.json(
        {
          success: false,
          verified: false,
          error: "Unable to verify certificate.",
          certificate: null,
        },
        { status: 500 }
      );
    }

    if (!certificate) {
      return NextResponse.json(
        {
          success: true,
          verified: false,
          valid: false,
          message: "No matching certificate was found.",
          certificate: null,
          certificateDownloadUrl: null,
        },
        {
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    const verified =
      certificate.status?.toLowerCase() === "issued";

    let certificateDownloadUrl: string | null = null;

    // Only issue a temporary storage link for valid certificates.

    if (
      verified &&
      certificate.certificate_url &&
      !/^https?:\/\//i.test(certificate.certificate_url)
    ) {
      const { data: signedFile, error: signingError } =
        await admin.storage
          .from("certificates")
          .createSignedUrl(
            certificate.certificate_url,
            300,
            {
              download: `MedCraft-Certificate-${certificate.certificate_id}.pdf`,
            }
          );

      if (signingError) {
        console.error(
          "Certificate document signing error:",
          signingError
        );
      } else {
        certificateDownloadUrl =
          signedFile?.signedUrl || null;
      }
    }

    return NextResponse.json(
      {
        success: true,
        verified,
        valid: verified,

        message: verified
          ? "Certificate successfully verified by MedCraft Telehealth Academy."
          : "This certificate is not currently valid.",

        certificate: {
          student_name: certificate.student_name,
          programme_name: certificate.programme_name,
          cohort_name: certificate.cohort_name,
          certificate_id: certificate.certificate_id,
          issue_date: certificate.issue_date,
          exam_score: certificate.exam_score,
          status: certificate.status,
        },

        certificateDownloadUrl,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );

  } catch (error) {
    console.error("Certificate verification error:", error);

    return NextResponse.json(
      {
        success: false,
        verified: false,
        error:
          error instanceof Error
            ? error.message
            : "Certificate verification failed.",
        certificate: null,
      },
      { status: 500 }
    );
  }
}
