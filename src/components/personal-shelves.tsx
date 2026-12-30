"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect, useState } from "react";
import { LIBRARY_EVENT, clearProgress, readList, readProgress } from "@/lib/library";
import { formatClock, progressKey, resumeHref, toSummary } from "@/lib/media";
import type { ProgressEntry, SavedTitle, Shelf } from "@/lib/types";
import { PlayIcon } from "./icons";
import { PosterImage } from "./poster-image";
import { PosterRail } from "./poster-rail";

function episodeLabel(entry: ProgressEntry): string {
  if (entry.mediaType !== "tv") return "Film";
  return `S${entry.season} E${entry.episode}${entry.episodeName ? ` · ${entry.episodeName}` : ""}`;
}

export function PersonalShelves() {
  const [saved, setSaved] = useState<SavedTitle[]>([]);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSaved(readList());
      setProgress(readProgress().sort((a, b) => b.updatedAt - a.updatedAt));
      setReady(true);
    };
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (!ready || (saved.length === 0 && progress.length === 0)) return null;

  const listShelf: Shelf = {
    id: "my-list-shelf",
    title: "Saved to your list",
    description: "Titles you set aside for later, kept on this device.",
    href: "/my-list",
    items: saved.slice(0, 12).map((entry) =>
      toSummary(entry.mediaType, entry.id, {
        title: entry.title,
        poster: entry.poster,
        year: entry.year,
        rating: entry.rating,
      }),
    ),
  };

  return (
    <>
      {progress.length > 0 ? (
        <section className="rail-section personal-section" aria-labelledby="continue-title">
          <div className="container rail-heading">
            <div className="rail-copy">
              <h2 id="continue-title">Pick up where you left off</h2>
              <p>Your open titles stay on this device, ready when you are.</p>
            </div>
            <div className="rail-tools">
              <button type="button" className="text-link text-link-button" onClick={() => clearProgress()}>
                Clear history
              </button>
            </div>
          </div>
          <div className="container rail-viewport">
            <div className="continue-rail no-scrollbar" role="region" aria-label="Continue watching">
              {progress.slice(0, 10).map((entry) => {
                const percent = Math.min(100, Math.max(0, (entry.currentTime / entry.duration) * 100));
                return (
                  <article className="continue-card" key={progressKey(entry)}>
                    <Link prefetch={false} href={resumeHref(entry)} className="continue-link" aria-label={`Resume ${entry.title}, ${episodeLabel(entry)}`}>
                      <div className="continue-art">
                        <PosterImage
                          src={entry.poster}
                          alt={`${entry.title} artwork`}
                          title={entry.title}
                        />
                        <span className="continue-play" aria-hidden="true">
                          <PlayIcon size={17} />
                        </span>
                        <span className="continue-time">{formatClock(entry.currentTime)}</span>
                      </div>
                      <div className="continue-progress" aria-hidden="true">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <h3>{entry.title}</h3>
                      <p>
                        {episodeLabel(entry)} · {formatClock(Math.max(0, entry.duration - entry.currentTime))} left
                      </p>
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {saved.length > 0 ? <PosterRail shelf={listShelf} /> : null}
    </>
  );
}
