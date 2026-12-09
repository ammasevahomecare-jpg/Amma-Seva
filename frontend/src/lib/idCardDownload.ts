/**
 * Amma Seva Staff ID Card Generator & High-Resolution PNG Downloader
 * Renders the official ID Card template with composite photo, employee ID,
 * name, and clean unified designation (MTP, Nurse, Caregiver, Employee)
 * using a single, unified premium sans-serif typography stack.
 */

export interface IdCardData {
  employeeId?: string;
  name: string;
  designation?: string;
  specialty?: string;
  staffCategory?: string;
  category?: string;
  role?: string;
  type?: string;
  isMtp?: boolean | number;
  profilePhoto?: string;
  /** per-person token from the server; becomes the QR code */
  verifyToken?: string;
}

import makeQr from "./vendor/qrcode.mjs";

/**
 * Resolves the official, clean staff designation for ID Cards.
 * Maps any registered staff member strictly to one of:
 * - "MTP" (Multi Tasking Professional)
 * - "Nurse" (Registered Clinical Nurse)
 * - "Caregiver" (Caregiver & Bedside Attendant)
 * - "Employee" (Office & Operations Staff)
 *
 * Avoids verbose/long titles (e.g. "Senior Operations Coordinator & Dispatch").
 */
export function getCleanIdCardDesignation(staff?: IdCardData | null): "MTP" | "Nurse" | "Caregiver" | "Employee" {
  if (!staff) return "Employee";

  const empId = String(staff.employeeId || "").toUpperCase().replace(/\s+/g, "");
  const cat = String(staff.staffCategory || staff.category || "").toUpperCase().trim();
  const rawDesig = String(staff.designation || "").trim().toLowerCase();
  const rawSpecialty = String(staff.specialty || "").trim().toLowerCase();
  const rawRole = String(staff.role || "").trim().toLowerCase();
  const rawType = String(staff.type || "").trim().toLowerCase();

  // 1. MTP (Multi Tasking Professional)
  if (
    empId.includes("MTP") ||
    cat === "MTP" ||
    Boolean(staff.isMtp) ||
    rawType === "mtp" ||
    rawRole.includes("mtp") ||
    rawDesig.includes("mtp") ||
    rawDesig.includes("transport") ||
    rawSpecialty.includes("transport")
  ) {
    return "MTP";
  }

  // 2. Nurse (Clinical Homecare Nurse / GNM / ANM / ICU Nurse)
  if (
    empId.includes("NUR") ||
    empId.includes("/NS/") ||
    cat === "NUR" ||
    cat === "NURSE" ||
    rawType === "nurse" ||
    rawRole.includes("nurse") ||
    rawDesig.includes("nurse") ||
    rawSpecialty.includes("nurse") ||
    rawSpecialty.includes("nursing")
  ) {
    return "Nurse";
  }

  // 3. Caregiver (Bedside Attendant, Elder Care, Patient Care Specialist)
  if (
    empId.includes("CGV") ||
    empId.includes("/CG/") ||
    empId.includes("CAR") ||
    cat === "CGV" ||
    cat === "CARE" ||
    cat === "CAREGIVER" ||
    rawType === "caregiver" ||
    rawRole.includes("caregiver") ||
    rawRole.includes("caretaker") ||
    rawDesig.includes("caregiver") ||
    rawDesig.includes("attendant") ||
    rawDesig.includes("specialist") ||
    rawSpecialty.includes("care") ||
    rawSpecialty.includes("attendant") ||
    rawSpecialty.includes("elderly")
  ) {
    return "Caregiver";
  }

  // 4. Employee (Office Employee / Operations Lead / Internal Staff)
  if (
    empId.includes("EMP") ||
    cat === "EMP" ||
    cat === "EMPLOYEE" ||
    rawType === "employee" ||
    rawRole.includes("employee") ||
    rawRole.includes("admin") ||
    rawDesig.includes("operation") ||
    rawDesig.includes("coordinator") ||
    rawDesig.includes("executive") ||
    rawDesig.includes("manager") ||
    rawDesig.includes("officer")
  ) {
    return "Employee";
  }

  // Fallbacks
  if (rawDesig.includes("nurse") || rawSpecialty.includes("nurse")) return "Nurse";
  if (rawDesig.includes("mtp")) return "MTP";
  if (rawDesig.includes("caregiver") || rawSpecialty.includes("care")) return "Caregiver";

  return "Employee";
}

/** Single unified font stack across the entire ID card */
const UNIFIED_CARD_FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const loadImg = (src: string, cors = true) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src.slice(0, 60)}`));
    img.src = src;
  });

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Address a person opens by scanning the QR code on their ID card. */
export function getVerifyUrl(token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://ammaseva.in";
  return `${origin}/verify/${token}`;
}

function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const qr = makeQr(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cell = size / n;
  ctx.fillStyle = "#091438";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell * 100) / 100 + 0.35, Math.ceil(cell * 100) / 100 + 0.35);
    }
  }
}

function drawVerifiedPill(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  const w = 170, h = 36;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  rrPath(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fillStyle = "#1f8f2b";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  // check mark
  ctx.beginPath();
  ctx.moveTo(cx - 62, cy + 1);
  ctx.lineTo(cx - 55, cy + 8);
  ctx.lineTo(cx - 43, cy - 6);
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 18px ${UNIFIED_CARD_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("VERIFIED", cx - 30, cy + 1);
  ctx.restore();
}

export async function generateIdCardBlob(data: IdCardData): Promise<Blob> {
  const SCALE = 2; // 1364 x 2048 output so the QR code stays sharp when printed
  const canvas = document.createElement("canvas");
  canvas.width = 682 * SCALE;
  canvas.height = 1024 * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context not available");
  ctx.scale(SCALE, SCALE);

  const [templateImg, signature] = await Promise.all([
    loadImg("/assets/id-card-template-v2.png"),
    loadImg("/assets/verification-signature.png"),
  ]);
  ctx.drawImage(templateImg, 0, 0, 682, 1024);

  // Coordinates corresponding to 682x1024 canvas
  const photoX = 202;
  const photoY = 289;
  const photoW = 277;
  const photoH = 305;
  const photoRadius = 16;

  let photo: HTMLImageElement | null = null;
  if (data.profilePhoto) {
    try {
      photo = await loadImg(data.profilePhoto);
    } catch {
      console.warn("Failed to load staff photo for canvas, rendering placeholder instead.");
    }
  }

  // Photo
  ctx.save();
  rrPath(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.clip();
  if (photo) {
    const imgAspect = photo.naturalWidth / photo.naturalHeight;
    const frameAspect = photoW / photoH;
    let sx = 0, sy = 0, sw = photo.naturalWidth, sh = photo.naturalHeight;
    if (imgAspect > frameAspect) {
      sw = photo.naturalHeight * frameAspect;
      sx = (photo.naturalWidth - sw) / 2;
    } else {
      sh = photo.naturalWidth / frameAspect;
      sy = (photo.naturalHeight - sh) / 2;
    }
    ctx.drawImage(photo, sx, sy, sw, sh, photoX, photoY, photoW, photoH);
  } else {
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `bold 15px ${UNIFIED_CARD_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PHOTO HERE", photoX + photoW / 2, photoY + photoH / 2);
  }
  ctx.restore();
  ctx.save();
  rrPath(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Texts
  ctx.fillStyle = "#091438";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const drawFitted = (text: string, y: number) => {
    let size = 23;
    ctx.font = `800 ${size}px ${UNIFIED_CARD_FONT}`;
    while (ctx.measureText(text).width > 320 && size > 14) {
      size -= 1;
      ctx.font = `800 ${size}px ${UNIFIED_CARD_FONT}`;
    }
    ctx.fillText(text, 312, y);
  };
  drawFitted((data.employeeId || "PENDING").trim(), 656);
  drawFitted((data.name || "Amma Seva Staff").trim(), 727);
  drawFitted(getCleanIdCardDesignation(data), 799);

  // Spot 1 (bottom-left): authorised signature, kept exactly as supplied (white dropped via multiply)
  {
    const sx = 225, sy = 100, sw = 975, sh = 970;
    const dh = 104;
    const dw = dh * (sw / sh);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(signature, sx, sy, sw, sh, 150 - dw / 2, 846, dw, dh);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "#8a97b5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, 962);
    ctx.lineTo(248, 962);
    ctx.stroke();
    ctx.fillStyle = "#091438";
    ctx.font = `700 14px ${UNIFIED_CARD_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("AUTHORISED SIGNATORY", 150, 980);
    ctx.restore();
  }

  // Spot 2 (bottom-right): QR code that opens this person's own verification page
  if (data.verifyToken) {
    const tx = 534, ty = 836, tw = 118, th = 138;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.25)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    rrPath(ctx, tx, ty, tw, th, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
    ctx.save();
    rrPath(ctx, tx, ty, tw, th, 12);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    drawQr(ctx, getVerifyUrl(data.verifyToken), tx + 11, ty + 10, 96);
    ctx.fillStyle = "#091438";
    ctx.font = `800 11px ${UNIFIED_CARD_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCAN TO VERIFY", tx + tw / 2, ty + th - 14);
  }

  // Clean VERIFIED tag, sitting on the photo's bottom edge
  if (data.employeeId) drawVerifiedPill(ctx, 340.5, photoY + photoH);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob returned null"))), "image/png", 1.0);
  });
}

export async function downloadIdCardImage(data: IdCardData): Promise<void> {
  const blob = await generateIdCardBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const cleanId = (data.employeeId || data.name || "Staff").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.href = url;
  a.download = `AmmaSeva-ID-Card-${cleanId}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
