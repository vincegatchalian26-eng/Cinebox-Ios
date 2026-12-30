"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect, useState } from "react";
import { findProgress, isInList, LIBRARY_EVENT, readProgress, toggleInList } from "@/lib/library";
import { formatClock, resumeHref, watchHref } from "@/lib/media";
import type { Details, ProgressEntry } from "@/lib/types";
import { CheckIcon, PlayIcon, PlusIcon, ShareIcon } from "./icons";

function latestProgressFor(details: Details): ProgressEntry | null {
  if (details.mediaType === "movie") {
    return findProgress("movie", details.id, 0, 0) || readProgress().find((entry) => entry.mediaType === "movie" && entry.id === details.id) || null;
  }
  return (
    readProgress()
      .filter((entry) => entry.mediaType === "tv" && entry.id === details.id)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0] || null
  );
}

export function TitleActions({ details }: { details: Details }) {
  const [saved, setSaved] = useState(false);
  const [progress, setProgress] = useState<ProgressEntry | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const sync = () => {
      setSaved(isInList(details.mediaType, details.id));
      setProgress(latestProgressFor(details));
    };
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [details]);

  const firstSeason = details.seasons.find((season) => season.number > 0) || details.seasons[0] || null;
  const startSeason = firstSeason?.number ?? 1;
  const startHref = watchHref(details.mediaType, details.id, startSeason, 1);
  const primaryHref = progress ? resumeHref(progress) : startHref;

  let primaryLabel = "Play movie";
  if (details.mediaType === "tv") {
    primaryLabel = firstSeason ? `Play S${startSeason} E1` : "Play first episode";
  }
  if (progress) {
    primaryLabel =
      details.mediaType === "movie"
        ? `Resume film · ${formatClock(progress.currentTime)}`
        : `Resume S${progress.season} E${progress.episode} · ${formatClock(progress.currentTime)}`;
  }

  const handleSave = () => {
    const nowSaved = toggleInList({
      mediaType: details.mediaType,
      id: details.id,
      title: details.title,
      poster: details.poster,
      year: details.year,
      rating: details.rating,
      addedAt: Date.now(),
    });
    setSaved(nowSaved);
    setNote(nowSaved ? "Added to My List" : "Removed from My List");
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `${details.title} — CineBox Gallery`, url });
        setNote("Shared");
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
      }
    } catch {
      // Closing the share sheet is not an error worth interrupting the page for.
    }
  };

  return (
    <div className="title-actions-wrap">
      <div className="title-actions">
        <Link prefetch={false} href={primaryHref} className="btn btn-accent btn-hero">
          <PlayIcon size={22} />
          {primaryLabel}
        </Link>
        <button type="button" className={`btn btn-outline btn-hero-secondary${saved ? " is-saved" : ""}`} aria-pressed={saved} onClick={handleSave}>
          {saved ? <CheckIcon size={19} /> : <PlusIcon size={19} />}
          {saved ? "In My List" : "Add to My List"}
        </button>
        <button type="button" className="btn btn-quiet btn-hero-secondary" onClick={handleShare}>
          <ShareIcon size={18} />
          Share
        </button>
      </div>
      <p className="title-action-note" role="status" aria-live="polite">
        {note || (progress ? "Your progress is saved on this device." : details.mediaType === "tv" ? "Pick any episode below to jump straight in." : "One press starts the film.")}
      </p>
    </div>
  );
}
