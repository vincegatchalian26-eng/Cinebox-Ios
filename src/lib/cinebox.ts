import { isExcludedCatalogTitle } from "./catalog-policy";
import { imageUrl, normalizeMediaType } from "./media";
import { getTmdbDetails, getTmdbSeason, hasTmdbKey, mergeDetails, searchTmdb } from "./tmdb";
import type { Details, Episode, MediaType, TitleSummary } from "./types";

export const UPSTREAM_BASE = (process.env.CINEBOX_API_BASE || "https://cineboxapp.pages.dev").replace(/\/$/, "");
export const UPSTREAM_ORIGIN = new URL(UPSTREAM_BASE).origin;

interface RawSummary {
  id: number;
  title?: string;
  name?: string;
  type?: string;
  mediaType?: string;
  poster?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  rating?: number;
  release_date?: string;
  year?: string;
  originalLanguage?: string;
  genreIds?: number[];
}

interface RawDetails {
  id?: number;
  tmdbId?: number;
  mediaType?: string;
  title?: string;
  year?: string;
  score?: number;
  certification?: string;
  duration?: number | null;
  categories?: string[];
  desc?: string;
  poster?: string;
  background?: string;
  directors?: string[];
  actors?: Array<{ name?: string; character?: string; profile?: string | null }>;
  seasons?: Array<{ seasonId?: number; seasonName?: string; episodes?: unknown[] }>;
  imdbId?: string;
  originalLanguage?: string;
}

export class UpstreamError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
  }
}

function upstreamUrl(path: string, params?: Record<string, string | number | undefined | null>): string {
  const url = new URL(path.startsWith("/") ? path : `/${path}`, `${UPSTREAM_BASE}/`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export async function upstreamJson<T>(
  path: string,
  params?: Record<string, string | number | undefined | null>,
  options: { revalidate?: number; timeoutMs?: number } = {},
): Promise<T> {
  const url = upstreamUrl(path, params);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "CineBoxRedlineGallery/1.0" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
      ...(options.revalidate
        ? { next: { revalidate: options.revalidate } }
        : { cache: "no-store" as const }),
    });
    if (!response.ok) throw new UpstreamError(`CineBox responded with ${response.status}`, response.status);
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof UpstreamError) throw error;
    throw new UpstreamError(error instanceof Error ? error.message : "CineBox is not reachable");
  }
}

export { normalizeMediaType } from "./media";

export function mapSummary(raw: RawSummary): TitleSummary | null {
  const mediaType = normalizeMediaType(raw.mediaType || raw.type);
  if (!mediaType || !raw.poster || !raw.id) return null;
  const dateYear = raw.release_date ? raw.release_date.slice(0, 4) : "";
  const year = raw.year || dateYear || "";
  const language = raw.originalLanguage || "";
  if (isExcludedCatalogTitle({ language })) return null;
  return {
    id: Number(raw.id),
    mediaType,
    title: raw.title || raw.name || "Untitled",
    poster: imageUrl(raw.poster, "w342"),
    backdrop: raw.backdrop_path ? imageUrl(raw.backdrop_path, "w780") : imageUrl(raw.poster, "w780"),
    overview: raw.overview || "",
    rating: Number(raw.rating) || 0,
    year: year.length === 4 ? year : "",
    genres: Array.isArray(raw.genreIds) ? raw.genreIds : [],
    language,
  };
}

export function mapDetails(mediaType: MediaType, id: number, raw: RawDetails): Details {
  const poster = imageUrl(raw.poster, "w500");
  const backdrop = imageUrl(raw.background, "w1280") || imageUrl(raw.poster, "w1280");
  const seasons = (raw.seasons || [])
    .map((season) => ({
      number: Number(season.seasonId) || 0,
      name: season.seasonName || (Number(season.seasonId) === 0 ? "Specials" : `Season ${season.seasonId}`),
      episodeCount: Array.isArray(season.episodes) ? season.episodes.length : 0,
    }))
    .sort((a, b) => a.number - b.number);

  return {
    id: Number(raw.tmdbId || raw.id || id),
    mediaType,
    title: raw.title || "Untitled",
    year: raw.year || "",
    rating: Number(raw.score) || 0,
    certification: raw.certification || "",
    runtimeMinutes: typeof raw.duration === "number" && raw.duration > 0 ? raw.duration : null,
    genres: Array.isArray(raw.categories) ? raw.categories.filter(Boolean) : [],
    overview: raw.desc || "",
    poster,
    backdrop,
    directors: Array.isArray(raw.directors) ? raw.directors.filter(Boolean) : [],
    actors: (raw.actors || [])
      .filter((actor) => actor.name)
      .slice(0, 14)
      .map((actor) => ({
        name: actor.name || "",
        character: actor.character || "",
        profile: imageUrl(actor.profile, "w185"),
      })),
    seasons,
    imdbId: raw.imdbId || "",
    language: raw.originalLanguage || "",
  };
}

export async function searchUpstream(query: string): Promise<TitleSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const items: TitleSummary[] = [];
  let upstreamFailed = false;
  try {
    const raw = await upstreamJson<RawSummary[]>("/api/search", { q: trimmed }, { revalidate: 300 });
    if (Array.isArray(raw)) {
      const seen = new Set<string>();
      for (const entry of raw) {
        const mapped = mapSummary(entry);
        if (!mapped) continue;
        const key = `${mapped.mediaType}:${mapped.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        items.push(mapped);
      }
    }
  } catch (error) {
    upstreamFailed = true;
    if (!hasTmdbKey()) throw error;
  }

  if (items.length === 0 && hasTmdbKey()) {
    try {
      const fallback = await searchTmdb(trimmed);
      if (fallback.length > 0) return fallback;
    } catch (error) {
      if (upstreamFailed) throw error;
    }
  }
  return items;
}

export async function getDetailsUpstream(mediaType: MediaType, id: number): Promise<Details> {
  const tmdbPromise = hasTmdbKey()
    ? getTmdbDetails(mediaType, id).catch(() => null)
    : Promise.resolve(null);

  let primary: Details | null = null;
  let upstreamError: unknown = null;
  try {
    const raw = await upstreamJson<RawDetails>("/api/details", { tmdbId: id, mediaType }, { timeoutMs: 15000 });
    if (raw && raw.title) primary = mapDetails(mediaType, id, raw);
  } catch (error) {
    upstreamError = error;
  }

  const fallback = await tmdbPromise;
  const details = primary && fallback ? mergeDetails(primary, fallback) : primary ?? fallback;
  if (details && isExcludedCatalogTitle(details)) {
    throw new UpstreamError("This title is not available in your catalog.", 404);
  }
  if (details) return details;
  if (upstreamError instanceof UpstreamError) throw upstreamError;
  throw new UpstreamError(upstreamError instanceof Error ? upstreamError.message : "No details are available for this title", 502);
}

export async function getSeasonUpstream(id: number, season: number): Promise<Episode[]> {
  let episodes: Episode[] = [];
  let upstreamError: unknown = null;
  let upstreamFailed = false;
  try {
    const raw = await upstreamJson<{ episodes?: Array<{ episodeId?: number; episodeName?: string }> }>(
      "/api/season",
      { tmdbId: id, season },
      { timeoutMs: 15000 },
    );
    if (Array.isArray(raw?.episodes)) {
      episodes = raw.episodes
        .filter((episode) => episode && episode.episodeId !== undefined)
        .map((episode) => ({
          id: Number(episode.episodeId),
          name: episode.episodeName || `Episode ${episode.episodeId}`,
        }));
    }
  } catch (error) {
    upstreamFailed = true;
    upstreamError = error;
  }

  if (hasTmdbKey()) {
    try {
      const fallback = await getTmdbSeason(id, season);
      if (episodes.length === 0) {
        if (fallback.length > 0) return fallback;
      } else if (fallback.length > 0) {
        const byNumber = new Map(fallback.map((episode) => [episode.id, episode]));
        episodes = episodes.map((episode) => {
          const meta = byNumber.get(episode.id);
          if (!meta) return episode;
          return {
            ...episode,
            overview: meta.overview,
            still: meta.still,
            airDate: meta.airDate,
            runtimeMinutes: meta.runtimeMinutes,
          };
        });
      }
    } catch (error) {
      if (upstreamFailed && !upstreamError) upstreamError = error;
    }
  }

  if (upstreamFailed && episodes.length === 0) {
    throw upstreamError instanceof Error ? upstreamError : new UpstreamError("The episode list could not be loaded");
  }
  return episodes;
}
