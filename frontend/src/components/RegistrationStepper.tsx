import { Check } from "lucide-react";

interface Props {
  steps: string[];
  /** 0-based index of the active step */
  current: number;
  onStepClick?: (index: number) => void;
  /** shows "Draft saved" when set (ms timestamp) */
  draftSavedAt?: number;
  onClearDraft?: () => void;
}

/** Premium step indicator for the staff registration (Personal → Address → Letter → Documents). */
export function RegistrationStepper({ steps, current, onStepClick, draftSavedAt, onClearDraft }: Props) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-sm">
      <ol className="flex items-start">
        {steps.map((label, i) => {
          const done = i < current;
          const active = i === current;
          const clickable = done && onStepClick;
          return (
            <li key={label} className="flex flex-1 items-start last:flex-none">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onStepClick!(i)}
                className={`group flex flex-col items-center gap-1.5 ${clickable ? "cursor-pointer" : "cursor-default"}`}
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold transition-all duration-300 ${
                    done
                      ? "bg-[#1e2a5a] text-[#f4d793] ring-2 ring-[#c9a24c]/50"
                      : active
                        ? "bg-gradient-to-br from-[#f4d793] to-[#c9a24c] text-[#1e2a5a] shadow-lg shadow-[#c9a24c]/40 scale-110"
                        : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {done ? <Check className="h-4.5 w-4.5" /> : i + 1}
                </span>
                <span
                  className={`max-w-[84px] text-center text-[10.5px] sm:text-[11px] font-bold leading-tight ${
                    active ? "text-[#1e2a5a]" : done ? "text-slate-600" : "text-slate-400"
                  }`}
                >
                  {label}
                </span>
              </button>
              {i < steps.length - 1 && (
                <span className="mx-1.5 sm:mx-3 mt-4 h-0.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                  <span className={`block h-full bg-gradient-to-r from-[#c9a24c] to-[#f4d793] transition-all duration-500 ${done ? "w-full" : "w-0"}`} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {draftSavedAt ? (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10.5px] text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Draft auto-saved in this browser — you can safely print the letter and come back.
          </span>
          {onClearDraft && (
            <button type="button" onClick={onClearDraft} className="shrink-0 font-bold text-slate-400 underline-offset-2 hover:text-rose-600 hover:underline cursor-pointer">
              Clear draft
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
