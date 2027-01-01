import { AppLink as Link } from "@/components/app-link";
import { formatRating, titleHref, yearLabel } from "@/lib/media";
import type { TitleSummary } from "@/lib/types";
import { PosterImage } from "./poster-image";
import { TrailerPreview } from "./trailer-preview";

interface PosterCardProps {
  item: TitleSummary;
  priority?: boolean;
  compact?: boolean;
}

export function PosterCard({ item, priority = false, compact = false }: PosterCardProps) {
  const kind = item.mediaType === "movie" ? "Film" : "Series";
  const rating = item.rating > 0 ? `★ ${formatRating(item.rating)}` : "";
  const subline = [yearLabel(item.year), kind, rating].filter(Boolean).join(" · ");

  return (
    <article className={`poster-card${compact ? " is-compact" : ""}`}>
      <Link prefetch={false}
        href={titleHref(item.mediaType, item.id)}
        className="poster-card-link"
        aria-label={`${item.title}${item.year ? ` (${item.year})` : ""} — view title`}
      >
        <div className="poster-card-art">
          <PosterImage
            src={item.poster}
            alt={`${item.title} poster`}
            title={item.title}
            loading={priority ? "eager" : "lazy"}
          />
          <TrailerPreview item={item} />
        </div>
        <div className="poster-card-meta">
          <h3 className="poster-card-title">{item.title}</h3>
          <p className="poster-card-sub">{subline || "CineBox pick"}</p>
        </div>
      </Link>
    </article>
  );
}
