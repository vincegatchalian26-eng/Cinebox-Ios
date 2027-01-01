"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface PartyState {
  code: string;
  mediaType: string;
  id: number;
  season?: number;
  episode?: number;
  positionSeconds: number;
  playing: boolean;
  updatedAt: number;
  hostOnline: boolean;
}

interface UseWatchPartyArgs {
  enabled: boolean;
  isHost: boolean;
  code: string;
  mediaType: string;
  id: number;
  season?: number;
  episode?: number;
  playing: boolean;
  currentTime: number;
  /** Apply a host position/playing state to the local player. */
  follow: (positionSeconds: number, playing: boolean) => void;
}

export function useWatchParty(args: UseWatchPartyArgs): {
  partyError: string | null;
  clearPartyError: () => void;
} {
  const { enabled, isHost, code, mediaType, id, season, episode, playing, currentTime, follow } = args;
  const [partyError, setPartyError] = useState<string | null>(null);
  const lastAppliedRef = useRef(0);

  const clearPartyError = useCallback(() => setPartyError(null), []);

  // Host heartbeat: push state every 4s while the party is on.
  useEffect(() => {
    if (!enabled || !isHost || !code) return;
    const beat = () => {
      fetch("/api/cinebox/party", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "beat", code, mediaType, id, season, episode, positionSeconds: Math.floor(currentTime), playing }),
      }).catch(() => undefined);
    };
    beat();
    const interval = setInterval(beat, 4000);
    return () => clearInterval(interval);
  }, [enabled, isHost, code, mediaType, id, season, episode, playing, Math.floor(currentTime / 4)]);

  // Guest follow: poll host state every 3s and apply.
  useEffect(() => {
    if (!enabled || isHost || !code) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/cinebox/party?code=${encodeURIComponent(code)}`);
        const data = (await res.json()) as PartyState & { error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setPartyError(data.error || "The watch party ended.");
          return;
        }
        setPartyError(null);
        const stamp = data.updatedAt;
        if (stamp !== lastAppliedRef.current) {
          lastAppliedRef.current = stamp;
          follow(data.positionSeconds, data.playing);
        }
      } catch {
        // transient; next poll retries
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [enabled, isHost, code, follow]);

  return { partyError, clearPartyError };
}
