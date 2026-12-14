
import "server-only";

import { createClient } from "@supabase/supabase-js";
import {
  PDFDocument,
  rgb,
  StandardFonts,
} from "pdf-lib";
import QRCode from "qrcode";

interface CertificateData {
  studentName: string;
  programmeName: string;
  certificateId: string;
  issueDate: string;
  cohortName?: string | null;
  verificationUrl?: string;
}

// 1. SUPABASE CONNECTION

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Missing Supabase URL or server secret key."
    );
  }

  return createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function generateCertificate(
  data: CertificateData
): Promise<Buffer> {

  // 2. VALIDATE INFORMATION

  const studentName = data.studentName?.trim();
  const programmeName = data.programmeName?.trim();
  const certificateId = data.certificateId?.trim();

  if (!studentName) {
    throw new Error("Student name is required.");
  }

  if (!programmeName) {
    throw new Error("Programme name is required.");
  }

  if (!certificateId) {
    throw new Error("Certificate ID is required.");
  }

  // 3. DOWNLOAD MEDCRAFT TEMPLATE

  const supabase = getSupabaseAdmin();

  const { data: templateFile, error: templateError } =
    await supabase.storage
      .from("certificates")
      .download("sample.png");

  if (templateError || !templateFile) {
    throw new Error(
      `Unable to retrieve certificates/sample.png: ${
        templateError?.message || "Template not found."
      }`
    );
  }

  const templateBytes = Buffer.from(
    await templateFile.arrayBuffer()
  );

  // 4. CREATE PDF

  const pdfDoc = await PDFDocument.create();

  const background = await pdfDoc.embedPng(
    templateBytes
  );

  const pageWidth = background.width;
  const pageHeight = background.height;

  const page = pdfDoc.addPage([
    pageWidth,
    pageHeight,
  ]);

  // APPLY ORIGINAL BACKGROUND

  page.drawImage(background, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  const scale = pageWidth / 2000;

  // 5. FONTS

  const regularFont = await pdfDoc.embedFont(
    StandardFonts.Helvetica
  );

  const boldFont = await pdfDoc.embedFont(
    StandardFonts.HelveticaBold
  );

  // 6. MEDCRAFT COLOURS

  const navy = rgb(
    8 / 255,
    44 / 255,
    139 / 255
  );

  const teal = rgb(
    12 / 255,
    131 / 255,
    119 / 255
  );

  // 7. CENTERED TEXT HELPER

  function drawCenteredText(
    text: string,
    centerX: number,
    baselineY: number,
    font: typeof boldFont,
    fontSize: number,
    maxWidth: number,
    minimumSize: number,
    color: typeof navy
  ) {
    let finalSize = fontSize;

    while (
      font.widthOfTextAtSize(text, finalSize) > maxWidth &&
      finalSize > minimumSize
    ) {
      finalSize -= 1;
    }

    const textWidth = font.widthOfTextAtSize(
      text,
      finalSize
    );

    page.drawText(text, {
      x: centerX - textWidth / 2,
      y: baselineY,
      size: finalSize,
      font,
      color,
    });
  }

  // 8. STUDENT NAME
  // Large, bold, teal and centred.

  drawCenteredText(
    studentName,
    pageWidth * 0.5,
    pageHeight * 0.529,
    boldFont,
    82 * scale,
    pageWidth * 0.83,
    38 * scale,
    teal
  );

  // 9. PROGRAMME AND COHORT
  // Already included in the original certificate background.

  // 10. COMPLETION DATE

  const rawDate = data.issueDate
    ? data.issueDate.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const dateParts = rawDate.split("-").map(Number);

  if (
    dateParts.length !== 3 ||
    !dateParts.every(Number.isFinite)
  ) {
    throw new Error("Invalid certificate issue date.");
  }

  const [year, month, day] = dateParts;

  const issueDate = new Date(
    year,
    month - 1,
    day
  );

  if (
    issueDate.getFullYear() !== year ||
    issueDate.getMonth() !== month - 1 ||
    issueDate.getDate() !== day
  ) {
    throw new Error("Invalid certificate issue date.");
  }

  const lastTwoDigits = day % 100;

  const suffix =
    lastTwoDigits >= 11 && lastTwoDigits <= 13
      ? "th"
      : day % 10 === 1
        ? "st"
        : day % 10 === 2
          ? "nd"
          : day % 10 === 3
            ? "rd"
            : "th";

  const monthName = issueDate.toLocaleString(
    "en-GB",
    { month: "long" }
  );

  const formattedDate =
    `${day}${suffix} ${monthName}, ${year}`;

  // CENTRED ABOVE DATE OF COMPLETION

  drawCenteredText(
    formattedDate,
    pageWidth * 0.733,
    pageHeight * 0.232,
    boldFont,
    27 * scale,
    pageWidth * 0.30,
    15 * scale,
    navy
  );

  // 11. CERTIFICATE ID
  // Centred beneath the gold medal.

  drawCenteredText(
    certificateId,
    pageWidth * 0.5,
    pageHeight * 0.132,
    regularFont,
    19 * scale,
    pageWidth * 0.44,
    11 * scale,
    navy
  );

  // 12. GENERATE VERIFICATION QR CODE

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const verificationUrl =
    data.verificationUrl ||
    `${siteUrl}/verify-certificate/${encodeURIComponent(
      certificateId
    )}`;

  const qrDataUrl = await QRCode.toDataURL(
    verificationUrl,
    {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 600,
      color: {
        dark: "#082C8B",
        light: "#FFFFFF",
      },
    }
  );

  const qrBase64 = qrDataUrl.split(",")[1];

  if (!qrBase64) {
    throw new Error(
      "Unable to generate certificate QR code."
    );
  }

  const qrImage = await pdfDoc.embedPng(
    Buffer.from(qrBase64, "base64")
  );

  // 13. QR CODE POSITION: TOP RIGHT

  const qrSize = pageWidth * 0.078;

  const qrX = pageWidth * 0.815;

  const qrTopMargin = pageHeight * 0.095;

  const qrY =
    pageHeight - qrTopMargin - qrSize;

  const qrPadding = pageWidth * 0.006;

  // WHITE BACKGROUND AROUND QR CODE

  page.drawRectangle({
    x: qrX - qrPadding,
    y: qrY - qrPadding,
    width: qrSize + qrPadding * 2,
    height: qrSize + qrPadding * 2,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.86, 0.88, 0.92),
    borderWidth: 1,
  });

  // DRAW QR CODE

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  // 14. ADD TEXT BELOW QR CODE

  const qrCenterX = qrX + qrSize / 2;

  const qrLabel = "SCAN VERIFIED QR CODE";

  const qrLabelY =
    qrY - qrPadding - (18 * scale);

  drawCenteredText(
    qrLabel,
    qrCenterX,
    qrLabelY,
    boldFont,
    14 * scale,
    qrSize + qrPadding * 2,
    9 * scale,
    navy
  );

  // 15. PDF METADATA

  pdfDoc.setTitle(
    `MedCraft Certificate - ${studentName}`
  );

  pdfDoc.setAuthor(
    "MedCraft Telehealth Academy"
  );

  pdfDoc.setSubject(
    `${programmeName} | Certificate ID: ${certificateId}`
  );

  pdfDoc.setCreator(
    "MedCraft Telehealth Academy"
  );

  pdfDoc.setKeywords([
    "MedCraft",
    "Telehealth Academy",
    "Certificate",
    programmeName,
    certificateId,
  ]);

  // 16. GENERATE FINAL PDF

  const pdfBytes = await pdfDoc.save();

  return Buffer.from(pdfBytes);
}
