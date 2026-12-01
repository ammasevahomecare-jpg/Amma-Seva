// The website calls "/api/..." on its own domain. A packaged mobile app has no server of
// its own, so it is built with VITE_API_BASE=https://ammaseva.in. Unset: nothing changes.
const API_BASE = String(import.meta.env.VITE_API_BASE || "").replace(/\/+$/, "");

export const apiUrl = (path: string) => (API_BASE && path.startsWith("/api/") ? API_BASE + path : path);

if (API_BASE && typeof window !== "undefined") {
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => originalFetch(typeof input === "string" ? apiUrl(input) : input, init);
}
