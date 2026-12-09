/**
 * Live updates: keeps the screen in sync without a manual reload.
 *
 * Opens a WebSocket to /ws and calls onChange() whenever the server says data changed.
 * If WebSockets are blocked (some proxies), it falls back to checking /api/live/version every 20 s.
 * It also catches up after a lost connection and when the browser tab becomes visible again.
 * Returns a function that stops everything.
 */
export function connectLive(opts: { token: string; onChange: () => void }): () => void {
  let ws: WebSocket | null = null;
  let stopped = false;
  let retries = 0;
  let wasConnected = false;
  let ready = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let lastVersion: number | null = null;

  const notify = () => {
    if (!stopped) opts.onChange();
  };

  const poll = async () => {
    if (document.hidden) return;
    try {
      const res = await fetch("/api/live/version", { cache: "no-store" });
      const { v } = await res.json();
      if (lastVersion !== null && v !== lastVersion) notify();
      lastVersion = v;
    } catch {
      /* offline: try again next time */
    }
  };

  const startPolling = () => {
    if (pollTimer) return;
    poll();
    notify(); // catch up on anything that changed before polling began
    pollTimer = setInterval(poll, 20000);
  };
  const stopPolling = () => {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = undefined;
  };

  const connect = () => {
    if (stopped) return;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    try {
      ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    } catch {
      startPolling();
      return;
    }
    ws.onopen = () => ws?.send(JSON.stringify({ type: "auth", token: opts.token }));
    ws.onmessage = (e) => {
      let msg: any;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.type === "ready") {
        ready = true;
        retries = 0;
        stopPolling();
        if (wasConnected) notify(); // catch up on anything missed while disconnected
        wasConnected = true;
      } else if (msg.type === "change") {
        notify();
      } else if (msg.type === "unauthorized") {
        stopped = true; // token expired: the page handles the login redirect itself
        ws?.close();
      }
    };
    ws.onclose = () => {
      ready = false;
      if (pingTimer) clearInterval(pingTimer);
      if (stopped) return;
      retries++;
      if (retries >= 2) startPolling();
      reconnectTimer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retries, 5)));
    };
    ws.onerror = () => ws?.close();
    pingTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
    }, 25000);
  };

  const onVisible = () => {
    if (document.hidden || stopped) return;
    notify();
    if (!ready && (!ws || ws.readyState === WebSocket.CLOSED)) {
      clearTimeout(reconnectTimer);
      connect();
    }
  };

  connect();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onVisible);

  return () => {
    stopped = true;
    clearTimeout(reconnectTimer);
    if (pingTimer) clearInterval(pingTimer);
    stopPolling();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onVisible);
    try {
      ws?.close();
    } catch {
      /* ignore */
    }
  };
}
