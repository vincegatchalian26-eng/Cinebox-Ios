"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect, useState } from "react";
import { LIBRARY_EVENT, readList, removeFromList } from "@/lib/library";
import { formatRating, genreNames, titleHref } from "@/lib/media";
import type { SavedTitle, TitleSummary } from "@/lib/types";
import { CloseIcon, PlayIcon, StarIcon } from "./icons";
import { PosterImage } from "./poster-image";
import { SyncPanel } from "./sync-panel";
import { PosterGridSkeleton } from "./skeletons";
import { EmptyState } from "./states";

function toSummary(entry: SavedTitle): TitleSummary {
  return {
    id: entry.id,
    mediaType: entry.mediaType,
    title: entry.title,
    poster: entry.poster,
    backdrop: entry.poster,
    overview: "",
    rating: entry.rating,
    year: entry.year,
    genres: [],
    language: "",
  };
}

export function MyListView() {
  const [entries, setEntries] = useState<SavedTitle[] | null>(null);

  useEffect(() => {
    const sync = () => setEntries(readList());
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (entries === null) {
    return (
      <section className="container catalogue-body" aria-busy="true" aria-label="Loading My List">
        <PosterGridSkeleton count={5} />
      </section>
    );
  }

  if (entries.length === 0) {
    return (
      <section className="container catalogue-body" aria-label="My List">
        <EmptyState
          title="Your list is waiting for its first poster."
          message="Tap “Add to My List” on any title and it will be kept here on this device, ready for the next movie night."
          action={
            <Link prefetch={false} href="/catalogue" className="btn btn-accent btn-large">
              Browse the gallery
            </Link>
          }
        />
      </section>
    );
  }

  return (
    <section className="container catalogue-body" aria-label="My List">
      <SyncPanel />
      <div className="results-bar">
        <p className="results-meta" role="status">
          <strong>{entries.length}</strong> saved {entries.length === 1 ? "title" : "titles"} on this device
        </p>
        <Link prefetch={false} href="/catalogue" className="text-link">
          Add more from the catalog
        </Link>
      </div>
      <div className="poster-grid">
        {entries.map((entry) => {
          const item = toSummary(entry);
          const kind = item.mediaType === "movie" ? "Film" : "Series";
          return (
            <article className="poster-card library-card" key={`${item.mediaType}-${item.id}`}>
              <Link prefetch={false}
                href={titleHref(item.mediaType, item.id)}
                className="poster-card-link"
                aria-label={`${item.title}${item.year ? ` (${item.year})` : ""} — view title`}
              >
                <div className="poster-card-art">
                  <PosterImage src={item.poster} alt={`${item.title} poster`} title={item.title} />
                  <div className="poster-card-shade" aria-hidden="true" />
                  <div className="poster-card-cue" aria-hidden="true">
                    <span className="play-dot">
                      <PlayIcon size={14} />
                    </span>
                    <span>Open title</span>
                  </div>
                  {item.rating > 0 ? (
                    <span className="score-pill">
                      <StarIcon size={12} />
                      {formatRating(item.rating)}
                    </span>
                  ) : null}
                </div>
                <div className="poster-card-meta">
                  <h3 className="poster-card-title">{item.title}</h3>
                  <p className="poster-card-sub">{[item.year, kind, genreNames(item.genres, 1)[0]].filter(Boolean).join(" · ")}</p>
                </div>
              </Link>
              <button
                type="button"
                className="library-remove"
                aria-label={`Remove ${item.title} from My List`}
                onClick={() => removeFromList(item.mediaType, item.id)}
              >
                <CloseIcon size={17} />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
