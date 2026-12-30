"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LIBRARY_EVENT, readProgress } from "@/lib/library";
import { formatClock, resumeHref, watchHref } from "@/lib/media";
import type { Episode, ProgressEntry, SeasonRef } from "@/lib/types";
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon } from "./icons";
import { RetryButton } from "./states";

interface EpisodeRailProps {
  seriesId: number;
  seriesTitle: string;
  seasons: SeasonRef[];
}

interface SeasonResponse {
  episodes?: Episode[];
  error?: string;
}

export function EpisodeRail({ seriesId, seriesTitle, seasons }: EpisodeRailProps) {
  const seasonTabs = useMemo<SeasonRef[]>(
    () => (seasons.length > 0 ? seasons : [{ number: 1, name: "Season 1", episodeCount: 0 }]),
    [seasons],
  );
  const initialSeason = useMemo(() => {
    const firstRegular = seasonTabs.find((season) => season.number > 0) || seasonTabs[0];
    return firstRegular.number;
  }, [seasonTabs]);

  const [selectedSeason, setSelectedSeason] = useState(initialSeason);
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [progressEntries, setProgressEntries] = useState<ProgressEntry[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const didResumeCheck = useRef(false);

  useEffect(() => {
    const sync = () => setProgressEntries(readProgress());
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (didResumeCheck.current) return;
    didResumeCheck.current = true;
    const latest = readProgress()
      .filter((entry) => entry.mediaType === "tv" && entry.id === seriesId)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (latest && seasonTabs.some((season) => season.number === latest.season)) {
      setSelectedSeason(latest.season);
    }
  }, [seriesId, seasonTabs]);

  useEffect(() => {
    let active = true;
    setEpisodes(null);
    setError(null);

    (async () => {
      try {
        const response = await fetch(`/api/cinebox/season?id=${seriesId}&season=${selectedSeason}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as SeasonResponse;
        if (!active) return;
        if (!response.ok || !Array.isArray(data.episodes)) {
          throw new Error(data.error || "The episode list could not be loaded.");
        }
        setEpisodes(data.episodes);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "The episode list could not be loaded.");
      }
    })();

    return () => {
      active = false;
    };
  }, [seriesId, selectedSeason, retryToken]);

  const progressByEpisode = useMemo(() => {
    const map = new Map<number, ProgressEntry>();
    for (const entry of progressEntries) {
      if (entry.mediaType === "tv" && entry.id === seriesId && entry.season === selectedSeason) {
        const existing = map.get(entry.episode);
        if (!existing || entry.updatedAt > existing.updatedAt) map.set(entry.episode, entry);
      }
    }
    return map;
  }, [progressEntries, seriesId, selectedSeason]);

  const scrollRail = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ left: direction * Math.max(240, scroller.clientWidth * 0.75), behavior: reduced ? "auto" : "smooth" });
  };

  const seasonLabel = seasonTabs.find((season) => season.number === selectedSeason)?.name || `Season ${selectedSeason}`;

  return (
    <section className="episode-section" id="episodes" aria-labelledby="episodes-title">
      <div className="container">
        <div className="episode-heading">
          <div className="rail-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {seriesTitle}
            </p>
            <h2 id="episodes-title">Episodes</h2>
            <p>Choose a season, then pick up a chapter. Every card leads straight into the player.</p>
          </div>
          <div className="rail-arrows episode-arrows">
            <button type="button" className="icon-button" aria-label="Scroll episodes left" onClick={() => scrollRail(-1)}>
              <ChevronLeftIcon size={20} />
            </button>
            <button type="button" className="icon-button" aria-label="Scroll episodes right" onClick={() => scrollRail(1)}>
              <ChevronRightIcon size={20} />
            </button>
          </div>
        </div>

        <div className="season-tabs no-scrollbar" role="group" aria-label="Choose a season">
          {seasonTabs.map((season) => {
            const active = season.number === selectedSeason;
            return (
              <button
                key={season.number}
                type="button"
                className={`season-tab${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => setSelectedSeason(season.number)}
              >
                {season.name}
                {season.episodeCount > 0 ? <span>{season.episodeCount}</span> : null}
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="episode-error" role="alert">
            <div>
              <strong>Episodes for {seasonLabel} did not load.</strong>
              <p>{error}</p>
            </div>
            <RetryButton onClick={() => setRetryToken((token) => token + 1)} />
          </div>
        ) : null}

        {!error && episodes === null ? (
          <div className="episode-rail no-scrollbar" aria-busy="true" aria-label={`Loading ${seasonLabel} episodes`}>
            {Array.from({ length: 5 }, (_, index) => (
              <div className="episode-card episode-card-skeleton" key={index} aria-hidden="true">
                <div className="skeleton skeleton-line" style={{ width: "36%", height: 16 }} />
                <div className="skeleton skeleton-line" style={{ width: "82%", height: 22, marginTop: 28 }} />
                <div className="skeleton skeleton-line" style={{ width: "52%", height: 14, marginTop: "auto" }} />
              </div>
            ))}
          </div>
        ) : null}

        {!error && episodes !== null && episodes.length === 0 ? (
          <div className="episode-empty">
            <strong>No episodes are listed for {seasonLabel} yet.</strong>
            <p>Try another season from the tabs above.</p>
          </div>
        ) : null}

        {!error && episodes !== null && episodes.length > 0 ? (
          <div className="episode-rail no-scrollbar" ref={scrollerRef} role="region" aria-label={`${seasonLabel} episodes`} tabIndex={0}>
            {episodes.map((episode) => {
              const progress = progressByEpisode.get(episode.id);
              const percent = progress ? Math.min(100, Math.max(0, (progress.currentTime / progress.duration) * 100)) : 0;
              const episodeNumber = String(episode.id).padStart(2, "0");
              return (
                <article className={`episode-card${progress ? " has-progress" : ""}`} key={episode.id}>
                  <a
                    href={progress ? resumeHref(progress) : watchHref("tv", seriesId, selectedSeason, episode.id)}
                    className="episode-link"
                    aria-label={`Play ${seasonLabel} episode ${episode.id}: ${episode.name}`}
                  >
                    <div className="episode-top">
                      <span className="episode-number">E{episodeNumber}</span>
                      <span className="episode-play" aria-hidden="true">
                        <PlayIcon size={14} />
                      </span>
                    </div>
                    <h3>{episode.name}</h3>
                    {progress ? (
                      <div className="episode-progress">
                        <div className="episode-progress-track" aria-hidden="true">
                          <span style={{ width: `${percent}%` }} />
                        </div>
                        <span>Resume at {formatClock(progress.currentTime)}</span>
                      </div>
                    ) : (
                      <p className="episode-cta">Play episode</p>
                    )}
                  </a>
                </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
