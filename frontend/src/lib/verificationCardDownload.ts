/**
 * Amma Seva "Professional Verification Profile" card.
 * Draws the real staff data on the approved design (public/assets/verification-template.png)
 * and places the authorised signature image exactly as supplied (never recoloured or stretched).
 * Only available for staff the admin has approved.
 */

export interface VerificationCardData {
  employeeId?: string;
  name: string;
  /** e.g. 3, "3", "Fresher" */
  experience?: string | number | null;
  designation?: string;
  specialty?: string;
  profilePhoto?: string;
  /** ISO date the admin approved the staff member */
  approvedAt?: string;
  /** "yes" = document uploaded and approved, "no" = not provided, "na" = not required for this role */
  docs: {
    idProof: "yes" | "no" | "na";
    education: "yes" | "no" | "na";
    experience: "yes" | "no" | "na";
    police: "yes" | "no" | "na";
  };
}

const W = 1024;
const H = 1536;
const FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const NAVY = "#0b1e4f";

const hasDoc = (v: unknown): "yes" | "no" => (typeof v === "string" ? v.trim().length > 0 : Boolean(v)) ? "yes" : "no";

/** Builds the card data from the staff profile returned by /api/caretaker/profile */
export function buildVerificationCardData(c: any, designation: string): VerificationCardData {
  const isMtp = Boolean(c?.isMtp) || String(c?.staffCategory || "").toUpperCase() === "MTP";
  const specialty = isMtp ? String(c?.roles || "").trim() : String(c?.specialty || "").trim();
  return {
    employeeId: c?.employeeId || "",
    name: c?.name || "",
    experience: c?.experience,
    designation,
    specialty,
    profilePhoto: c?.profilePhoto || "",
    approvedAt: c?.approvedAt || "",
    docs: isMtp
      ? {
          idProof: hasDoc(c?.aadhaarDoc),
          education: hasDoc(c?.tenthCertificateDoc),
          experience: "na",
          police: hasDoc(c?.policeVerificationDoc),
        }
      : {
          idProof: hasDoc(c?.aadhaar),
          education: hasDoc(c?.certificates),
          experience: hasDoc(c?.experienceCertificate),
          police: hasDoc(c?.policeVerification),
        },
  };
}

/** Shows the staff ID as AS/CG/2026/00001 (CG = Caregiver, NS = Nurse, MTP = MTP). Converts a cached old-format ID. */
export function formatCardIdNumber(employeeId?: string): string {
  const raw = String(employeeId || "").trim();
  const m = raw.match(/^AS\s*-\s*(NUR|CGV|MTP)\s*-\s*(\d{2,4})\s*-\s*(\d+)$/i);
  if (!m) return raw || "—";
  const code = ({ NUR: "NS", CGV: "CG", MTP: "MTP" } as Record<string, string>)[m[1].toUpperCase()];
  const year = m[2].length === 2 ? `20${m[2]}` : m[2];
  return `AS/${code}/${year}/${m[3].padStart(5, "0")}`;
}

/** Same card data, built from a row of the admin "Staff ID Cards" list */
export function buildVerificationCardDataFromCard(card: any, designation: string): VerificationCardData {
  return {
    employeeId: card?.employeeId || "",
    name: card?.name || "",
    experience: card?.experience,
    designation,
    specialty: String(card?.specialty || "").trim(),
    profilePhoto: card?.profilePhoto || "",
    approvedAt: card?.approvedAt || "",
    docs: card?.docs || { idProof: "no", education: "no", experience: "no", police: "no" },
  };
}

export function formatExperience(v: string | number | null | undefined): string {
  const raw = String(v ?? "").trim();
  if (!raw) return "—";
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const n = Number(raw);
    if (n <= 0) return "Fresher";
    return n === 1 ? "1 Year" : `${n} Years`;
  }
  return raw;
}

export function formatApprovalDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en-US", { month: "short" });
  return `${day} ${month} ${d.getFullYear()}`;
}

const loadImage = (src: string, cors = true) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src.slice(0, 60)}`));
    img.src = src;
  });

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number, min = 18) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawBadge(ctx: CanvasRenderingContext2D, status: "yes" | "no" | "na", centerY: number) {
  const x = 720;
  const w = 207;
  const h = 46;
  const y = centerY - h / 2;
  ctx.save();
  ctx.textBaseline = "middle";
  if (status !== "yes") {
    // document not provided / not required: dashes only, no badge
    ctx.fillStyle = "#64748b";
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("- - - - - -", x + w / 2, centerY);
    ctx.restore();
    return;
  }
  roundRectPath(ctx, x, y, w, h, 9);
  ctx.fillStyle = "#1f8f2b";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  {
    // check mark
    ctx.beginPath();
    ctx.moveTo(x + 22, centerY + 1);
    ctx.lineTo(x + 32, centerY + 11);
    ctx.lineTo(x + 50, centerY - 9);
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("Verified", x + 72, centerY + 1);
  }
  ctx.restore();
}

/** Wraps "Role (specialty)" over at most two lines; role in bold, specialty regular. */
function drawSpecialization(ctx: CanvasRenderingContext2D, role: string, specialty: string, x: number, y1: number, maxWidth: number) {
  const words: { text: string; bold: boolean }[] = [{ text: role, bold: true }];
  if (specialty) {
    specialty.split(/\s+/).forEach((w, i, arr) => {
      words.push({ text: (i === 0 ? "(" : "") + w + (i === arr.length - 1 ? ")" : ""), bold: false });
    });
  }
  let size = 32;
  let lines: { text: string; bold: boolean }[][] = [];
  for (; size >= 20; size -= 2) {
    lines = [[]];
    let lineW = 0;
    let overflow = false;
    for (const w of words) {
      ctx.font = `${w.bold ? 800 : 500} ${size}px ${FONT}`;
      const ww = ctx.measureText(w.text + " ").width;
      if (lineW + ww > maxWidth && lines[lines.length - 1].length) {
        lines.push([]);
        lineW = 0;
      }
      lines[lines.length - 1].push(w);
      lineW += ww;
    }
    if (lines.length <= 2) break;
    overflow = true;
    if (size === 20 && overflow) lines = lines.slice(0, 2);
  }
  lines.forEach((line, i) => {
    let cx = x;
    const cy = y1 + i * 38;
    line.forEach((w) => {
      ctx.font = `${w.bold ? 800 : 500} ${size}px ${FONT}`;
      ctx.fillText(w.text + " ", cx, cy);
      cx += ctx.measureText(w.text + " ").width;
    });
  });
}

export async function generateVerificationCardBlob(data: VerificationCardData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context not available");

  const [template, signature] = await Promise.all([
    loadImage("/assets/verification-template.png"),
    loadImage("/assets/verification-signature.png"),
  ]);
  ctx.drawImage(template, 0, 0, W, H);

  // Photo
  const px = 47, py = 463, pw = 253, ph = 297;
  let photo: HTMLImageElement | null = null;
  if (data.profilePhoto) {
    try {
      photo = await loadImage(data.profilePhoto);
    } catch {
      photo = null;
    }
  }
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, 18);
  ctx.clip();
  if (photo) {
    const frame = pw / ph;
    const aspect = photo.naturalWidth / photo.naturalHeight;
    let sx = 0, sy = 0, sw = photo.naturalWidth, sh = photo.naturalHeight;
    if (aspect > frame) {
      sw = photo.naturalHeight * frame;
      sx = (photo.naturalWidth - sw) / 2;
    } else {
      sh = photo.naturalWidth / frame;
      sy = (photo.naturalHeight - sh) / 2;
    }
    ctx.drawImage(photo, sx, sy, sw, sh, px, py, pw, ph);
  } else {
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PHOTO", px + pw / 2, py + ph / 2);
  }
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, 18);
  ctx.strokeStyle = "#e8b923";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = NAVY;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // ID number, name, experience
  const idText = formatCardIdNumber(data.employeeId);
  fitText(ctx, idText, 700, 35, 300);
  ctx.fillText(idText, 670, 494);

  const nameText = (data.name || "").trim() || "—";
  fitText(ctx, nameText, 600, 36, 315);
  ctx.fillText(nameText, 670, 554);

  const expText = formatExperience(data.experience);
  fitText(ctx, expText, 600, 36, 315);
  ctx.fillText(expText, 670, 611);

  // Specialization
  drawSpecialization(ctx, data.designation || "Caregiver", (data.specialty || "").trim(), 671, 669, 318);

  // Document verification rows
  drawBadge(ctx, data.docs.idProof, 888);
  drawBadge(ctx, data.docs.education, 947);
  drawBadge(ctx, data.docs.experience, 1006);
  drawBadge(ctx, data.docs.police, 1065);

  // Date of approval
  ctx.fillStyle = NAVY;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 27px ${FONT}`;
  ctx.fillText(formatApprovalDate(data.approvedAt), 740, 1414);

  // Signature: the supplied image, same aspect ratio, white background dropped with multiply
  // (strokes occupy roughly x 235-1190, y 110-1060 of the 1254px square)
  const sx = 225, sy = 100, sw = 975, sh = 970;
  const dh = 140;
  const dw = dh * (sw / sh);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(signature, sx, sy, sw, sh, 672 - dw / 2, 1124, dw, dh);
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas toBlob returned null"))), "image/png", 1.0);
  });
}

export async function downloadVerificationCard(data: VerificationCardData): Promise<void> {
  const blob = await generateVerificationCardBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const cleanId = (data.employeeId || data.name || "Staff").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.href = url;
  a.download = `AmmaSeva-Verification-Profile-${cleanId}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
