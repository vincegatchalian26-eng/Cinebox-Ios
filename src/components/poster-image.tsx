"use client";

import { useState } from "react";
import { FilmIcon } from "./icons";

interface PosterImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  loading?: "eager" | "lazy";
  sizes?: string;
}

export function PosterImage({ src, alt, title, className = "", loading = "lazy" }: PosterImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={`poster-fallback ${className}`} role="img" aria-label={alt}>
        <FilmIcon size={26} />
        {title ? <span>{title}</span> : null}
      </span>
    );
  }

  return (
    // Plain img keeps TMDB artwork loading in preview and production without an optimizer round trip.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`poster-img ${className}`}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
