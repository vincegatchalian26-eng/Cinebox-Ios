import { AppLink as Link } from "@/components/app-link";
import { formatRating, formatRuntime } from "@/lib/media";
import type { Details } from "@/lib/types";
import { StarIcon } from "./icons";
import { PosterImage } from "./poster-image";
import { TitleActions } from "./title-actions";

export function TitleHero({ details }: { details: Details }) {
  const isTv = details.mediaType === "tv";
  const typeLabel = isTv ? "Series" : "Film";
  const browseHref = isTv ? "/tv" : "/movies";
  const safeBackdrop = details.backdrop.replace(/"/g, "%22");

  return (
    <section className="title-hero" aria-labelledby="title-heading">
      <div
        className="title-backdrop"
        aria-hidden="true"
        style={details.backdrop ? { backgroundImage: `url("${safeBackdrop}")` } : undefined}
      />
      <div className="title-backdrop-fade" aria-hidden="true" />
      <div className="container title-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link prefetch={false} href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link prefetch={false} href={browseHref}>{isTv ? "TV" : "Movies"}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{details.title}</span>
        </nav>

        <div className="title-hero-grid">
          <div className="title-poster">
            <PosterImage src={details.poster} alt={`${details.title} poster`} title={details.title} loading="eager" />
          </div>

          <div className="title-head">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {typeLabel} · CineBox gallery
            </p>
            <h1 id="title-heading">{details.title}</h1>
            <ul className="title-facts" aria-label="Title facts">
              {details.rating > 0 ? (
                <li className="fact-rating">
                  <StarIcon size={15} />
                  <span className="sr-only">Rating </span>
                  {formatRating(details.rating)}
                </li>
              ) : null}
              {details.year ? <li>{details.year}</li> : null}
              {details.certification ? <li className="fact-cert">{details.certification}</li> : null}
              {isTv && details.seasons.length > 0 ? (
                <li>
                  {details.seasons.filter((season) => season.number > 0).length || details.seasons.length}{" "}
                  {details.seasons.filter((season) => season.number > 0).length === 1 ? "season" : "seasons"}
                </li>
              ) : null}
              {!isTv && details.runtimeMinutes ? <li>{formatRuntime(details.runtimeMinutes)}</li> : null}
            </ul>
            {details.genres.length > 0 ? (
              <ul className="genre-row" aria-label="Genres">
                {details.genres.slice(0, 6).map((genre) => (
                  <li key={genre}>{genre}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="title-body">
            <p className="title-overview">{details.overview || "CineBox has no synopsis for this title yet."}</p>
            <TitleActions details={details} />
            {details.directors.length > 0 ? (
              <p className="title-credit">
                <span>Directed by</span> {details.directors.slice(0, 4).join(", ")}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
