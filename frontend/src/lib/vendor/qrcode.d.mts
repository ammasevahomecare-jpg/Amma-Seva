// Types for the vendored "QR Code Generator for JavaScript" (Kazuhiko Arase, MIT licence, see qrcode.mjs header)
export interface QRCode {
  addData(data: string, mode?: "Numeric" | "Alphanumeric" | "Byte" | "Kanji"): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
}
export interface QRCodeFactory {
  (typeNumber: number, errorCorrectionLevel: "L" | "M" | "Q" | "H"): QRCode;
}
export const qrcode: QRCodeFactory;
declare const _default: QRCodeFactory;
export default _default;
