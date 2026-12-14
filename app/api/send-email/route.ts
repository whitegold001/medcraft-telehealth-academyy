
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

import {
  createAcademyTransporter,
  buildAcademyEmail,
} from "@/lib/email/sendAcademyEmail";

// ================================================
// ADMIN EMAIL API
// No runtime export: use Next.js default runtime.
// ================================================

export async function POST(request: NextRequest) {
  let transporter:
    | ReturnType<typeof createAcademyTransporter>
    | null = null;

  try {
    // 1. AUTHENTICATE USER

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in before sending an email." },
        { status: 401 }
      );
    }

    // 2. VERIFY ADMINISTRATOR ROLE

    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (
      profileError ||
      !profile ||
      !["admin", "super_admin"].includes(profile.role)
    ) {
      return NextResponse.json(
        { error: "Administrator access is required." },
        { status: 403 }
      );
    }

    // 3. READ REQUEST

    const body = await request.json();

    const recipientEmail = String(
      body.recipientEmail ||
      body.to ||
      body.email ||
      ""
    ).trim();

    const studentName = String(
      body.studentName || "Student"
    ).trim();

    const subject = String(body.subject || "")
      .replace(/[\r\n]+/g, " ")
      .trim();

    const message = String(
      body.message || body.text || ""
    ).trim();

    const actionLabel = body.actionLabel
      ? String(body.actionLabel).trim()
      : undefined;

    const actionUrl = body.actionUrl
      ? String(body.actionUrl).trim()
      : undefined;

    // 4. VALIDATE REQUEST

    const validEmail =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail);

    if (!validEmail) {
      return NextResponse.json(
        { error: "A valid recipient email address is required." },
        { status: 400 }
      );
    }

    if (!subject || subject.length > 180) {
      return NextResponse.json(
        { error: "Email subject is required and must not exceed 180 characters." },
        { status: 400 }
      );
    }

    if (!message || message.length > 5000) {
      return NextResponse.json(
        { error: "Email message is required and must not exceed 5,000 characters." },
        { status: 400 }
      );
    }

    if (actionUrl) {
      let parsedUrl: URL;

      try {
        parsedUrl = new URL(actionUrl);
      } catch {
        return NextResponse.json(
          { error: "The email action URL is invalid." },
          { status: 400 }
        );
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return NextResponse.json(
          { error: "Only HTTP and HTTPS action links are allowed." },
          { status: 400 }
        );
      }
    }

    // 5. VERIFY SMTP CONNECTION

    const smtpUser = process.env.SMTP_USER;

    if (!smtpUser) {
      throw new Error("SMTP_USER is missing.");
    }

    const from =
      process.env.SMTP_FROM ||
      `"MedCraft Telehealth Academy" <${smtpUser}>`;

    transporter = createAcademyTransporter();

    await transporter.verify();

    // 6. BUILD BRANDED EMAIL

    const emailContent = buildAcademyEmail({
      studentName,
      subject,
      message,
      actionLabel,
      actionUrl,
    });

    // 7. SEND EMAIL

    const result = await transporter.sendMail({
      from,
      to: recipientEmail,
      subject,
      text: emailContent.text,
      html: emailContent.html,
    });

    console.log(
      "MedCraft email accepted by SMTP:",
      result.messageId
    );

    // 8. RETURN SUCCESS

    return NextResponse.json(
      {
        success: true,
        message: "Email successfully accepted by the SMTP server.",
        messageId: result.messageId,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("MedCraft send-email error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to send email.",
      },
      { status: 500 }
    );
  } finally {
    transporter?.close();
  }
}
