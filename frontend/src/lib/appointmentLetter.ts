/**
 * Amma Seva "Appointment & Registration Letter" (A4).
 * Drawn on a canvas from the approved letter text; name, date, role and reference number are filled in
 * automatically. Can be downloaded as a real A4 PDF or printed, signed by hand and uploaded again.
 */

export type StaffLetterRole = "caregiver" | "nurse" | "mtp";

export interface AppointmentLetterData {
  role: StaffLetterRole;
  name: string;
  /** e.g. AS/CG/2026/00009 (this becomes the Employee ID once the admin approves) */
  referenceNo: string;
  date?: Date;
}

const ROLE_TEXT: Record<StaffLetterRole, { label: string; article: string; service: string; ack: string }> = {
  caregiver: { label: "Caregiver", article: "a", service: "caregiving", ack: "CAREGIVER" },
  nurse: { label: "Nurse", article: "a", service: "nursing", ack: "NURSE" },
  mtp: { label: "MTP", article: "an", service: "MTP", ack: "MTP" },
};

const NAVY = "#14275b";
const ORANGE = "#be4b14";
const SERIF = "'Times New Roman', 'Liberation Serif', Tinos, Times, serif";
const SANS = "Arial, 'Liberation Sans', Helvetica, sans-serif";

// A4 at 150 dpi
export const LETTER_W = 1240;
export const LETTER_H = 1754;
const PT = LETTER_W / 595.28; // canvas pixels per PDF point

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });

interface Run {
  t: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
}

const fontOf = (r: Run, sizePt: number) =>
  `${r.italic ? "italic " : ""}${r.bold ? "bold " : ""}${sizePt * PT}px ${SERIF}`;

// Text is shrunk a little (never below 78 %) when the device's serif font is wider than Times New Roman,
// so the whole letter always fits on one A4 page above the footer.
let FIT = 1;

/** Word-wraps mixed bold / regular runs inside [x, x+width] (points), justified; returns the y after the paragraph. */
function paragraph(
  ctx: CanvasRenderingContext2D,
  runs: Run[],
  x: number,
  y: number,
  width: number,
  sizeIn = 10.5,
  leadingIn = 14.2,
  hanging = 0,
): number {
  const sizePt = sizeIn * FIT;
  const leadingPt = leadingIn * FIT;
  const justify = width >= 400;
  type Tok = { text: string; run: Run; w: number; space: boolean };
  const toks: Tok[] = [];
  runs.forEach((r) => {
    r.t.split(/(\s+)/).forEach((t) => {
      if (!t) return;
      ctx.font = fontOf(r, sizePt);
      toks.push({ text: t, run: r, w: ctx.measureText(t).width / PT, space: /^\s+$/.test(t) });
    });
  });
  const lines: Tok[][] = [[]];
  let lineW = 0;
  for (const t of toks) {
    const indent = lines.length > 1 ? hanging : 0;
    const cur = lines[lines.length - 1];
    if (!t.space && lineW + t.w > width - indent && cur.some((c) => !c.space)) {
      while (cur.length && cur[cur.length - 1].space) cur.pop();
      lines.push([]);
      lineW = 0;
    }
    const line = lines[lines.length - 1];
    if (t.space && !line.length) continue; // no leading spaces on a wrapped line
    line.push(t);
    lineW += t.w;
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  let cy = y;
  lines.forEach((line, li) => {
    while (line.length && line[line.length - 1].space) line.pop();
    const indent = li > 0 ? hanging : 0;
    const natural = line.reduce((a, t) => a + t.w, 0);
    const gaps = line.filter((t) => t.space).length;
    const extra = justify && li < lines.length - 1 && gaps > 0 ? Math.max(0, width - indent - natural) / gaps : 0;
    let cx = x + indent;
    for (const t of line) {
      ctx.font = fontOf(t.run, sizePt);
      if (!t.space) {
        ctx.fillStyle = t.run.color || "#000";
        ctx.fillText(t.text, cx * PT, cy * PT);
      }
      cx += t.w + (t.space ? extra : 0);
    }
    cy += leadingPt;
  });
  return cy;
}

const formatDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")} / ${String(d.getMonth() + 1).padStart(2, "0")} / ${d.getFullYear()}`;

export async function generateAppointmentLetterCanvas(data: AppointmentLetterData, fit = 1): Promise<HTMLCanvasElement> {
  FIT = fit;
  const r = ROLE_TEXT[data.role];
  const name = (data.name || "").trim();
  const [logo, watermark, seal, signature] = await Promise.all([
    loadImage("/assets/letter-logo.png"),
    loadImage("/assets/letter-watermark.png"),
    loadImage("/assets/letter-seal.png"),
    loadImage("/assets/letter-signature.png"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = LETTER_W;
  canvas.height = LETTER_H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LETTER_W, LETTER_H);

  const L = 56;
  const W = 483; // text width in pt (A4 595.28 - 2 * 56)

  // watermark
  ctx.save();
  ctx.globalAlpha = 0.08;
  const wmW = 250;
  const wmH = wmW * (watermark.naturalHeight / watermark.naturalWidth);
  ctx.drawImage(watermark, ((595.28 - wmW) / 2) * PT, 300 * PT, wmW * PT, wmH * PT);
  ctx.restore();

  // letterhead
  const logoW = 100;
  const logoH = logoW * (logo.naturalHeight / logo.naturalWidth);
  ctx.drawImage(logo, ((595.28 - logoW) / 2) * PT, 12 * PT, logoW * PT, logoH * PT);
  ctx.fillStyle = NAVY;
  ctx.fillRect(L * PT, 108 * PT, W * PT, 1.3 * PT);

  // title
  ctx.textAlign = "center";
  ctx.fillStyle = NAVY;
  ctx.font = `bold ${13 * PT}px ${SERIF}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("APPOINTMENT & REGISTRATION LETTER", (595.28 / 2) * PT, 132 * PT);
  ctx.textAlign = "left";

  // date / reference
  let y = 156;
  paragraph(ctx, [{ t: "Date: ", bold: true }, { t: formatDate(data.date || new Date()) }], L, y, 200);
  paragraph(ctx, [{ t: "Reference No.: ", bold: true }, { t: data.referenceNo || "AS/--/----/-----", bold: true, color: NAVY }], 236, y, 300);

  // To / Name
  y = 176;
  paragraph(ctx, [{ t: "To,", bold: true }], L, y, 100);
  y = 191;
  paragraph(ctx, [{ t: "Name: ", bold: true }, { t: name, bold: true }], L, y, W);
  ctx.fillStyle = "#222";
  ctx.fillRect((L + 34) * PT, (y + 3) * PT, 300 * PT, 0.6 * PT);
  paragraph(ctx, [{ t: "(As per Aadhaar Card)", italic: true }], L, 205, 200, 9);

  // subject / salutation
  y = paragraph(ctx, [{ t: `Subject: Appointment and Registration as ${r.article} ${r.label} with Amma Seva`, bold: true, color: NAVY }], L, 228, W);
  y = paragraph(ctx, [{ t: "Dear Mr./Ms. " }, { t: name || "______________________________", bold: true }, { t: "," }], L, y + 4, W);

  y = paragraph(
    ctx,
    [
      {
        t: `We are pleased to inform you that you are being appointed/registered as ${r.article} ${r.label} with Amma Seva, an online service platform operated by Luxdhana Global Private Limited. Amma Seva provides online Nursing Services, Caregiver Services and MTP (Multitasking Professional) Services. As ${r.article} ${r.label}, you may provide ${r.service} services through our online platform.`,
      },
    ],
    L,
    y + 6,
    W,
  );
  y = paragraph(
    ctx,
    [{ t: `This letter serves as confirmation of your selection and authorizes you to proceed with the online registration process as ${r.article} ${r.label} on Amma Seva.` }],
    L,
    y + 6,
    W,
  );

  y = paragraph(ctx, [{ t: "MANDATORY REQUIREMENTS", bold: true, color: NAVY }], L, y + 8, W);
  const reqs = [
    `Submission of a valid Police Verification Certificate is mandatory before you can provide ${r.service} services through Amma Seva.`,
    "You must submit valid identity proof (Aadhaar Card) and other required educational and experience documents, wherever applicable.",
    "Your registration and service activation will be subject to document verification and approval by Amma Seva.",
    "You must maintain professional conduct, discipline, punctuality and quality of service while attending to clients.",
    "You must follow all applicable safety guidelines, service protocols and platform policies, Terms and conditions.",
  ];
  reqs.forEach((t, i) => {
    y = paragraph(ctx, [{ t: `${i + 1}. `, bold: true }, { t }], L, y + 3, W, 10.5, 14.2, 11);
  });

  y = paragraph(
    ctx,
    [
      { t: "IMPORTANT NOTICE: ", bold: true, color: ORANGE },
      {
        t: `This letter does not authorize you to commence ${r.service} services until the mandatory police verification and document verification process is completed and your registration is approved by Amma Seva.`,
      },
    ],
    L,
    y + 8,
    W,
  );
  y = paragraph(ctx, [{ t: "We welcome you to Amma Seva and look forward to your professional association with our platform." }], L, y + 6, W);

  // seal + authorised signature
  const sealTop = y + 6;
  ctx.drawImage(seal, 86.8 * PT, sealTop * PT, 56 * PT, 56 * PT);
  ctx.drawImage(signature, 62 * PT, (sealTop + 3) * PT, 54 * PT, 54 * PT);
  y = sealTop + 62;
  paragraph(ctx, [{ t: "For AMMA SEVA", bold: true }], L, y, W);
  paragraph(ctx, [{ t: "(Luxdhana Global Private Limited)", italic: true }], L, y + 14, W, 9);
  y = paragraph(ctx, [{ t: "Authorized Signatory", bold: true }], L, y + 27, W);

  // acknowledgement
  y = paragraph(ctx, [{ t: `${r.ack} ACKNOWLEDGEMENT`, bold: true, color: NAVY }], L, y + 10, W);
  y = paragraph(
    ctx,
    [
      { t: "I, " },
      { t: name || "________________________________________", bold: true },
      { t: ", acknowledge that I have read and understood the above terms and agree to comply with the rules and requirements of Amma Seva." },
    ],
    L,
    y + 6,
    W,
  );
  const endY = paragraph(ctx, [{ t: `${r.label} Signature: ____________________________   Date: ____ / ____ / ____` }], L, y + 8, W);
  // too long for this device's font: draw again slightly smaller
  if (endY > 774 && fit > 0.79) return generateAppointmentLetterCanvas(data, fit - 0.03);

  // footer
  ctx.fillStyle = NAVY;
  ctx.fillRect(L * PT, 782 * PT, W * PT, 1.2 * PT);
  ctx.textAlign = "center";
  ctx.fillStyle = NAVY;
  const foot = (parts: { t: string; bold?: boolean }[], fy: number, size: number) => {
    const widths = parts.map((p) => {
      ctx.font = `${p.bold ? "bold " : ""}${size * PT}px ${SANS}`;
      return ctx.measureText(p.t).width;
    });
    const total = widths.reduce((a, b) => a + b, 0);
    const k = Math.min(1, (W * PT) / total);
    if (k < 1) { widths.forEach((_, i) => (widths[i] *= k)); }
    let fx = (595.28 / 2) * PT - (total * k) / 2;
    ctx.textAlign = "left";
    parts.forEach((p, i) => {
      ctx.font = `${p.bold ? "bold " : ""}${size * k * PT}px ${SANS}`;
      ctx.fillText(p.t, fx, fy * PT);
      fx += widths[i];
    });
  };
  foot(
    [
      { t: "HEAD OFFICE: ", bold: true },
      { t: "Luxdhana Global Private Limited, Plot No. 2/11, Door No. 3A2, Second Floor, Anna Salai, Anna Road, Chennai, Tamil Nadu – 600 002, India" },
    ],
    795,
    6.7,
  );
  foot([{ t: "BRANCH LOCATIONS: ", bold: true }, { t: "Amaravati  |  Hyderabad" }], 804, 7.2);
  foot([{ t: "CALL / WHATSAPP: 94945 16543  |  94945 81945", bold: true }], 813, 7.2);
  foot([{ t: "ammaseva.in  |  info@ammaseva.in" }], 822, 6.8);
  ctx.textAlign = "left";

  return canvas;
}

export async function generateAppointmentLetterJpeg(data: AppointmentLetterData): Promise<Blob> {
  const canvas = await generateAppointmentLetterCanvas(data);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not render the letter"))), "image/jpeg", 0.93),
  );
}

/** One-page A4 PDF that contains the JPEG (no external library needed). */
export async function jpegToA4Pdf(jpeg: Blob, widthPx = LETTER_W, heightPx = LETTER_H): Promise<Blob> {
  const jpg = new Uint8Array(await jpeg.arrayBuffer());
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (c: Uint8Array | string) => {
    const b = typeof c === "string" ? enc.encode(c) : c;
    chunks.push(b);
    length += b.length;
  };
  const obj = (n: number, body: string | Uint8Array[]) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    if (typeof body === "string") push(body);
    else body.forEach(push);
    push("\nendobj\n");
  };
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
  obj(4, [
    enc.encode(`<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`),
    jpg,
    enc.encode("\nendstream"),
  ]);
  const content = "q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ";
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** Opens the print dialog with the letter filling one A4 page. */
export function printLetterImage(imageUrl: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>Appointment Letter</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}img{display:block;width:210mm;height:297mm}</style></head><body><img id="l" src="${imageUrl}"></body></html>`,
  );
  doc.close();
  const img = doc.getElementById("l") as HTMLImageElement;
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60000);
  };
  if (img.complete) go();
  else img.onload = go;
}

export const staffLetterFileName = (ref: string, ext: string) =>
  `AmmaSeva-Appointment-Letter-${(ref || "Draft").replace(/[^A-Za-z0-9_-]/g, "_")}.${ext}`;
