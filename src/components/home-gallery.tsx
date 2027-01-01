"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect, useState } from "react";
import type { HomeData } from "@/lib/catalogue";
import { Hero } from "./hero";
import { ArrowRightIcon } from "./icons";
import { PersonalShelves } from "./personal-shelves";
import { ContinueWatching } from "./continue-watching";
import { SurpriseMe } from "./surprise-me";
import { BecauseYouWatched } from "./because-you-watched";
import { PosterRail } from "./poster-rail";
import { HomeSkeleton } from "./skeletons";
import { ErrorState, RetryButton } from "./states";

export function HomeGallery() {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const response = await fetch("/api/cinebox/home", { cache: "no-store" });
        const payload = (await response.json()) as HomeData & { error?: string };
        if (!response.ok || !payload.hero || !payload.copy || !Array.isArray(payload.shelves)) {
          throw new Error(payload.error || "CineBox isn't answering right now. Try again in a moment.");
        }
        if (active) {
          setData(payload);
          setLoading(false);
        }
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "CineBox isn't answering right now. Try again in a moment.");
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [attempt]);

  if (loading && !data) return <HomeSkeleton />;

  if (error || !data) {
    return (
      <div className="container page-pad">
        <ErrorState
          title="The gallery didn't load."
          message={error || "CineBox isn't answering right now. Try again in a moment."}
          action={<RetryButton label="Try again" onClick={() => setAttempt((value) => value + 1)} />}
        />
      </div>
    );
  }

  return (
    <>
      <Hero featured={data.hero.featured} supporting={data.hero.supporting} copy={data.copy} />
      <PersonalShelves />
      <SurpriseMe />
      <ContinueWatching />
      <BecauseYouWatched />
      <div className="home-shelves">
        {data.shelves.map((shelf, index) => (
          <PosterRail key={shelf.id} shelf={shelf} priorityCount={index === 0 ? 2 : 0} />
        ))}
      </div>
      <section className="container shelf-index" aria-labelledby="shelf-index-title">
        <div className="shelf-index-head">
          <p className="eyebrow">Browse by shelf</p>
          <h2 id="shelf-index-title">Pick a shelf.</h2>
        </div>
        <div className="shelf-index-links">
          <Link prefetch={false} href="/movies">
            <span className="shelf-index-num">01</span>
            <span className="shelf-index-name">Movies</span>
            <ArrowRightIcon size={18} />
          </Link>
          <Link prefetch={false} href="/tv">
            <span className="shelf-index-num">02</span>
            <span className="shelf-index-name">Television</span>
            <ArrowRightIcon size={18} />
          </Link>
          <Link prefetch={false} href="/animation">
            <span className="shelf-index-num">03</span>
            <span className="shelf-index-name">Animation</span>
            <ArrowRightIcon size={18} />
          </Link>
        </div>
      </section>
    </>
  );
}
