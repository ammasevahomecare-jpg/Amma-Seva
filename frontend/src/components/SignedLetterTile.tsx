import { FileCheck2, Trash2, Upload } from "lucide-react";

interface Props {
  /** data URL of the uploaded file ('' when none) */
  file: string;
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
  inputId?: string;
}

/** Upload slot for the hand-signed Appointment & Registration Letter. */
export function SignedLetterTile({ file, onPick, onRemove, inputId = "signed-letter-input" }: Props) {
  const isPdf = file.startsWith("data:application/pdf");
  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        file ? "border-emerald-300 bg-emerald-50/60 ring-1 ring-emerald-200" : "border-[#c9a24c]/50 bg-gradient-to-r from-amber-50/70 to-white"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${file ? "bg-emerald-100 text-emerald-700" : "bg-[#1e2a5a] text-[#f4d793]"}`}>
          <FileCheck2 className="h-5.5 w-5.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold text-[#1e2a5a]">
            Signed Appointment Letter <span className="text-rose-500">*</span>
          </div>
          <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500">
            Upload a clear photo or scan of the letter you printed and signed (JPG, PNG or PDF).
          </p>
          {file ? (
            <div className="mt-3 flex items-center gap-3">
              {isPdf ? (
                <span className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200">PDF attached</span>
              ) : (
                <img src={file} alt="Signed letter" className="h-16 w-12 rounded-md object-cover ring-1 ring-slate-200" />
              )}
              <span className="text-xs font-bold text-emerald-700">✓ Attached</span>
              <label htmlFor={inputId} className="ml-auto cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-[#1e2a5a] hover:bg-slate-50">
                Change
              </label>
              <button type="button" onClick={onRemove} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Remove">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#c9a24c]/60 bg-white py-3 text-xs font-extrabold text-[#1e2a5a] transition hover:border-[#c9a24c] hover:bg-amber-50/50"
            >
              <Upload className="h-4 w-4 text-[#c9a24c]" /> Upload signed letter
            </label>
          )}
          <input id={inputId} type="file" accept="image/*,application/pdf" onChange={onPick} className="hidden" />
        </div>
      </div>
    </div>
  );
}
