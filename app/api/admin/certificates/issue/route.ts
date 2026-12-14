
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { generateCertificate } from "@/lib/certificates/generateCertificate";

export async function POST(request: Request) {
  let storagePath: string | null = null;
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;

  try {
    supabase = await createClient();

    // 1. Authenticate administrator
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    const { data: admin, error: adminError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (adminError || admin?.role !== "admin") {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      );
    }

    // 2. Receive selected student
    const body = await request.json();
    const studentId = body.studentId;

    if (
      typeof studentId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(studentId)
    ) {
      return NextResponse.json(
        { error: "A valid student ID is required." },
        { status: 400 }
      );
    }

    // 3. Retrieve student profile
    const { data: student, error: studentError } = await supabase
      .from("profiles")
      .select(
        "id, full_name, programme, cohort_id, payment_status, enrollment_status, role"
      )
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      return NextResponse.json(
        { error: "Student profile not found." },
        { status: 404 }
      );
    }

    if (
      student.role !== "student" ||
      !student.full_name ||
      !student.programme ||
      student.enrollment_status?.toLowerCase() !== "active" ||
      student.payment_status?.toLowerCase() !== "paid"
    ) {
      return NextResponse.json(
        { error: "Student is not eligible for certification." },
        { status: 403 }
      );
    }

    // 4. Retrieve latest examination result
    const { data: exam, error: examError } = await supabase
      .from("exam_results")
      .select("score, total_marks, pass_mark, passed")
      .eq("student_id", studentId)
      .eq("programme_name", student.programme)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (examError) {
      return NextResponse.json(
        { error: "Unable to retrieve examination results." },
        { status: 500 }
      );
    }

    if (!exam || exam.passed !== true) {
      return NextResponse.json(
        { error: "Student must pass the examination first." },
        { status: 403 }
      );
    }

    // 5. Prevent duplicate issuance
    const { data: existing } = await supabase
      .from("certificates")
      .select("id, certificate_id")
      .eq("student_id", studentId)
      .eq("programme_name", student.programme)
      .eq("status", "issued")
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error: "A certificate has already been issued to this student.",
          certificate: existing,
        },
        { status: 409 }
      );
    }

    // 6. Retrieve cohort name
    let cohortName: string | null = null;

    if (student.cohort_id) {
      const { data: cohort } = await supabase
        .from("cohorts")
        .select("name")
        .eq("id", student.cohort_id)
        .maybeSingle();

      cohortName = cohort?.name ?? null;
    }

    // 7. Generate certificate identifiers
    const issueDate = new Date().toISOString().slice(0, 10);

    const certificateId =
      `MCTA-${new Date().getFullYear()}-${randomUUID()
        .replace(/-/g, "")
        .slice(0, 8)
        .toUpperCase()}`;

    const verificationToken = randomUUID();

    // 8. Generate official certificate PDF
    const pdfBuffer = await generateCertificate({
      studentName: student.full_name,
      programmeName: student.programme,
      certificateId,
      issueDate,
    });

    // 9. Upload PDF
    storagePath = `${studentId}/${certificateId}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from("certificates")
      .upload(storagePath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      console.error("Certificate upload:", uploadError);

      return NextResponse.json(
        { error: "Unable to upload certificate PDF." },
        { status: 500 }
      );
    }

    // 10. Save certificate record
    const { data: certificate, error: saveError } = await supabase
      .from("certificates")
      .insert({
        student_id: studentId,
        student_name: student.full_name,
        programme_name: student.programme,
        cohort_name: cohortName,
        certificate_id: certificateId,
        verification_token: verificationToken,
        issue_date: issueDate,
        exam_score: exam.score,
        pass_mark: exam.pass_mark,
        certificate_url: storagePath,
        status: "issued",
      })
      .select()
      .single();

    if (saveError) {
      console.error("Certificate database save:", saveError);

      await supabase.storage
        .from("certificates")
        .remove([storagePath]);

      return NextResponse.json(
        { error: "Unable to save certificate information." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Certificate issued successfully.",
      certificate,
    });

  } catch (error) {
    console.error("Admin certificate issuance:", error);

    if (storagePath && supabase) {
      await supabase.storage
        .from("certificates")
        .remove([storagePath])
        .catch(() => {});
    }

    return NextResponse.json(
      { error: "An unexpected certificate issuance error occurred." },
      { status: 500 }
    );
  }
}
