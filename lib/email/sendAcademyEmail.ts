
import "server-only";

import nodemailer from "nodemailer";
import { rootCertificates } from "node:tls";

export interface AcademyEmailData {
  studentName: string;
  subject: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
  footerNote?: string;
}

// -----------------------------------------------
// GMAIL SMTP - PORT 587 / STARTTLS
// -----------------------------------------------

export function createAcademyTransporter() {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPassword = process.env.SMTP_PASS?.replace(/\s/g, "");
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  const smtpSecure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE.trim().toLowerCase() === "true"
    : smtpPort === 465;

  if (!smtpUser || !smtpPassword) {
    throw new Error(
      "Activation email is not configured: set SMTP_USER and SMTP_PASS."
    );
  }

  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port number.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    requireTLS: !smtpSecure && smtpPort !== 25,

    auth: {
      user: smtpUser,
      pass: smtpPassword,
    },

    tls: {
      servername: smtpHost,
      rejectUnauthorized: true,
      minVersion: "TLSv1.2",
      ...(rootCertificates.length > 0
        ? { ca: [...rootCertificates] }
        : {}),
    },

    connectionTimeout: 30000,
    greetingTimeout: 20000,
    socketTimeout: 45000,

    logger: false,
    debug: false,
  });

  return transporter;
}

// -----------------------------------------------
// HTML ESCAPING
// -----------------------------------------------

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

// -----------------------------------------------
// BRANDED EMAIL TEMPLATE
// -----------------------------------------------

export function buildAcademyEmail(data: AcademyEmailData) {
  const studentName = escapeHtml(data.studentName);
  const subject = escapeHtml(data.subject);

  const message = escapeHtml(data.message).replace(
    /\r\n|\n/g,
    "<br />"
  );

  const footerNote = escapeHtml(
    data.footerNote || "Bridging Skills to Virtual Healthcare."
  );

  const actionButton =
    data.actionUrl && data.actionLabel
      ? `
        <div style="text-align:center;margin:30px 0;">
          <a
            href="${escapeHtml(data.actionUrl)}"
            style="display:inline-block;background:#082C8B;color:#FFFFFF;text-decoration:none;padding:15px 28px;border-radius:8px;font-weight:bold;font-size:14px;"
          >
            ${escapeHtml(data.actionLabel)}
          </a>
        </div>
      `
      : "";

  const text = `
Dear ${data.studentName},

${data.message}

${
  data.actionLabel && data.actionUrl
    ? `${data.actionLabel}: ${data.actionUrl}`
    : ""
}

MedCraft Telehealth Academy
${data.footerNote || "Bridging Skills to Virtual Healthcare."}
  `.trim();

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>

<body style="margin:0;padding:0;background:#F7FAFC;font-family:Arial,Helvetica,sans-serif;color:#263238;">

  <div style="max-width:650px;margin:30px auto;padding:0 15px;">

    <div style="background:#082C8B;padding:32px 25px;border-radius:14px 14px 0 0;text-align:center;">

      <h1 style="margin:0;color:#FFFFFF;font-size:26px;font-weight:800;">
        MEDCRAFT
      </h1>

      <p style="margin:7px 0 0;color:#12B6AE;font-size:13px;font-weight:700;letter-spacing:2px;">
        TELEHEALTH ACADEMY
      </p>

      <p style="margin:14px 0 0;color:#EAF0FF;font-size:13px;">
        Bridging Skills to Virtual Healthcare
      </p>

    </div>

    <div style="background:#FFFFFF;padding:32px 25px;border:1px solid #E5EAF1;">

      <h2 style="margin:0 0 20px;color:#082C8B;font-size:23px;">
        ${subject}
      </h2>

      <p style="font-size:15px;color:#263238;line-height:1.7;">
        Dear <strong>${studentName}</strong>,
      </p>

      <div style="font-size:14px;color:#475569;line-height:1.9;">
        ${message}
      </div>

      ${actionButton}

      <p style="margin-top:30px;font-size:14px;line-height:1.8;color:#475569;">
        Thank you for being part of MedCraft Telehealth Academy.
        We look forward to supporting your journey in virtual healthcare.
      </p>

    </div>

    <div style="background:#F1F5F9;padding:22px;border-radius:0 0 14px 14px;text-align:center;">

      <p style="margin:0;color:#082C8B;font-size:14px;font-weight:bold;">
        MedCraft Telehealth Academy
      </p>

      <p style="margin:8px 0 0;color:#64748B;font-size:12px;">
        ${footerNote}
      </p>

      <p style="margin:12px 0 0;color:#94A3B8;font-size:11px;">
        This is an official communication from MedCraft Telehealth Academy.
      </p>

    </div>

  </div>

</body>
</html>
  `;

  return { html, text };
}
