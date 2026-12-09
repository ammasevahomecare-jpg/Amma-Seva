/** Registration drafts live in this browser only, so a refresh (or printing the letter) never loses the typed details. */
const TTL_MS = 30 * 24 * 3600 * 1000;

interface Stored<T> {
  values: T;
  step: number;
  savedAt: number;
}

export function loadDraft<T>(key: string): Stored<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (!parsed || Date.now() - parsed.savedAt > TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft<T>(key: string, values: T, step: number): number {
  const savedAt = Date.now();
  try {
    localStorage.setItem(key, JSON.stringify({ values, step, savedAt }));
  } catch {
    /* storage full or blocked: the form still works, it just is not saved */
  }
  return savedAt;
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
