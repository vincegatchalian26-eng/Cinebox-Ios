"use client";

import { useEffect, useMemo, useState } from "react";
import { SHELF_GENRES } from "@/lib/genres";
import { genreName } from "@/lib/media";
import type { CatalogueKind, TitleSummary } from "@/lib/types";
import { CheckIcon, CloseIcon } from "./icons";
import { PosterCard } from "./poster-card";
import { PosterGridSkeleton } from "./skeletons";
import { EmptyState, ErrorState, RetryButton } from "./states";

const PAGE_SIZE = 12;

type SortKey = "rating" | "newest" | "title";

const SORT_LABELS: Record<SortKey, string> = {
  rating: "Top rated",
  newest: "Newest first",
  title: "A–Z",
};

interface CatalogueResponse {
  items?: TitleSummary[];
  error?: string;
}

export function CatalogueView({ kind }: { kind: CatalogueKind }) {
  const [items, setItems] = useState<TitleSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [genre, setGenre] = useState<number | null>(null);
  const [queryGenre, setQueryGenre] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>(kind === "updated" ? "newest" : "rating");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("genre");
    if (requested) setQueryGenre(requested);
  }, []);

  const clearQueryParam = () => {
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const clearGenreFilter = () => {
    setGenre(null);
    setQueryGenre(null);
    clearQueryParam();
    setVisible(PAGE_SIZE);
  };

  useEffect(() => {
    let active = true;
    setItems(null);
    setError(null);
    setVisible(PAGE_SIZE);

    (async () => {
      try {
        const response = await fetch(`/api/cinebox/catalogue?kind=${kind}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as CatalogueResponse;
        if (!active) return;
        if (!response.ok || !Array.isArray(data.items)) {
          throw new Error(data.error || "The catalogue is not answering right now. Try again in a moment.");
        }
        setItems(data.items);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "The catalogue could not be loaded.");
      }
    })();

    return () => {
      active = false;
    };
  }, [kind, reloadToken]);

  const genreOptions = useMemo(() => {
    if (!items) return [];
    const counts = new Map<number, number>();
    for (const item of items) {
      for (const id of new Set(item.genres)) counts.set(id, (counts.get(id) || 0) + 1);
    }
    return [...counts.entries()]
      .filter(([id, count]) => genreName(id) !== "More" && count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 9)
      .map(([id]) => id);
  }, [items]);

  const queryGenreDef = useMemo(
    () => SHELF_GENRES.find((entry) => entry.name.toLowerCase() === queryGenre?.toLowerCase()) ?? null,
    [queryGenre],
  );

  const activeGenreIds = useMemo(() => {
    if (genre !== null) return [genre];
    return queryGenreDef ? queryGenreDef.tmdbIds : null;
  }, [genre, queryGenreDef]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const list = activeGenreIds === null
      ? [...items]
      : items.filter((item) => item.genres.some((id) => activeGenreIds.includes(id)));
    return list.sort((a, b) => {
      if (sort === "newest") {
        const byYear = Number(b.year || 0) - Number(a.year || 0);
        return byYear !== 0 ? byYear : b.rating - a.rating;
      }
      if (sort === "title") return a.title.localeCompare(b.title);
      return b.rating - a.rating || Number(b.year || 0) - Number(a.year || 0);
    });
  }, [items, activeGenreIds, sort]);

  if (error) {
    return (
      <section className="container catalogue-body" aria-label="Catalogue results">
        <ErrorState
          title="This shelf would not load."
          message={error}
          action={<RetryButton onClick={() => setReloadToken((token) => token + 1)} />}
        />
      </section>
    );
  }

  if (!items) {
    return (
      <section className="container catalogue-body" aria-busy="true" aria-label="Loading catalogue">
        <div className="toolbar-skeleton" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="skeleton skeleton-chip" key={index} />
          ))}
        </div>
        <PosterGridSkeleton count={10} />
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="container catalogue-body" aria-label="Catalogue results">
        <EmptyState
          title="Nothing is hanging on this wall yet."
          message="CineBox did not return any titles for this shelf. Try the full catalog or come back shortly."
        />
      </section>
    );
  }

  const shown = filtered.slice(0, visible);
  const remaining = filtered.length - shown.length;
  const activeGenre = genre !== null ? genreName(genre) : queryGenreDef?.name ?? null;
  const allActive = activeGenreIds === null;

  return (
    <section className="container catalogue-body" aria-label="Catalogue results">
      <div className="catalogue-toolbar">
        <div className="filter-row" role="group" aria-label="Filter catalogue by genre">
          <button
            type="button"
            className={`filter-chip${allActive ? " is-active" : ""}`}
            aria-pressed={allActive}
            onClick={clearGenreFilter}
          >
            {allActive ? <CheckIcon size={14} /> : null}
            All
          </button>
          {genreOptions.map((id) => {
            const active = activeGenreIds?.includes(id) ?? false;
            return (
              <button
                key={id}
                type="button"
                className={`filter-chip${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  clearQueryParam();
                  setQueryGenre(null);
                  setGenre(active ? null : id);
                  setVisible(PAGE_SIZE);
                }}
              >
                {active ? <CheckIcon size={14} /> : null}
                {genreName(id)}
              </button>
            );
          })}
        </div>
        <label className="sort-control">
          <span>Sort</span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortKey);
              setVisible(PAGE_SIZE);
            }}
            aria-label="Sort catalogue"
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="results-bar">
        <p className="results-meta" role="status">
          Showing <strong>{shown.length}</strong> of <strong>{filtered.length}</strong>{" "}
          {filtered.length === 1 ? "title" : "titles"}
          {activeGenre ? (
            <>
              {" "}
              in <strong>{activeGenre}</strong>
            </>
          ) : null}
        </p>
        {activeGenre ? (
          <button type="button" className="text-link text-link-button" onClick={clearGenreFilter}>
            <CloseIcon size={15} />
            Clear filter
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No titles match that genre."
          message="This shelf has plenty to offer, just not in that corner. Clear the filter to see everything again."
          action={
            <button type="button" className="btn btn-outline" onClick={clearGenreFilter}>
              Clear filter
            </button>
          }
        />
      ) : (
        <>
          <div className="poster-grid">
            {shown.map((item) => (
              <PosterCard key={`${item.mediaType}-${item.id}`} item={item} />
            ))}
          </div>
          <div className="load-more">
            {remaining > 0 ? (
              <button type="button" className="btn btn-accent btn-large" onClick={() => setVisible((value) => value + PAGE_SIZE)}>
                Show {Math.min(PAGE_SIZE, remaining)} more
                <span className="btn-count">{remaining} left</span>
              </button>
            ) : (
              <p className="end-note">That&apos;s the end of this shelf. The rest of the gallery is a click away.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
