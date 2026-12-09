import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileSignature, Loader2, Printer, RefreshCw, ScanLine, ShieldCheck } from "lucide-react";
import {
  generateAppointmentLetterJpeg,
  jpegToA4Pdf,
  printLetterImage,
  saveBlob,
  staffLetterFileName,
  type StaffLetterRole,
} from "@/lib/appointmentLetter";

interface Props {
  role: StaffLetterRole;
  name: string;
  phone: string;
  email: string;
  /** reserved reference number ('' until fetched); also stored in the draft */
  referenceNo: string;
  onReference: (ref: string) => void;
}

const ROLE_API: Record<StaffLetterRole, string> = { caregiver: "caregiver", nurse: "nurse", mtp: "mtp" };

/** Step 3 of registration: auto-filled A4 appointment letter to download / print, sign and upload in the last step. */
export function AppointmentLetterStep({ role, name, phone, email, referenceNo, onReference }: Props) {
  const [refError, setRefError] = useState("");
  const [loadingRef, setLoadingRef] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [rendering, setRendering] = useState(false);
  const jpegRef = useRef<Blob | null>(null);

  const cleanPhone = phone.replace(/\D/g, "").slice(-10);

  const fetchReference = useCallback(async () => {
    setLoadingRef(true);
    setRefError("");
    try {
      const res = await fetch("/api/staff-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: ROLE_API[role], phone: cleanPhone, email }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.referenceNo) throw new Error(json.error || "Could not generate the reference number.");
      onReference(json.referenceNo);
    } catch (e: any) {
      setRefError(e.message || "Could not generate the reference number.");
    } finally {
      setLoadingRef(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, cleanPhone, email]);

  // the same phone always gets the same number back; a different role gets a new one
  useEffect(() => {
    if (cleanPhone.length === 10) fetchReference();
  }, [fetchReference, cleanPhone]);

  useEffect(() => {
    if (!referenceNo) return;
    let cancelled = false;
    let url = "";
    setRendering(true);
    generateAppointmentLetterJpeg({ role, name, referenceNo })
      .then((blob) => {
        if (cancelled) return;
        jpegRef.current = blob;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      })
      .catch(() => !cancelled && setRefError("Could not prepare the letter. Please try again."))
      .finally(() => !cancelled && setRendering(false));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [role, name, referenceNo]);

  const downloadPdf = async () => {
    if (!jpegRef.current) return;
    saveBlob(await jpegToA4Pdf(jpegRef.current), staffLetterFileName(referenceNo, "pdf"));
  };

  const steps = [
    { icon: Download, title: "Download or print", text: "Take a printout of this A4 letter." },
    { icon: FileSignature, title: "Sign by hand", text: "Sign at “Signature” and write the date." },
    { icon: ScanLine, title: "Upload it next", text: "Photo or scan goes in the Documents step." },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-[#1e2a5a] via-[#18224b] to-[#0f1738] p-4 sm:p-5 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#e6c36f]">Your Reference No.</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-black tracking-wider text-white">
              {loadingRef ? "Generating…" : referenceNo || "—"}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-[#e6c36f]" />
              This becomes your Amma Seva Employee ID once the admin approves your registration.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={downloadPdf}
              disabled={!previewUrl || rendering}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#c9a24c] to-[#e6c36f] px-4 py-2.5 text-xs font-extrabold text-[#1e2a5a] shadow-md transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 cursor-pointer"
            >
              <Download className="h-4 w-4" /> Download PDF
            </button>
            <button
              type="button"
              onClick={() => previewUrl && printLetterImage(previewUrl)}
              disabled={!previewUrl || rendering}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 text-center shadow-xs">
            <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-[#1e2a5a]/5 text-[#1e2a5a]">
              <s.icon className="h-4 w-4" />
            </span>
            <p className="mt-1.5 text-[11px] sm:text-xs font-extrabold text-[#1e2a5a]">
              {i + 1}. {s.title}
            </p>
            <p className="mt-0.5 hidden sm:block text-[10.5px] leading-snug text-slate-500">{s.text}</p>
          </div>
        ))}
      </div>

      {refError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="font-semibold">{refError}</span>
          <button type="button" onClick={fetchReference} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700 cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {/* A4 paper */}
      <div className="rounded-2xl bg-slate-200/70 p-3 sm:p-5">
        <div className="mx-auto w-full max-w-[560px] bg-white shadow-[0_18px_50px_-18px_rgba(15,23,42,0.55)] ring-1 ring-black/5" style={{ aspectRatio: "210 / 297" }}>
          {previewUrl ? (
            <img src={previewUrl} alt="Appointment and Registration Letter (A4)" className="block h-full w-full" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs font-bold text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-[#c9a24c]" />
              {loadingRef ? "Reserving your reference number…" : rendering ? "Preparing your letter…" : "Your letter appears here"}
            </div>
          )}
        </div>
        <p className="mt-2 text-center text-[10.5px] font-semibold text-slate-500">A4 · 210 × 297 mm · your name, date and reference number are filled in automatically</p>
      </div>
    </div>
  );
}
