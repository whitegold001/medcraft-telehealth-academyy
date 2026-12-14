import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

/* ============================================================
   SETTINGS
   ============================================================ */
export const TEMPLATE_BUCKET = "certificates";
export const TEMPLATE_PATH = "sample.png"; // add a folder if needed, e.g. "templates/sample.png"

// Set to true to draw a labelled 10% grid so you can tune positions below
const DEBUG_GRID = false;

/*
  POSITIONS
  x, y are fractions of the page: x = 0 (left) to 1 (right),
  y = 0 (top) to 1 (bottom). For text, y is the baseline.
  size is in points, based on an A4-landscape-wide page (841 pt).
  maxWidth is the widest the text may get (fraction of page width);
  longer text shrinks to fit.
*/
type TextField = {
  x: number;
  y: number;
  size: number;
  align: "left" | "center" | "right";
  maxWidth: number;
};

const LAYOUT: {
  studentName: TextField;
  programmeName: TextField;
  cohortName: TextField;
  issueDate: TextField;
  certificateId: TextField;
  qr: { cx: number; cy: number; size: number } | null; // set to null to hide the QR code
} = {
  studentName:   { x: 0.5,  y: 0.50, size: 38, align: "center", maxWidth: 0.7 },
  programmeName: { x: 0.5,  y: 0.63, size: 22, align: "center", maxWidth: 0.7 },
  cohortName:    { x: 0.5,  y: 0.69, size: 13, align: "center", maxWidth: 0.6 },
  issueDate:     { x: 0.2,  y: 0.84, size: 13, align: "center", maxWidth: 0.25 },
  certificateId: { x: 0.5,  y: 0.96, size: 9,  align: "center", maxWidth: 0.6 },
  qr:            { cx: 0.85, cy: 0.82, size: 0.09 }, // size is a fraction of page width
};

const TEXT_COLOR = rgb(0.031, 0.173, 0.545); // navy
const MUTED_COLOR = rgb(0.35, 0.38, 0.42);
/* ============================================================ */

export type CertificatePdfData = {
  studentName: string;
  programmeName: string;
  cohortName: string | null;
  certificateId: string;
  issueDate: string | null;
  verifyUrl: string;
};

export type TemplateKind = "pdf" | "png" | "jpg";

export type CertificateTemplate = {
  bytes: Uint8Array;
  kind: TemplateKind;
};

export function templateKindFromPath(path: string): TemplateKind {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "pdf";
  if (ext === "png") return "png";
  if (ext === "jpg" || ext === "jpeg") return "jpg";
  throw new Error("Certificate template must be a .pdf, .png or .jpg file.");
}

// Standard PDF fonts only support Latin characters, so strip diacritics
function clean(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();
}

function formatDate(date: string | null) {
  const value = date ? new Date(date) : new Date();
  return value.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function placeText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  field: TextField,
  scale: number,
  color = TEXT_COLOR
) {
  if (!text) return;

  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();
  const maxWidth = field.maxWidth * pageWidth;

  let size = field.size * scale;
  while (font.widthOfTextAtSize(text, size) > maxWidth && size > 8) {
    size -= 0.5;
  }

  const textWidth = font.widthOfTextAtSize(text, size);
  const anchorX = field.x * pageWidth;

  const x =
    field.align === "center"
      ? anchorX - textWidth / 2
      : field.align === "right"
      ? anchorX - textWidth
      : anchorX;

  const y = pageHeight - field.y * pageHeight;

  page.drawText(text, { x, y, size, font, color });
}

function drawDebugGrid(page: PDFPage, font: PDFFont) {
  const w = page.getWidth();
  const h = page.getHeight();

  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    const x = f * w;
    const y = h - f * h;

    page.drawLine({
      start: { x, y: 0 }, end: { x, y: h },
      thickness: 0.4, color: rgb(1, 0, 0), opacity: 0.5,
    });
    page.drawLine({
      start: { x: 0, y }, end: { x: w, y },
      thickness: 0.4, color: rgb(1, 0, 0), opacity: 0.5,
    });

    page.drawText(f.toFixed(1), { x: x + 2, y: h - 10, size: 8, font, color: rgb(1, 0, 0) });
    page.drawText(f.toFixed(1), { x: 2, y: y + 2, size: 8, font, color: rgb(1, 0, 0) });
  }
}

export async function generateCertificatePdf(
  data: CertificatePdfData,
  template: CertificateTemplate
): Promise<Uint8Array> {
  let pdf: PDFDocument;
  let page: PDFPage;

  if (template.kind === "pdf") {
    pdf = await PDFDocument.load(template.bytes);
    while (pdf.getPageCount() > 1) pdf.removePage(1); // use first page only
    page = pdf.getPage(0);
  } else {
    pdf = await PDFDocument.create();
    const image =
      template.kind === "png"
        ? await pdf.embedPng(template.bytes)
        : await pdf.embedJpg(template.bytes);

    // Fit the image onto an A4-landscape-wide page, keeping its aspect ratio
    const pageWidth = 841.89;
    const pageHeight = (pageWidth * image.height) / image.width;

    page = pdf.addPage([pageWidth, pageHeight]);
    page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  }

  const scale = page.getWidth() / 841.89;

  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const studentName = clean(data.studentName) || "Student";
  const programmeName = clean(data.programmeName);
  const cohortName = data.cohortName ? clean(data.cohortName) : "";
  const certificateId = clean(data.certificateId);

  placeText(page, studentName, serifBold, LAYOUT.studentName, scale);
  placeText(page, programmeName, sansBold, LAYOUT.programmeName, scale);
  placeText(page, cohortName, sans, LAYOUT.cohortName, scale, MUTED_COLOR);
  placeText(page, formatDate(data.issueDate), sansBold, LAYOUT.issueDate, scale);
  placeText(page, `Certificate ID: ${certificateId}`, sans, LAYOUT.certificateId, scale, MUTED_COLOR);

  if (LAYOUT.qr) {
    const qrDataUrl = await QRCode.toDataURL(data.verifyUrl, {
      margin: 1,
      width: 300,
      errorCorrectionLevel: "M",
    });
    const qrImage = await pdf.embedPng(qrDataUrl);
    const qrSize = LAYOUT.qr.size * page.getWidth();

    page.drawImage(qrImage, {
      x: LAYOUT.qr.cx * page.getWidth() - qrSize / 2,
      y: page.getHeight() - LAYOUT.qr.cy * page.getHeight() - qrSize / 2,
      width: qrSize,
      height: qrSize,
    });
  }

  if (DEBUG_GRID) drawDebugGrid(page, sans);

  pdf.setTitle(`Certificate - ${studentName}`);
  pdf.setAuthor("MedCraft Telehealth Academy");

  return pdf.save();
}