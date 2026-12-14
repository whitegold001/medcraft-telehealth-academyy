
import "server-only";

import nodemailer from "nodemailer";

export interface CertificateEmailData {
  recipientEmail: string;
  studentName: string;
  programmeName: string;
  cohortName?: string | null;
  certificateId: string;
  issueDate: string;
  verificationUrl: string;
  dashboardUrl: string;
}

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

function formatDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export async function sendCertificateIssuedEmail(
  data: CertificateEmailData
) {
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPassword) {
    throw new Error(
      "Email configuration is missing. Add SMTP_USER and SMTP_PASS to .env.local."
    );
  }

  const recipient = data.recipientEmail.trim();

  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error("A valid student email address is required.");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: smtpUser,
      pass: smtpPassword.replace(/\s/g, ""),
    },
  });

  const from =
    process.env.SMTP_FROM ||
    `"MedCraft Telehealth Academy" <${smtpUser}>`;

  const studentName = escapeHtml(data.studentName);
  const programmeName = escapeHtml(data.programmeName);
  const cohortName = escapeHtml(
    data.cohortName || "Not specified"
  );
  const certificateId = escapeHtml(data.certificateId);
  const issueDate = escapeHtml(formatDate(data.issueDate));

  const verificationUrl = escapeHtml(data.verificationUrl);
  const dashboardUrl = escapeHtml(data.dashboardUrl);

  const subject =
    "Your MedCraft Telehealth Academy Certificate Is Ready";

  const text = `
Dear ${data.studentName},

Congratulations!

Your certificate from MedCraft Telehealth Academy has been officially issued.

CERTIFICATE DETAILS

Student: ${data.studentName}
Programme: ${data.programmeName}
Cohort: ${data.cohortName || "Not specified"}
Certificate ID: ${data.certificateId}
Issue Date: ${formatDate(data.issueDate)}

VERIFY YOUR CERTIFICATE:
${data.verificationUrl}

DOWNLOAD YOUR CERTIFICATE:
Sign in to your student dashboard:
${data.dashboardUrl}

Thank you for choosing MedCraft Telehealth Academy.

Bridging Skills to Virtual Healthcare.

MedCraft Telehealth Academy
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

      <h1 style="margin:0;color:#FFFFFF;font-size:25px;font-weight:800;">
        MEDCRAFT
      </h1>

      <p style="margin:7px 0 0;color:#12B6AE;font-size:13px;font-weight:700;letter-spacing:2px;">
        TELEHEALTH ACADEMY
      </p>

      <p style="margin:15px 0 0;color:#EAF0FF;font-size:13px;">
        Bridging Skills to Virtual Healthcare
      </p>

    </div>

    <div style="background:#FFFFFF;padding:32px 25px;border:1px solid #E5EAF1;">

      <div style="text-align:center;margin-bottom:28px;">

        <div style="display:inline-block;background:#E8F8F5;padding:15px;border-radius:50%;">

          <span style="color:#12B6AE;font-size:30px;font-weight:bold;">
            &#10003;
          </span>

        </div>

        <h2 style="color:#082C8B;font-size:24px;margin:18px 0 8px;">
          Congratulations, ${studentName}!
        </h2>

        <p style="font-size:14px;line-height:1.7;color:#64748B;margin:0;">
          Your MedCraft Telehealth Academy certificate
          has been officially issued.
        </p>

      </div>

      <div style="background:#F7FAFC;border:1px solid #E5EAF1;border-radius:12px;padding:22px;">

        <h3 style="color:#082C8B;font-size:16px;margin:0 0 18px;">
          Your Certificate Details
        </h3>

        <p style="margin:12px 0;font-size:13px;color:#64748B;">
          Student Name
          <br />
          <strong style="display:block;margin-top:5px;color:#263238;font-size:14px;">
            ${studentName}
          </strong>
        </p>

        <p style="margin:12px 0;font-size:13px;color:#64748B;">
          Programme
          <br />
          <strong style="display:block;margin-top:5px;color:#082C8B;font-size:14px;">
            ${programmeName}
          </strong>
        </p>

        <p style="margin:12px 0;font-size:13px;color:#64748B;">
          Cohort
          <br />
          <strong style="display:block;margin-top:5px;color:#263238;font-size:14px;">
            ${cohortName}
          </strong>
        </p>

        <p style="margin:12px 0;font-size:13px;color:#64748B;">
          Certificate ID
          <br />
          <strong style="display:block;margin-top:5px;color:#082C8B;font-size:14px;">
            ${certificateId}
          </strong>
        </p>

        <p style="margin:12px 0 0;font-size:13px;color:#64748B;">
          Issue Date
          <br />
          <strong style="display:block;margin-top:5px;color:#263238;font-size:14px;">
            ${issueDate}
          </strong>
        </p>

      </div>

      <div style="text-align:center;margin-top:28px;">

        <a
          href="${dashboardUrl}"
          style="display:inline-block;background:#082C8B;color:#FFFFFF;text-decoration:none;padding:15px 25px;border-radius:8px;font-weight:bold;font-size:14px;"
        >
          Download Your Certificate
        </a>

        <p style="margin:24px 0 10px;color:#64748B;font-size:13px;">
          Employers and other organisations can verify
          your certificate using this link:
        </p>

        <a
          href="${verificationUrl}"
          style="color:#087E74;font-size:13px;word-break:break-all;"
        >
          Verify Official Certificate
        </a>

      </div>

      <p style="margin-top:30px;font-size:14px;line-height:1.8;color:#475569;">
        Thank you for choosing MedCraft Telehealth Academy.
        We celebrate your achievement and wish you success
        in your virtual healthcare career.
      </p>

    </div>

    <div style="background:#F1F5F9;padding:22px;border-radius:0 0 14px 14px;text-align:center;">

      <p style="margin:0;color:#082C8B;font-size:14px;font-weight:bold;">
        MedCraft Telehealth Academy
      </p>

      <p style="margin:8px 0 0;color:#64748B;font-size:12px;">
        Bridging Skills to Virtual Healthcare
      </p>

      <p style="margin:12px 0 0;color:#94A3B8;font-size:11px;">
        This is an automatic certificate issuance notification.
      </p>

    </div>

  </div>

</body>
</html>
  `;

  const result = await transporter.sendMail({
    from,
    to: recipient,
    subject,
    text,
    html,
  });

  return {
    messageId: result.messageId,
    accepted: result.accepted,
  };
}
