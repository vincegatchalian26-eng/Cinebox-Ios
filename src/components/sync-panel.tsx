"use client";

import { useState } from "react";

interface SyncResult {
  code?: string;
  saved?: unknown[];
  progress?: unknown[];
  error?: string;
}

export function SyncPanel() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const push = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const saved = JSON.parse(window.localStorage.getItem("cinebox:list:v1") ?? "[]");
      const progress = JSON.parse(window.localStorage.getItem("cinebox:progress:v1") ?? "[]");
      const body: Record<string, unknown> = { saved, progress };
      if (code.trim()) body.code = code.trim().toUpperCase();
      const res = await fetch("/api/cinebox/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as SyncResult;
      if (!res.ok) throw new Error(data.error || "Sync failed.");
      setCode(data.code ?? code);
      setStatus(`Pushed. Use code ${data.code} on your other device.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  const pull = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const clean = code.trim().toUpperCase();
      if (!/^[A-Z2-9]{6}$/.test(clean)) throw new Error("Enter the 6-character code from your other device.");
      const res = await fetch(`/api/cinebox/sync?code=${encodeURIComponent(clean)}`);
      const data = (await res.json()) as SyncResult;
      if (!res.ok) throw new Error(data.error || "Sync failed.");
      if (Array.isArray(data.saved) && data.saved.length > 0) {
        window.localStorage.setItem("cinebox:list:v1", JSON.stringify(data.saved));
      }
      if (Array.isArray(data.progress) && data.progress.length > 0) {
        window.localStorage.setItem("cinebox:progress:v1", JSON.stringify(data.progress));
      }
      setStatus("Pulled. Your list and Continue Watching are up to date.");
      window.dispatchEvent(new Event("cinebox:library-changed"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sync-panel">
      <p className="sync-panel__title">Sync across devices</p>
      <p className="sync-panel__hint">
        Push from this device to get a code, or enter a code from another device and pull its list.
      </p>
      <div className="sync-panel__row">
        <input
          className="sync-panel__input"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="ABC123"
          maxLength={6}
          aria-label="Sync code"
        />
        <button className="sync-panel__button" onClick={push} disabled={busy}>
          Push to code
        </button>
        <button className="sync-panel__button sync-panel__button--ghost" onClick={pull} disabled={busy}>
          Pull from code
        </button>
      </div>
      {status ? <p className="sync-panel__status" role="status">{status}</p> : null}
    </div>
  );
}
