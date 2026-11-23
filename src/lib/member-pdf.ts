import { BRAND_LOGO_URL } from "@/lib/brand-logo";

export type MemberPdfData = {
  fullName: string;
  dateOfBirth: string; // already formatted for display
  phone: string;
  bloodGroup: string | null; // null = not provided
  nid: string | null; // null = not provided
  submittedAt: string; // already formatted for display
  photo: ArrayBuffer | null; // JPEG bytes
};

// Standard PDF fonts only cover Latin-1; replace anything else so generation never fails.
const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

/** Builds an A4 member details sheet. Browser only (lazy-loads pdf-lib). */
export async function buildMemberPdf(d: MemberPdfData): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const BLUE = rgb(23 / 255, 59 / 255, 131 / 255);
  const RED = rgb(198 / 255, 40 / 255, 40 / 255);
  const WHITE = rgb(1, 1, 1);
  const INK = rgb(0.12, 0.15, 0.25);
  const MUTED = rgb(0.42, 0.45, 0.53);
  const ROW = rgb(0.965, 0.972, 0.988);
  const LINE = rgb(0.88, 0.9, 0.94);

  const doc = await PDFDocument.create();
  doc.setTitle(`BEST29 Member Details - ${safe(d.fullName)}`);
  doc.setAuthor("BEST29");
  const page = doc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const M = 48;

  // Header band
  const headerH = 132;
  page.drawRectangle({ x: 0, y: height - headerH, width, height: headerH, color: BLUE });
  page.drawRectangle({ x: 0, y: height - headerH - 5, width, height: 5, color: RED });

  const logoSize = 92;
  const logoX = M;
  const logoY = height - headerH / 2 - logoSize / 2;
  let logoDrawn = false;
  if (BRAND_LOGO_URL) {
    try {
      const bytes = await fetch(BRAND_LOGO_URL).then((r) => r.arrayBuffer());
      const isPng = new Uint8Array(bytes.slice(0, 4))[1] === 0x50;
      const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      const scale = Math.min(logoSize / img.width, logoSize / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawRectangle({ x: logoX - 4, y: logoY - 4, width: logoSize + 8, height: logoSize + 8, color: WHITE });
      page.drawImage(img, { x: logoX + (logoSize - w) / 2, y: logoY + (logoSize - h) / 2, width: w, height: h });
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }
  }
  if (!logoDrawn) {
    page.drawRectangle({ x: logoX, y: logoY, width: logoSize, height: logoSize, color: WHITE, borderColor: RED, borderWidth: 2 });
    const t = "29";
    const size = 28;
    page.drawText(t, {
      x: logoX + (logoSize - bold.widthOfTextAtSize(t, size)) / 2,
      y: logoY + logoSize / 2 - size * 0.35,
      size,
      font: bold,
      color: RED,
    });
  }

  const titleX = logoX + logoSize + 18;
  page.drawText("BEST29", { x: titleX, y: height - 62, size: 28, font: bold, color: WHITE });
  page.drawText("MEMBER DETAILS", { x: titleX, y: height - 86, size: 11, font: bold, color: rgb(0.8, 0.85, 0.95) });

  // Photo
  const top = height - headerH - 40;
  const photoW = 150;
  const photoH = 200;
  page.drawRectangle({ x: M - 3, y: top - photoH - 3, width: photoW + 6, height: photoH + 6, color: WHITE, borderColor: BLUE, borderWidth: 1.5 });
  if (d.photo) {
    try {
      const img = await doc.embedJpg(d.photo);
      page.drawImage(img, { x: M, y: top - photoH, width: photoW, height: photoH });
    } catch {
      page.drawText("Photo unavailable", { x: M + 30, y: top - photoH / 2, size: 10, font: regular, color: MUTED });
    }
  }

  // Name block
  const nameX = M + photoW + 28;
  const nameMax = width - M - nameX;
  let nameSize = 22;
  const name = safe(d.fullName);
  while (bold.widthOfTextAtSize(name, nameSize) > nameMax && nameSize > 12) nameSize -= 1;
  page.drawText("FULL NAME", { x: nameX, y: top - 14, size: 9, font: bold, color: RED });
  page.drawText(name, { x: nameX, y: top - 40, size: nameSize, font: bold, color: INK });
  page.drawRectangle({ x: nameX, y: top - 56, width: 44, height: 3, color: RED });

  page.drawText("BLOOD GROUP", { x: nameX, y: top - 92, size: 9, font: bold, color: RED });
  const NOT_PROVIDED = "Not provided";
  const bg = d.bloodGroup ? safe(d.bloodGroup) : NOT_PROVIDED;
  if (d.bloodGroup) {
    page.drawRectangle({ x: nameX, y: top - 140, width: 74, height: 38, color: RED });
    page.drawText(bg, {
      x: nameX + (74 - bold.widthOfTextAtSize(bg, 20)) / 2,
      y: top - 128,
      size: 20,
      font: bold,
      color: WHITE,
    });
  } else {
    page.drawText(bg, { x: nameX, y: top - 118, size: 14, font: bold, color: MUTED });
  }
  const nid = d.nid ? safe(d.nid) : NOT_PROVIDED;

  // Details table
  const rows: [string, string][] = [
    ["Full name", name],
    ["Date of birth", safe(d.dateOfBirth)],
    ["Phone number", safe(d.phone)],
    ["Blood group", bg],
    ["NID number", nid],
    ["Submitted on", safe(d.submittedAt)],
  ];
  let y = top - photoH - 48;
  page.drawText("Member information", { x: M, y, size: 14, font: bold, color: BLUE });
  y -= 16;
  const rowH = 34;
  rows.forEach(([label, value], i) => {
    const ry = y - rowH * (i + 1);
    if (i % 2 === 0) page.drawRectangle({ x: M, y: ry, width: width - M * 2, height: rowH, color: ROW });
    page.drawText(label, { x: M + 14, y: ry + 12, size: 10.5, font: regular, color: MUTED });
    page.drawText(value, { x: M + 170, y: ry + 12, size: 11.5, font: bold, color: INK });
  });
  const tableBottom = y - rowH * rows.length;
  page.drawRectangle({ x: M, y: tableBottom, width: width - M * 2, height: rowH * rows.length, borderColor: LINE, borderWidth: 1 });

  // Footer
  page.drawRectangle({ x: M, y: 64, width: width - M * 2, height: 1, color: LINE });
  page.drawText("Confidential - for BEST29 administrators only", { x: M, y: 46, size: 9, font: regular, color: MUTED });
  const gen = `Generated ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  page.drawText(gen, { x: width - M - regular.widthOfTextAtSize(gen, 9), y: 46, size: 9, font: regular, color: MUTED });

  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
