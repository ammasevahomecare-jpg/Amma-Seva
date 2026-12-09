/**
 * Reads a chosen file as a data URL. Photos are shrunk first (max 1800 px, JPEG) because phone photos
 * are often 4-8 MB, which made registration very slow to upload. PDFs and small images are kept as they are.
 */
const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });

export async function fileToCompactDataUrl(file: File, maxSide = 1800, quality = 0.85): Promise<string> {
  const original = await readAsDataUrl(file);
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.size < 350 * 1024) return original;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("decode failed"));
      i.src = original;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return original;
    ctx.fillStyle = "#ffffff"; // transparent PNGs would turn black as JPEG
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const compact = canvas.toDataURL("image/jpeg", quality);
    return compact.length < original.length ? compact : original;
  } catch {
    return original;
  }
}
