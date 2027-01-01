"use client";

import { useEffect, useRef, useState } from "react";
import type { TitleSummary } from "@/lib/types";

// Hover (or long-press on touch) plays the title's YouTube trailer muted
// inside the poster art. The trailer key is fetched once per title and
// cached for the session.
const trailerCache = new Map<string, string | null>();

async function fetchTrailerKey(mediaType: string, id: number): Promise<string | null> {
  const cacheKey = `${mediaType}:${id}`;
  if (trailerCache.has(cacheKey)) return trailerCache.get(cacheKey) ?? null;
  try {
    const response = await fetch(`/api/cinebox/trailer?mediaType=${mediaType}&id=${id}`, { cache: "no-store" });
    const payload = (await response.json()) as { trailer?: { key?: string } | null };
    const key = payload.trailer?.key || null;
    trailerCache.set(cacheKey, key);
    return key;
  } catch {
    trailerCache.set(cacheKey, null);
    return null;
  }
}

interface TrailerPreviewProps {
  item: TitleSummary;
}

export function TrailerPreview({ item }: TrailerPreviewProps) {
  const [key, setKey] = useState<string | null>(null);
  const [play, setPlay] = useState(false);
  const frame = useRef<HTMLDivElement | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
    };
  }, []);

  const start = () => {
    if (!key) {
      fetchTrailerKey(item.mediaType, item.id).then((fetched) => {
        if (fetched) setKey(fetched);
      });
      return;
    }
    setPlay(true);
  };

  const stop = () => setPlay(false);

  const onPointerEnter = () => {
    if (window.matchMedia("(hover: hover)").matches) start();
  };

  const onTouchStart = () => {
    pressTimer.current = setTimeout(() => start(), 450);
  };

  const onTouchEnd = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  if (!key || !play) {
    return (
      <div
        className="trailer-preview-hit"
        onPointerEnter={onPointerEnter}
        onPointerLeave={stop}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchMove={onTouchEnd}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="trailer-preview" ref={frame} onPointerLeave={stop} onTouchStart={onTouchEnd}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${key}?autoplay=1&mute=1&controls=0&modestbranding=1&playsinline=1&loop=1&playlist=${key}`}
        allow="autoplay; encrypted-media"
        title={`${item.title} trailer preview`}
        tabIndex={-1}
      />
      <button
        type="button"
        className="trailer-preview-close"
        aria-label="Stop trailer preview"
        onClick={stop}
      >
        ✕
      </button>
    </div>
  );
}
