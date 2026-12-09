import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, RefreshCw, ScrollText, ShieldCheck, X } from "lucide-react";
import { fetchStaffTerms, type StaffTerm } from "@/lib/staffTerms";

interface Props {
  open: boolean;
  onClose: () => void;
  /** called when the person presses "I Agree & Accept" */
  onAccept?: () => void;
}

/** Premium reading window for the Nurse, Caregiver & MTP Terms & Conditions (clauses come from the database). */
export function StaffTermsModal({ open, onClose, onAccept }: Props) {
  const [terms, setTerms] = useState<StaffTerm[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    setFailed(false);
    setTerms(null);
    fetchStaffTerms().then(setTerms).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    setProgress(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, load, onClose]);

  if (!open) return null;

  const onScroll = () => {
    const el = bodyRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 100);
  };

  // portal to <body> so no transformed/blurred parent can trap the fixed overlay
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-md"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Nurse, Caregiver and MTP Terms and Conditions"
    >
      <style>{`
        @keyframes stm-pop { from { opacity: 0; transform: translateY(14px) scale(.97) } to { opacity: 1; transform: none } }
        .stm-card { animation: stm-pop .28s cubic-bezier(.16,1,.3,1) both }
        .stm-scroll { scrollbar-width: thin; scrollbar-color: #c9a24c55 transparent }
        .stm-scroll::-webkit-scrollbar { width: 6px }
        .stm-scroll::-webkit-scrollbar-thumb { background: #c9a24c66; border-radius: 999px }
      `}</style>
      <div className="stm-card relative w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.65)] ring-1 ring-black/5">
        {/* Header */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#1e2a5a] via-[#18224b] to-[#0f1738] px-6 sm:px-8 pt-7 pb-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[#c9a24c]/25 blur-3xl" />
          <div className="pointer-events-none absolute -left-12 -bottom-16 h-40 w-40 rounded-full bg-indigo-400/20 blur-3xl" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
          <div className="relative flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f4d793] to-[#c9a24c] text-[#1e2a5a] shadow-lg shadow-black/30 ring-1 ring-white/40">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div className="min-w-0 pr-8">
              <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#e6c36f]">Amma Seva</p>
              <h2 className="mt-1 text-xl sm:text-2xl font-extrabold leading-tight font-display">
                Nurse, Caregiver &amp; MTP
                <span className="block text-[#f4d793]">Terms &amp; Conditions</span>
              </h2>
              <p className="mt-1.5 text-xs text-slate-300">Please read these terms carefully before you register.</p>
            </div>
          </div>
        </div>

        {/* reading progress */}
        <div className="h-1 shrink-0 bg-slate-100">
          <div className="h-full bg-gradient-to-r from-[#c9a24c] to-[#f4d793] transition-[width] duration-150" style={{ width: `${progress}%` }} />
        </div>

        {/* Body */}
        <div ref={bodyRef} onScroll={onScroll} className="stm-scroll flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-6 bg-gradient-to-b from-white to-slate-50/70">
          <p className="mb-5 flex items-center gap-2 text-[15px] font-extrabold text-[#1e2a5a]">
            <ScrollText className="h-4.5 w-4.5 text-[#c9a24c]" />
            By registering with Amma Seva, you agree to the following:
          </p>

          {terms === null && !failed && (
            <div className="space-y-4 animate-pulse" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-3">
                  <div className="h-7 w-7 shrink-0 rounded-full bg-slate-200" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-full rounded bg-slate-200" />
                    <div className="h-3 w-2/3 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {failed && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center">
              <p className="text-sm font-bold text-rose-800">Could not load the Terms &amp; Conditions.</p>
              <p className="mt-1 text-xs text-rose-700">Please check your internet connection and try again.</p>
              <button
                type="button"
                onClick={load}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            </div>
          )}

          {terms && terms.length === 0 && <p className="text-sm text-slate-500">No terms have been published yet.</p>}

          {terms && terms.length > 0 && (
            <ol className="space-y-1.5">
              {terms.map((t, i) => (
                <li key={t.id} className="group flex gap-3.5 rounded-2xl px-3 py-3 transition-colors hover:bg-white hover:shadow-sm">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1e2a5a] text-[11px] font-extrabold text-[#f4d793] ring-2 ring-[#c9a24c]/40">
                    {i + 1}
                  </span>
                  <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">{t.body}</p>
                </li>
              ))}
            </ol>
          )}

          <p className="mt-6 text-center text-sm font-extrabold tracking-widest text-[#1e2a5a]">AMMA SEVA</p>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-white px-5 sm:px-8 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          {onAccept && (
            <button
              type="button"
              onClick={() => {
                onAccept();
                onClose();
              }}
              disabled={!terms || terms.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c9a24c] to-[#e6c36f] px-7 py-2.5 text-sm font-extrabold text-[#1e2a5a] shadow-lg shadow-[#c9a24c]/30 transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 cursor-pointer"
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              I Agree &amp; Accept
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
