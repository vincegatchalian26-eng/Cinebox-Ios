import { AppLink as Link } from "@/components/app-link";
import { formatRating, genreNames, titleHref, yearLabel } from "@/lib/media";
import type { SiteCopy } from "@/lib/site-copy";
import type { TitleSummary } from "@/lib/types";
import { ArrowRightIcon } from "./icons";
import { PosterImage } from "./poster-image";

interface HeroProps {
  featured: TitleSummary;
  supporting: TitleSummary[];
  copy: SiteCopy;
}

export function Hero({ featured, supporting, copy }: HeroProps) {
  const extras = supporting
    .filter((item) => !(item.mediaType === featured.mediaType && item.id === featured.id))
    .slice(0, 3);
  const featuredMeta = [
    featured.year,
    featured.mediaType === "movie" ? "Film" : "Series",
    featured.rating > 0 ? `${formatRating(featured.rating)} rating` : "",
    genreNames(featured.genres, 1)[0] || "",
  ].filter(Boolean);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container">
        <div className="hero-bar">
          <ul className="hero-shelf-list" aria-label="Galleries on CineBox">
            <li>
              <Link prefetch={false} href="/movies">Movies</Link>
            </li>
            <li>
              <Link prefetch={false} href="/tv">Television</Link>
            </li>
            <li>
              <Link prefetch={false} href="/animation">Animation</Link>
            </li>
          </ul>
        </div>

        <div className="hero-grid">
          <div className="hero-copy">
            <h1 id="hero-title" className="hero-title">
              {copy.headline[0]}
              <span>{copy.headline[1]}</span>
            </h1>
            <div className="hero-actions">
              <Link prefetch={false} href="/catalogue" className="btn btn-accent btn-large">
                Browse the gallery
                <ArrowRightIcon size={18} />
              </Link>
            </div>
          </div>

          <div className="hero-featured">
            <Link prefetch={false}
              href={titleHref(featured.mediaType, featured.id)}
              className="hero-featured-poster"
              aria-label={`Featured: ${featured.title}. View title.`}
            >
              <PosterImage src={featured.poster} alt={`${featured.title} poster`} title={featured.title} loading="eager" />
            </Link>
            <div className="hero-featured-info">
              <p className="hero-featured-kicker">On the wall now</p>
              <h2>{featured.title}</h2>
              <p className="hero-featured-meta">{featuredMeta.join(" · ")}</p>
              <p className="hero-featured-line">
                {featured.overview || "A hand-picked title from today's gallery."}
              </p>
              <Link prefetch={false} href={titleHref(featured.mediaType, featured.id)} className="text-link">
                Open title
                <ArrowRightIcon size={16} />
              </Link>
            </div>
          </div>
        </div>

        {extras.length > 0 ? (
          <div className="hero-also" aria-label="Also featured">
            <p className="hero-also-label">Also featured</p>
            <div className="hero-also-list">
              {extras.map((item, index) => (
                <Link prefetch={false}
                  key={`${item.mediaType}-${item.id}`}
                  href={titleHref(item.mediaType, item.id)}
                  className="hero-also-item"
                  aria-label={`${item.title}. View title.`}
                >
                  <span className="hero-also-index">{String(index + 2).padStart(2, "0")}</span>
                  <span className="hero-also-thumb">
                    <PosterImage src={item.poster} alt="" title={item.title} loading="eager" />
                  </span>
                  <span className="hero-also-copy">
                    <strong>{item.title}</strong>
                    <small>
                      {[yearLabel(item.year), item.mediaType === "movie" ? "Film" : "Series"].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
