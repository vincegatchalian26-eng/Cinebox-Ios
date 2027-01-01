import type { MediaType, ProgressEntry, TitleSummary } from "./types";

export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

const GENRE_NAMES: Record<number, string> = {
  12: "Adventure",
  14: "Fantasy",
  16: "Animation",
  18: "Drama",
  27: "Horror",
  28: "Action",
  35: "Comedy",
  36: "History",
  37: "Western",
  53: "Thriller",
  80: "Crime",
  99: "Documentary",
  878: "Science Fiction",
  9648: "Mystery",
  10402: "Music",
  10749: "Romance",
  10751: "Family",
  10752: "War",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

export function isUpcomingYear(year: string): boolean {
  const value = Number(year);
  return Number.isFinite(value) && year.length === 4 && value >= new Date().getFullYear();
}

export function yearLabel(year: string): string {
  return isUpcomingYear(year) ? "Upcoming" : year;
}

export function genreName(id: number): string {
  return GENRE_NAMES[id] ?? "More";
}

export function genreNames(ids: number[], limit = 3): string[] {
  return ids.map(genreName).filter((name) => name !== "More").slice(0, limit);
}

export function imageUrl(path: string | null | undefined, size = "w342"): string {
  if (!path) return "";
  if (path.startsWith("/api/cinebox/image?")) return path;
  let clean = path;
  if (/^https?:\/\//i.test(path)) {
    const match = path.match(/\/t\/p\/(w185|w342|w500|w780|w1280|original)\/([^/?#]+)/i);
    if (!match) return path;
    clean = match[2];
  } else {
    clean = path.replace(/^\/img\/(w185|w342|w500|w780|w1280|original)\//, "").replace(/^\//, "");
  }
  if (!/^[A-Za-z0-9._-]+$/.test(clean)) return "";
  return `/api/cinebox/image?size=${size}&file=${encodeURIComponent(clean)}`;
}

export function formatRating(rating: number): string {
  if (!Number.isFinite(rating) || rating <= 0) return "NR";
  return rating.toFixed(1);
}

export function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function normalizeMediaType(value: string | undefined | null): MediaType | null {
  const lower = (value || "").toLowerCase();
  if (lower === "movie" || lower === "movies" || lower === "film") return "movie";
  if (lower === "tv" || lower === "show" || lower === "shows" || lower === "series") return "tv";
  return null;
}

export function titleHref(mediaType: MediaType, id: number): string {
  return `/title?mediaType=${mediaType}&id=${id}`;
}

export function watchHref(mediaType: MediaType, id: number, season?: number, episode?: number): string {
  const params = new URLSearchParams({ mediaType, id: String(id) });
  if (mediaType === "tv") {
    params.set("season", String(season ?? 1));
    params.set("episode", String(episode ?? 1));
  }
  return `/watch?${params.toString()}`;
}

export function progressKey(entry: Pick<ProgressEntry, "mediaType" | "id" | "season" | "episode">): string {
  return `${entry.mediaType}:${entry.id}:${entry.mediaType === "tv" ? entry.season : 0}:${entry.mediaType === "tv" ? entry.episode : 0}`;
}

export function resumeHref(entry: ProgressEntry): string {
  const base = watchHref(entry.mediaType, entry.id, entry.season, entry.episode);
  return `${base}${base.includes("?") ? "&" : "?"}t=${Math.max(0, Math.floor(entry.currentTime))}`;
}

export function toSummary(mediaType: MediaType, id: number, partial: Partial<TitleSummary>): TitleSummary {
  return {
    id,
    mediaType,
    title: partial.title || "Untitled",
    poster: partial.poster || "",
    backdrop: partial.backdrop || "",
    overview: partial.overview || "",
    rating: partial.rating || 0,
    year: partial.year || "",
    genres: partial.genres || [],
    language: partial.language || "",
  };
}
