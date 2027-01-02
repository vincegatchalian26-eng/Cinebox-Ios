"use client";

import { AppLink as Link } from "@/components/app-link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SHELF_GENRES, genreById, titlesForGenre, type ShelfGenre } from "@/lib/genres";
import { imageUrl } from "@/lib/media";
import {
  GENRE_SHELF_EVENT,
  getShelfState,
  openShelfPicker,
  shelfReady,
  type LocalProfile,
} from "@/lib/profile";
import type { Shelf, TitleSummary } from "@/lib/types";
import { BecauseYouWatched } from "./because-you-watched";
import { ContinueWatching } from "./continue-watching";
import { GenreOnboarding } from "./genre-onboarding";
import { ArrowRightIcon } from "./icons";
import { PosterImage } from "./poster-image";
import { PosterRail } from "./poster-rail";
import { EmptyState, ErrorState, RetryButton } from "./states";

interface CatalogueResponse {
  items?: TitleSummary[];
  error?: string;
}

function HomeShelfSkeleton() {
  return (
    <div className="shelf-home-skeleton" aria-busy="true" aria-label="Loading your shelves">
      <div className="container shelf-hero-inner">
        <div className="shelf-hero-copy">
          <div className="skeleton skeleton-line is-short" />
          <div className="skeleton skeleton-line is-title" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line is-medium" />
        </div>
        <div className="shelf-hero-side">
          <div className="skeleton skeleton-line is-short" />
          <div className="shelf-skeleton-chips" aria-hidden="true">
            <span className="skeleton skeleton-pill" />
            <span className="skeleton skeleton-pill" />
            <span className="skeleton skeleton-pill" />
          </div>
        </div>
      </div>
      {[0, 1].map((row) => (
        <section className="rail-section" key={row} aria-hidden="true">
          <div className="container rail-heading">
            <div className="rail-copy">
              <div className="skeleton skeleton-line is-medium" />
              <div className="skeleton skeleton-line is-short" />
            </div>
          </div>
          <div className="container rail-viewport">
            <div className="poster-rail">
              {Array.from({ length: 6 }, (_, index) => (
                <div className="poster-card" key={index}>
                  <div className="skeleton poster-skeleton" />
                  <div className="skeleton skeleton-line is-medium" />
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

export function HomeGallery() {
  const [catalogue, setCatalogue] = useState<TitleSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [genres, setGenres] = useState<string[]>([]);
  const [stateReady, setStateReady] = useState(false);

  const syncShelves = useCallback(() => {
    const state = getShelfState();
    setProfile(state.profile);
    setGenres(state.genres);
    setStateReady(true);
  }, []);

  useEffect(() => {
    syncShelves();
    window.addEventListener(GENRE_SHELF_EVENT, syncShelves);
    window.addEventListener("storage", syncShelves);
    return () => {
      window.removeEventListener(GENRE_SHELF_EVENT, syncShelves);
      window.removeEventListener("storage", syncShelves);
    };
  }, [syncShelves]);

  useEffect(() => {
    let active = true;
    setError(null);
    setCatalogue(null);

    (async () => {
      try {
        const response = await fetch("/api/cinebox/catalogue?kind=all", { cache: "no-store" });
        const data = (await response.json()) as CatalogueResponse;
        if (!active) return;
        if (!response.ok || !Array.isArray(data.items)) {
          throw new Error(data.error || "The catalogue is not answering right now. Try again in a moment.");
        }
        setCatalogue(data.items);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "Your shelves could not be loaded.");
      }
    })();

    return () => {
      active = false;
    };
  }, [reloadToken]);

  const shelfGenres = useMemo(
    () => genres.map((id) => genreById(id)).filter((genre): genre is ShelfGenre => Boolean(genre)),
    [genres],
  );

  const shelves = useMemo<Shelf[]>(() => {
    if (!catalogue) return [];
    return shelfGenres
      .map((genre) => ({
        id: `shelf-${genre.id}`,
        title: `Because you like ${genre.name}`,
        description: genre.blurb,
        href: `/catalogue?genre=${encodeURIComponent(genre.name)}`,
        items: titlesForGenre(catalogue, genre).slice(0, 12),
      }))
      .filter((shelf) => shelf.items.length > 0);
  }, [catalogue, shelfGenres]);

  const jumpToShelf = (genreId: string) => {
    const target = document.getElementById(`shelf-${genreId}`);
    if (!target) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const ready = stateReady && shelfReady({ onboarded: true, profile, genres });
  const hasCatalogue = Boolean(catalogue && catalogue.length > 0);
  const showShelfContent = !error && catalogue !== null && hasCatalogue;

  return (
    <>
      <GenreOnboarding catalogue={catalogue} onChanged={syncShelves} />

      <div className="shelf-home-main">
        {error ? (
          <section className="container shelf-home-state" aria-label="Your shelves">
            <ErrorState
              title="Your shelves would not load."
              message={error}
              action={<RetryButton onClick={() => setReloadToken((token) => token + 1)} />}
            />
          </section>
        ) : catalogue === null ? (
          <HomeShelfSkeleton />
        ) : !hasCatalogue ? (
          <section className="container shelf-home-state" aria-label="Your shelves">
            <EmptyState
              title="Nothing is hanging on your shelves yet."
              message="CineBox did not return any titles right now. Try again shortly and your shelves will fill in."
              action={<RetryButton onClick={() => setReloadToken((token) => token + 1)} />}
            />
          </section>
        ) : !ready ? (
          <section className="container shelf-home-state" aria-label="Your shelves">
            <div className="shelf-empty-pick">
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                CineBox
              </p>
              <h1>Pick your shelves.</h1>
              <p>Choose at least three genres you actually watch and CineBox will build your poster wall from them.</p>
              <button type="button" className="btn btn-accent" onClick={openShelfPicker}>
                Choose genres
              </button>
            </div>
          </section>
        ) : showShelfContent ? (
          <>
            <section className="shelf-hero" aria-labelledby="shelf-home-title">
              <div className="container shelf-hero-inner">
                <div className="shelf-hero-copy">
                  <p className="eyebrow">
                    <span className="eyebrow-dot" aria-hidden="true" />
                    {profile ? `Welcome back, ${profile.name}` : "Picked for you"}
                  </p>
                  <h1 id="shelf-home-title">
                    Your <span>shelves.</span>
                  </h1>
                  <p className="shelf-hero-lede">
                    Poster shelves built from the genres you picked. Change your mind and the wall rearranges itself.
                  </p>
                </div>

                <div className="shelf-hero-side" aria-label="Your genre picks">
                  <div className="shelf-hero-side-head">
                    <span className="shelf-hero-side-label">Your picks</span>
                    <span className="shelf-hero-side-count">
                      {shelfGenres.length} {shelfGenres.length === 1 ? "shelf" : "shelves"}
                    </span>
                  </div>
                  <div className="shelf-chip-row">
                    {shelfGenres.map((genre) => (
                      <button
                        key={genre.id}
                        type="button"
                        className="shelf-chip"
                        onClick={() => jumpToShelf(genre.id)}
                      >
                        {genre.name}
                      </button>
                    ))}
                  </div>
                  <div className="shelf-hero-side-foot">
                    <button type="button" className="shelf-edit-button" onClick={openShelfPicker}>
                      Edit genres
                    </button>
                    <p className="shelf-hero-note">
                      {profile ? `Signed in on this device as ${profile.email}` : "Guest shelves saved on this device"}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <div className="container shelf-at-a-glance" aria-hidden="true">
              {shelfGenres.slice(0, 3).map((genre) => {
                const heroItem = titlesForGenre(catalogue ?? [], genre)[0];
                if (!heroItem) return null;
                return (
                  <span className="shelf-glance-card" key={genre.id}>
                    <span className="shelf-glance-art">
                      <PosterImage src={imageUrl(heroItem.poster, "w342")} alt="" />
                    </span>
                    <span className="shelf-glance-copy">
                      <span className="shelf-glance-eyebrow">Shelf {String(shelfGenres.indexOf(genre) + 1).padStart(2, "0")}</span>
                      <span className="shelf-glance-name">{genre.name}</span>
                    </span>
                  </span>
                );
              })}
            </div>

            <div className="shelf-home">
              {shelves.length > 0 ? (
                shelves.map((shelf, index) => <PosterRail key={shelf.id} shelf={shelf} priorityCount={index === 0 ? 3 : 0} />)
              ) : (
                <section className="container shelf-home-state" aria-label="Your shelves">
                  <EmptyState
                    title="No matches on these shelves yet."
                    message="The catalogue does not have titles for your picked genres right now. Edit your genres or try again shortly."
                    action={
                      <button type="button" className="btn btn-accent" onClick={openShelfPicker}>
                        Edit genres
                      </button>
                    }
                  />
                </section>
              )}

              <ContinueWatching />
              <BecauseYouWatched />

              <section className="container shelf-outro" aria-labelledby="shelf-outro-title">
                <div className="shelf-outro-copy">
                  <p className="eyebrow">
                    <span className="eyebrow-dot" aria-hidden="true" />
                    Keep browsing
                  </p>
                  <h2 id="shelf-outro-title">Not sure what mood you are in?</h2>
                  <p>
                    Open the full catalogue to browse every film, series and animation on CineBox, or search for a title
                    by name.
                  </p>
                </div>
                <Link prefetch={false} href="/catalogue" className="btn btn-accent shelf-outro-cta">
                  Browse the full catalog
                  <ArrowRightIcon size={18} />
                </Link>
              </section>

              <p className="container shelf-home-footnote">
                {SHELF_GENRES.length} genres to choose from. Your picks live on this device and can be changed any time.
              </p>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
