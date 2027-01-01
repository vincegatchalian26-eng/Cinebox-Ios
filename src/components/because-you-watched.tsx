"use client";

import { useEffect, useState } from "react";
import { readProgress } from "@/lib/library";
import type { ProgressEntry, TitleSummary } from "@/lib/types";
import { PosterRail } from "./poster-rail";

// "Because you watched …" — recommendations seeded by the title the user
// watched most recently, fetched from the similar-titles engine.
export function BecauseYouWatched() {
  const [seed, setSeed] = useState<ProgressEntry | null>(null);
  const [items, setItems] = useState<TitleSummary[]>([]);

  useEffect(() => {
    const progress = readProgress();
    if (progress.length === 0) return;
    const latest = progress[0];
    setSeed(latest);
    let alive = true;
    fetch(`/api/cinebox/because?mediaType=${latest.mediaType}&id=${latest.id}`, { cache: "no-store" })
      .then((response) => response.json() as Promise<{ items?: TitleSummary[] }>)
      .then((payload) => {
        if (!alive) return;
        setItems((payload.items || []).filter((item) => !(item.mediaType === latest.mediaType && item.id === latest.id)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!seed || items.length === 0) return null;
  const shelf = {
    id: "because-you-watched",
    title: `Because you watched ${seed.title}`,
    description: "More in the same mood.",
    href: "/catalogue",
    items: items.slice(0, 12),
  };
  return <PosterRail shelf={shelf} />;
}
