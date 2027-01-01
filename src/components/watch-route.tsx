"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizeMediaType } from "@/lib/media";
import { findProgress } from "@/lib/library";
import type { Details } from "@/lib/types";
import { MissingTitle } from "./missing-title";
import { PageSkeleton } from "./skeletons";
import { ErrorState, RetryButton } from "./states";
import { WatchRoom } from "./watch-room";

interface DetailsResponse {
  item?: Details;
  error?: string;
}

interface ViewState {
  key: string;
  details?: Details;
  error?: string;
  missing?: boolean;
}

function firstNumber(value: string | null): number | null {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function WatchRoute() {
  const searchParams = useSearchParams();
  const rawType = searchParams.get("mediaType");
  const rawId = searchParams.get("id");
  const mediaType = normalizeMediaType(rawType);
  const id = Number(rawId);
  const valid = Boolean(mediaType) && Number.isInteger(id) && id > 0;
  const currentKey = valid && mediaType ? `${mediaType}:${id}` : "missing";
  const [state, setState] = useState<ViewState>({ key: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!valid || !mediaType || id <= 0) {
      setState({ key: "missing", missing: true });
      return;
    }

    let active = true;
    setState({ key: currentKey });

    (async () => {
      try {
        const response = await fetch(`/api/cinebox/details?mediaType=${mediaType}&id=${id}`, { cache: "no-store" });
        const data = (await response.json()) as DetailsResponse;
        if (!active) return;
        if (response.status === 404) {
          setState({ key: currentKey, missing: true });
          return;
        }
        if (!response.ok || !data.item) {
          throw new Error(data.error || "We could not load its details from CineBox right now.");
        }
        setState({ key: currentKey, details: data.item });
        document.title = `Watch ${data.item.title} — CineBox Gallery`;
      } catch (caught) {
        if (!active) return;
        setState({
          key: currentKey,
          error: caught instanceof Error ? caught.message : "We could not load its details from CineBox right now.",
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [attempt, currentKey, id, mediaType, valid]);

  if (state.key !== currentKey) return <PageSkeleton />;

  if (state.missing) return <MissingTitle />;

  if (state.error) {
    return (
      <div className="container page-pad">
        <ErrorState
          title="The player could not find this title."
          message={`${state.error} Refresh to try again.`}
          action={<RetryButton label="Try again" onClick={() => setAttempt((value) => value + 1)} />}
        />
      </div>
    );
  }

  const details = state.details;
  if (!details) return <PageSkeleton />;

  const regularSeasons = details.seasons.filter((season) => season.number > 0);
  const defaultSeason = (regularSeasons[0] || details.seasons[0])?.number ?? 1;

  let season = defaultSeason;
  let episode = 1;
  let startAt = 0;

  if (details.mediaType === "tv") {
    const requestedSeason = firstNumber(searchParams.get("season"));
    if (
      requestedSeason !== null &&
      Number.isInteger(requestedSeason) &&
      requestedSeason >= 0 &&
      details.seasons.some((item) => item.number === requestedSeason)
    ) {
      season = requestedSeason;
    }
    const requestedEpisode = firstNumber(searchParams.get("episode"));
    if (requestedEpisode !== null && Number.isInteger(requestedEpisode) && requestedEpisode > 0) {
      episode = requestedEpisode;
    }
  }

  const requestedTime = firstNumber(searchParams.get("t"));
  if (requestedTime !== null && requestedTime > 5) {
    startAt = requestedTime;
  } else {
    const saved = findProgress(details.mediaType, details.id, details.mediaType === "tv" ? season : 0, details.mediaType === "tv" ? episode : 0);
    if (saved && saved.currentTime > 15 && saved.duration > 0 && saved.currentTime < saved.duration - 30) {
      startAt = saved.currentTime;
    }
  }

  return (
    <WatchRoom
      key={`${details.mediaType}-${details.id}-${season}-${episode}`}
      mediaType={details.mediaType}
      id={details.id}
      title={details.title}
      poster={details.poster}
      overview={details.overview}
      year={details.year}
      rating={details.rating}
      certification={details.certification}
      runtimeMinutes={details.runtimeMinutes}
      imdbId={details.imdbId}
      language={details.language}
      seasons={details.seasons}
      season={season}
      episode={episode}
      startAt={startAt}
    />
  );
}
