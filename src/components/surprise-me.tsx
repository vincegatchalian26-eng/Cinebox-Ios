"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { getCatalogue } from "@/lib/catalogue";
import type { TitleSummary } from "@/lib/types";

const KINDS = ["all", "movie", "tv", "animation"] as const;
type Kind = (typeof KINDS)[number];

export function SurpriseMe() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const surprise = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const kind = KINDS[Math.floor(Math.random() * KINDS.length)] as Kind;
      const titles = await getCatalogue(kind);
      const playable = titles.filter((t) => t.poster);
      if (playable.length === 0) return;
      const pick: TitleSummary = playable[Math.floor(Math.random() * playable.length)];
      router.push(`/title?mediaType=${pick.mediaType}&id=${pick.id}`);
    } catch {
      // leave the user where they are
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className="surprise-button" onClick={surprise} disabled={busy} aria-label="Surprise me with a random title">
      {busy ? "Picking…" : "Surprise me"}
    </button>
  );
}
