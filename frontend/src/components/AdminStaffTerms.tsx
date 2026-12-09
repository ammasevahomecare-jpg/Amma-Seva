import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, Pencil, Plus, ScrollText, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { StaffTermsModal } from "@/components/StaffTermsModal";
import { fetchStaffTerms, type StaffTerm } from "@/lib/staffTerms";
import { connectLive } from "@/lib/live";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("ammaseva_admin_token")}`,
});

/** Admin screen: add / edit / delete / reorder the Nurse, Caregiver & MTP Terms & Conditions. */
export function AdminStaffTerms() {
  const [terms, setTerms] = useState<StaffTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [preview, setPreview] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetchStaffTerms()
      .then(setTerms)
      .catch(() => toast.error("Could not load the terms."))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  // another admin changing the terms shows up here at once (quiet re-load, keeps any clause being edited)
  useEffect(() => {
    const token = localStorage.getItem("ammaseva_admin_token");
    if (!token) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = connectLive({
      token,
      onChange: () => {
        clearTimeout(timer);
        timer = setTimeout(() => fetchStaffTerms().then(setTerms).catch(() => {}), 500);
      },
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, []);

  const call = async (url: string, method: string, body?: unknown) => {
    const res = await fetch(url, { method, headers: authHeaders(), body: body === undefined ? undefined : JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || "Request failed");
    return json;
  };

  const add = async () => {
    const body = draft.trim();
    if (!body) return toast.error("Write the clause first.");
    setSaving(true);
    try {
      const json = await call("/api/admin/staff-terms", "POST", { body });
      setTerms((t) => [...t, json.data]);
      setDraft("");
      toast.success("Clause added.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    const body = editText.trim();
    if (!body || editingId === null) return toast.error("Clause cannot be empty.");
    setSaving(true);
    try {
      const json = await call(`/api/admin/staff-terms/${editingId}`, "PUT", { body });
      setTerms((t) => t.map((x) => (x.id === editingId ? { ...x, ...json.data } : x)));
      setEditingId(null);
      toast.success("Clause updated.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: StaffTerm, index: number) => {
    if (!window.confirm(`Delete clause ${index + 1}?\n\n"${t.body.slice(0, 120)}${t.body.length > 120 ? "…" : ""}"`)) return;
    try {
      await call(`/api/admin/staff-terms/${t.id}`, "DELETE");
      setTerms((list) => list.filter((x) => x.id !== t.id));
      toast.success("Clause deleted.");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= terms.length) return;
    const next = terms.slice();
    [next[index], next[j]] = [next[j], next[index]];
    setTerms(next);
    try {
      await call("/api/admin/staff-terms-order", "PUT", { ids: next.map((x) => x.id) });
    } catch (e: any) {
      toast.error(e.message);
      load();
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-md shadow-slate-100/40">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1e2a5a] to-[#2a3a78] text-[#f4d793] shadow-md">
            <ScrollText className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-[#1e2a5a] font-display">Staff Terms &amp; Conditions</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">
              Shown to Nurses, Caregivers and MTPs at registration · {terms.length} clause{terms.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPreview(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#1e2a5a] shadow-sm transition hover:border-[#c9a24c] hover:bg-amber-50/40 cursor-pointer"
        >
          <Eye className="h-4 w-4" /> Preview as staff sees it
        </button>
      </div>

      {/* Add */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm">
        <label htmlFor="new-term" className="text-xs font-bold uppercase tracking-wider text-slate-500">Add a new clause</label>
        <textarea
          id="new-term"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="e.g. You shall carry your Amma Seva ID card during every assigned visit."
          className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#c9a24c] focus:bg-white"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">{draft.length}/2000 · it is added at the end of the list</span>
          <button
            type="button"
            onClick={add}
            disabled={saving || !draft.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1e2a5a] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-[#141d3e] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add clause
          </button>
        </div>
      </div>

      {/* List */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading && <p className="p-8 text-center text-sm text-slate-400">Loading…</p>}
        {!loading && terms.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-400">No clauses yet. Add the first one above.</p>
        )}
        {terms.map((t, i) => (
          <div key={t.id} className="flex gap-4 p-5 hover:bg-slate-50/50 transition-colors">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e2a5a] text-xs font-extrabold text-[#f4d793] ring-2 ring-[#c9a24c]/40">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              {editingId === t.id ? (
                <>
                  <textarea
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    className="w-full resize-y rounded-xl border border-[#c9a24c] bg-white px-4 py-3 text-sm text-slate-700 outline-none"
                  />
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={saveEdit} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">
                      <Check className="h-3.5 w-3.5" /> Save
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                </>
              ) : (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{t.body}</p>
              )}
            </div>
            {editingId !== t.id && (
              <div className="flex shrink-0 items-start gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} title="Move up" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1e2a5a] disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === terms.length - 1} title="Move down" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1e2a5a] disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => { setEditingId(t.id); setEditText(t.body); }} title="Edit" className="rounded-lg p-2 text-slate-400 hover:bg-amber-50 hover:text-amber-700 cursor-pointer">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => remove(t, i)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <StaffTermsModal open={preview} onClose={() => setPreview(false)} />
    </div>
  );
}
