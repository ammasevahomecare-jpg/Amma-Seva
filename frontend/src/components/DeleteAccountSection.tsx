import { useState } from "react";

export function DeleteAccountSection({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/user/account", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("ammaseva_user_token")}`,
        },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not delete the account. Please try again.");
        return;
      }
      alert("Your account has been deleted.");
      onDeleted();
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 border-t border-slate-200 pt-4 text-left">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-xs font-semibold text-slate-500 underline hover:text-rose-700 cursor-pointer"
        >
          Delete my account
        </button>
      ) : (
        <div className="max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-3">
          <p className="text-sm font-bold text-rose-800">Delete your account permanently?</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your login, contact details and patient notes will be removed. Billing records (date, service and
            amount) are kept without your name. This cannot be undone.
          </p>
          <label className="block text-xs font-semibold text-slate-700">
            Type DELETE to confirm
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </label>
          {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || text !== "DELETE"}
              onClick={handleDelete}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Deleting..." : "Delete account"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setText("");
                setError("");
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Keep my account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
