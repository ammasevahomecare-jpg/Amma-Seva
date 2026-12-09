import { useState } from "react";
import { FileText } from "lucide-react";
import { StaffTermsModal } from "@/components/StaffTermsModal";

interface Props {
  checked: boolean;
  onChange: (value: boolean) => void;
  /** highlights the card (used when the form was submitted without agreeing) */
  attention?: boolean;
}

/** Premium "I agree to the Nurse, Caregiver & MTP Terms & Conditions" checkbox with a read-terms window. */
export function StaffTermsAgreement({ checked, onChange, attention }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        className={`rounded-2xl border p-3.5 sm:p-4 transition-all duration-300 ${
          checked
            ? "border-[#c9a24c] bg-gradient-to-r from-amber-50 to-white shadow-md shadow-[#c9a24c]/15"
            : attention
              ? "border-rose-300 bg-rose-50/60"
              : "border-slate-200 bg-white hover:border-[#c9a24c]/60"
        }`}
      >
        <div className="flex items-center gap-3.5">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => onChange(e.target.checked)}
              className="peer sr-only"
            />
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all duration-200 peer-focus-visible:ring-4 peer-focus-visible:ring-[#c9a24c]/30 ${
                checked ? "border-[#1e2a5a] bg-[#1e2a5a] scale-105" : "border-slate-300 bg-white"
              }`}
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#f4d793" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  style={{ strokeDasharray: 24, strokeDashoffset: checked ? 0 : 24, transition: "stroke-dashoffset .25s ease" }}
                />
              </svg>
            </span>
            <span className="text-[13px] leading-snug font-medium text-slate-700">
              I have read and agree to the{" "}
              <span className="font-extrabold text-[#1e2a5a]">Nurse, Caregiver &amp; MTP Terms &amp; Conditions</span>.
            </span>
          </label>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1e2a5a] px-3 py-2 text-[11px] font-bold text-[#f4d793] shadow-sm transition hover:bg-[#141d3e] hover:shadow-md cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Read Terms</span>
            <span className="sm:hidden">Read</span>
          </button>
        </div>
      </div>
      <StaffTermsModal open={open} onClose={() => setOpen(false)} onAccept={() => onChange(true)} />
    </>
  );
}
