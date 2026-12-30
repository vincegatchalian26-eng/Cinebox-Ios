"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizeMediaType } from "@/lib/media";
import type { Details } from "@/lib/types";
import { CastRail } from "./cast-rail";
import { EpisodeRail } from "./episode-rail";
import { MissingTitle } from "./missing-title";
import { PageSkeleton } from "./skeletons";
import { ErrorState, RetryButton } from "./states";
import { TitleHero } from "./title-hero";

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

export function TitleRoute() {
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
        document.title = `${data.item.title} — CineBox Gallery`;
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
          title="This title stepped out of frame."
          message={`${state.error} Try refreshing — the page will usually come straight back.`}
          action={<RetryButton label="Try again" onClick={() => setAttempt((value) => value + 1)} />}
        />
      </div>
    );
  }

  const details = state.details;
  if (!details) return <PageSkeleton />;

  return (
    <>
      <TitleHero details={details} />
      {details.mediaType === "tv" ? (
        <EpisodeRail seriesId={details.id} seriesTitle={details.title} seasons={details.seasons} />
      ) : null}
      <CastRail actors={details.actors} />
    </>
  );
}
