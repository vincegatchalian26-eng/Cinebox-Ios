"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect, useState } from "react";
import { readProgress } from "@/lib/library";
import type { ProgressEntry, TitleSummary } from "@/lib/types";
import { PosterRail } from "./poster-rail";

function entryToSummary(entry: ProgressEntry): TitleSummary {
  return {
    id: entry.id,
    mediaType: entry.mediaType,
    title: entry.title,
    poster: entry.poster,
    backdrop: entry.poster,
    overview: "",
    rating: 0,
    year: "",
    genres: [],
    language: "",
  };
}

export function ContinueWatching() {
  const [entries, setEntries] = useState<ProgressEntry[] | null>(null);

  useEffect(() => {
    setEntries(readProgress());
  }, []);

  if (!entries || entries.length === 0) return null;
  const shelf = {
    id: "continue-watching",
    title: "Continue watching",
    description: "Pick up where you left off.",
    href: "/my-list",
    items: entries.slice(0, 12).map(entryToSummary),
  };
  return <PosterRail shelf={shelf} />;
}
