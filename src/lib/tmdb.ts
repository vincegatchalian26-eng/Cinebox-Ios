import { isExcludedCatalogTitle } from "./catalog-policy";
import { imageUrl } from "./media";
import type { Details, Episode, GenreOption, MediaType, PersonDetails, PersonSummary, TitleSummary } from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "TmdbError";
    this.status = status;
  }
}

export function hasTmdbKey(): boolean {
  return Boolean(process.env.TMDB_API_KEY?.trim());
}

async function tmdbJson<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
  options: { revalidate?: number; timeoutMs?: number } = {},
): Promise<T> {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) throw new TmdbError("TMDB is not configured", 503);

  const url = new URL(`${TMDB_BASE}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(name, String(value));
  }
  url.searchParams.set("api_key", key);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
      next: { revalidate: options.revalidate ?? 3600 },
    });
    if (!response.ok) throw new TmdbError(`TMDB responded with ${response.status}`, response.status);
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof TmdbError) throw error;
    throw new TmdbError(error instanceof Error ? error.message : "TMDB is not reachable");
  }
}

interface RawSummary {
  id?: number;
  media_type?: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  original_language?: string;
  origin_country?: string[];
  genre_ids?: number[];
  popularity?: number;
}

interface RawDetails extends RawSummary {
  genres?: Array<{ id?: number; name?: string }>;
  runtime?: number | null;
  episode_run_time?: number[];
  credits?: {
    cast?: Array<{ name?: string; character?: string; profile_path?: string | null }>;
    crew?: Array<{ name?: string; job?: string }>;
  };
  created_by?: Array<{ name?: string }>;
  seasons?: Array<{ season_number?: number; name?: string; episode_count?: number }>;
  release_dates?: {
    results?: Array<{ iso_3166_1?: string; release_dates?: Array<{ certification?: string }> }>;
  };
  content_ratings?: { results?: Array<{ iso_3166_1?: string; rating?: string }> };
  external_ids?: { imdb_id?: string | null };
  imdb_id?: string | null;
  production_countries?: Array<{ iso_3166_1?: string }>;
}

function resolveMediaType(raw: RawSummary, fallback?: MediaType): MediaType | null {
  const type = (raw.media_type || "").toLowerCase();
  if (type === "movie" || type === "tv") return type;
  return fallback ?? null;
}

export function mapTmdbSummary(raw: RawSummary, fallback?: MediaType): TitleSummary | null {
  const mediaType = resolveMediaType(raw, fallback);
  if (!mediaType || !raw.id || !raw.poster_path) return null;
  const date = raw.release_date || raw.first_air_date || "";
  const year = date.slice(0, 4);
  if (isExcludedCatalogTitle({ language: raw.original_language, originCountries: raw.origin_country })) return null;
  return {
    id: Number(raw.id),
    mediaType,
    title: raw.title || raw.name || "Untitled",
    poster: imageUrl(raw.poster_path, "w342"),
    backdrop: imageUrl(raw.backdrop_path || raw.poster_path, "w780"),
    overview: raw.overview || "",
    rating: Number(raw.vote_average) || 0,
    year: year.length === 4 ? year : "",
    genres: Array.isArray(raw.genre_ids) ? raw.genre_ids : [],
    language: raw.original_language || "",
    popularity: Number(raw.popularity) || 0,
  };
}

function pickCertification(mediaType: MediaType, raw: RawDetails): string {
  if (mediaType === "movie") {
    const regions = raw.release_dates?.results || [];
    const ordered = [
      ...regions.filter((region) => region.iso_3166_1 === "US"),
      ...regions.filter((region) => region.iso_3166_1 !== "US"),
    ];
    for (const region of ordered) {
      const cert = (region.release_dates || []).map((entry) => entry.certification?.trim() || "").find(Boolean);
      if (cert) return cert;
    }
    return "";
  }
  const ratings = raw.content_ratings?.results || [];
  return (
    ratings.find((entry) => entry.iso_3166_1 === "US" && entry.rating)?.rating ||
    ratings.find((entry) => entry.rating)?.rating ||
    ""
  );
}

export function mapTmdbDetails(mediaType: MediaType, id: number, raw: RawDetails): Details {
  const year = (raw.release_date || raw.first_air_date || "").slice(0, 4);
  const crewDirectors = (raw.credits?.crew || [])
    .filter((member) => member.job === "Director" && member.name)
    .map((member) => member.name as string);
  const creators = (raw.created_by || []).map((person) => person.name).filter((name): name is string => Boolean(name));
  const runtime = mediaType === "movie" ? raw.runtime : raw.episode_run_time?.[0];
  return {
    id: Number(raw.id || id),
    mediaType,
    title: raw.title || raw.name || "Untitled",
    year: year.length === 4 ? year : "",
    rating: Number(raw.vote_average) || 0,
    certification: pickCertification(mediaType, raw),
    runtimeMinutes: typeof runtime === "number" && runtime > 0 ? runtime : null,
    genres: (raw.genres || []).map((genre) => genre.name).filter((name): name is string => Boolean(name)),
    overview: raw.overview || "",
    poster: imageUrl(raw.poster_path, "w500"),
    backdrop: imageUrl(raw.backdrop_path || raw.poster_path, "w1280"),
    directors: (crewDirectors.length > 0 ? crewDirectors : creators).slice(0, 4),
    actors: (raw.credits?.cast || [])
      .filter((actor) => actor.name)
      .slice(0, 14)
      .map((actor) => ({
        name: actor.name || "",
        character: actor.character || "",
        profile: imageUrl(actor.profile_path, "w185"),
      })),
    seasons: (raw.seasons || [])
      .filter((season) => Number.isInteger(season.season_number))
      .map((season) => ({
        number: Number(season.season_number),
        name: season.name || (Number(season.season_number) === 0 ? "Specials" : `Season ${season.season_number}`),
        episodeCount: Number(season.episode_count) || 0,
      }))
      .sort((a, b) => a.number - b.number),
    imdbId: raw.external_ids?.imdb_id || raw.imdb_id || "",
    language: raw.original_language || "",
  };
}

export function mergeDetails(primary: Details, fallback: Details): Details {
  const seasons = primary.seasons.map((season) => {
    const alt = fallback.seasons.find((item) => item.number === season.number);
    return {
      ...season,
      episodeCount: season.episodeCount || alt?.episodeCount || 0,
    };
  });
  for (const alt of fallback.seasons) {
    if (!seasons.some((season) => season.number === alt.number)) seasons.push(alt);
  }
  seasons.sort((a, b) => a.number - b.number);

  return {
    id: primary.id || fallback.id,
    mediaType: primary.mediaType,
    title: primary.title && primary.title !== "Untitled" ? primary.title : fallback.title,
    year: primary.year || fallback.year,
    rating: primary.rating || fallback.rating,
    certification: primary.certification || fallback.certification,
    runtimeMinutes: primary.runtimeMinutes ?? fallback.runtimeMinutes,
    genres: primary.genres.length > 0 ? primary.genres : fallback.genres,
    overview: primary.overview || fallback.overview,
    poster: primary.poster || fallback.poster,
    backdrop: primary.backdrop || fallback.backdrop,
    directors: primary.directors.length > 0 ? primary.directors : fallback.directors,
    actors: primary.actors.length > 0 ? primary.actors : fallback.actors,
    seasons,
    imdbId: primary.imdbId || fallback.imdbId,
    language: primary.language || fallback.language,
  };
}

export async function searchTmdb(query: string): Promise<TitleSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const raw = await tmdbJson<{ results?: RawSummary[] }>(
    "/search/multi",
    { query: trimmed, include_adult: false, language: "en-US", page: 1 },
    { revalidate: 300 },
  );
  const items: TitleSummary[] = [];
  const seen = new Set<string>();
  for (const entry of raw.results || []) {
    const mapped = mapTmdbSummary(entry);
    if (!mapped) continue;
    const key = `${mapped.mediaType}:${mapped.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(mapped);
  }
  return items;
}

export async function getTmdbDetails(mediaType: MediaType, id: number): Promise<Details | null> {
  const raw = await tmdbJson<RawDetails>(
    `/${mediaType}/${id}`,
    { language: "en-US", append_to_response: "credits,release_dates,content_ratings,external_ids" },
    { revalidate: 3600 },
  );
  if (!raw || (!raw.title && !raw.name)) return null;
  const originCountries = [
    ...(raw.origin_country || []),
    ...(raw.production_countries || []).map((country) => country.iso_3166_1).filter((code): code is string => Boolean(code)),
  ];
  if (isExcludedCatalogTitle({ language: raw.original_language, originCountries })) return null;
  return mapTmdbDetails(mediaType, id, raw);
}

export async function getTmdbSeason(id: number, season: number): Promise<Episode[]> {
  const raw = await tmdbJson<{
    episodes?: Array<{
      episode_number?: number;
      name?: string;
      overview?: string;
      still_path?: string | null;
      air_date?: string | null;
      runtime?: number | null;
    }>;
  }>(`/tv/${id}/season/${season}`, { language: "en-US" }, { revalidate: 3600 });
  return (raw.episodes || [])
    .filter((episode) => Number.isInteger(episode.episode_number))
    .map((episode) => {
      const mapped: Episode = {
        id: Number(episode.episode_number),
        name: episode.name || `Episode ${episode.episode_number}`,
      };
      if (episode.overview) mapped.overview = episode.overview;
      if (episode.still_path) mapped.still = imageUrl(episode.still_path, "w780");
      if (episode.air_date) mapped.airDate = episode.air_date;
      if (episode.runtime) mapped.runtimeMinutes = episode.runtime;
      return mapped;
    });
}

async function tmdbList(
  path: string,
  params: Record<string, string | number>,
  fallback?: MediaType,
): Promise<TitleSummary[]> {
  const raw = await tmdbJson<{ results?: RawSummary[] }>(path, { language: "en-US", ...params }, { revalidate: 1800 });
  return (raw.results || [])
    .map((entry) => mapTmdbSummary(entry, fallback))
    .filter((item): item is TitleSummary => Boolean(item));
}

export async function getTmdbPlayingNow(): Promise<TitleSummary[]> {
  const settled = await Promise.allSettled([
    tmdbList("/movie/now_playing", { region: "US", page: 1 }, "movie"),
    tmdbList("/trending/all/week", { page: 1 }),
    tmdbList("/tv/on_the_air", { page: 1 }, "tv"),
  ]);

  const currentYear = new Date().getFullYear();
  const unique = new Map<string, TitleSummary>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      if (!item.poster || !Number.isFinite(item.id)) continue;
      const year = Number(item.year) || 0;
      if (item.rating < 5 && year < currentYear) continue;
      const key = `${item.mediaType}:${item.id}`;
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  return [...unique.values()].sort((a, b) => {
    const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
    return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
  });
}

export async function getTmdbUpdatedShows(): Promise<TitleSummary[]> {
  const settled = await Promise.allSettled([
    tmdbList("/tv/on_the_air", { page: 1 }, "tv"),
    tmdbList("/tv/airing_today", { page: 1 }, "tv"),
    tmdbList("/trending/tv/week", { page: 1 }, "tv"),
    tmdbList("/tv/popular", { page: 1 }, "tv"),
  ]);

  const currentYear = new Date().getFullYear();
  const unique = new Map<string, TitleSummary>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      if (!item.poster || !Number.isFinite(item.id)) continue;
      const year = Number(item.year) || 0;
      if (item.rating < 5 && year < currentYear) continue;
      const key = `${item.mediaType}:${item.id}`;
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  return [...unique.values()].sort((a, b) => {
    const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
    return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
  });
}

export async function getTmdbNewMovies(): Promise<TitleSummary[]> {
  const settled = await Promise.allSettled([
    tmdbList("/movie/now_playing", { region: "US", page: 1 }, "movie"),
    tmdbList("/movie/upcoming", { region: "US", page: 1 }, "movie"),
    tmdbList("/trending/movie/week", { page: 1 }, "movie"),
    tmdbList("/movie/popular", { page: 1 }, "movie"),
  ]);

  const currentYear = new Date().getFullYear();
  const unique = new Map<string, TitleSummary>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      if (!item.poster || !Number.isFinite(item.id)) continue;
      const year = Number(item.year) || 0;
      if (item.rating < 5 && year < currentYear) continue;
      const key = `${item.mediaType}:${item.id}`;
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  return [...unique.values()].sort((a, b) => {
    const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
    return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
  });
}

export async function getTmdbCataloguePool(): Promise<TitleSummary[]> {
  const settled = await Promise.allSettled([
    tmdbList("/movie/popular", { page: 1 }, "movie"),
    tmdbList("/movie/popular", { page: 2 }, "movie"),
    tmdbList("/movie/top_rated", { page: 1 }, "movie"),
    tmdbList("/tv/popular", { page: 1 }, "tv"),
    tmdbList("/tv/popular", { page: 2 }, "tv"),
    tmdbList("/tv/top_rated", { page: 1 }, "tv"),
    tmdbList("/trending/all/week", { page: 1 }),
    tmdbList("/discover/movie", { with_genres: 16, sort_by: "popularity.desc", "vote_count.gte": 40, page: 1 }, "movie"),
    tmdbList("/discover/tv", { with_genres: 16, sort_by: "popularity.desc", "vote_count.gte": 20, page: 1 }, "tv"),
  ]);

  const unique = new Map<string, TitleSummary>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      if (!item.poster || !Number.isFinite(item.id)) continue;
      const key = `${item.mediaType}:${item.id}`;
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  return [...unique.values()].filter((item) => item.rating >= 5.5);
}

const GENRE_ALIASES: Record<string, string> = {
  "action & adventure": "action",
  "sci-fi & fantasy": "science fiction",
  "war & politics": "war",
};

const GENRE_ORDER = [
  "action",
  "adventure",
  "animation",
  "comedy",
  "crime",
  "documentary",
  "drama",
  "family",
  "fantasy",
  "history",
  "horror",
  "music",
  "mystery",
  "romance",
  "science fiction",
  "thriller",
  "war",
  "western",
  "kids",
  "news",
  "reality",
  "soap",
  "talk",
  "tv movie",
];

const GENRE_DISPLAY: Record<string, string> = {
  action: "Action",
  "science fiction": "Science Fiction",
  war: "War",
  "tv movie": "TV Movie",
};

export function normalizeGenreKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function canonicalGenreName(name: string): string {
  const key = normalizeGenreKey(name);
  return GENRE_ALIASES[key] ?? key;
}

function genreDisplayName(canonical: string, source: string): string {
  return GENRE_DISPLAY[canonical] ?? source.trim();
}

export async function getTmdbGenres(): Promise<GenreOption[]> {
  const [movies, shows] = await Promise.all([
    tmdbJson<{ genres?: Array<{ id?: number; name?: string }> }>("/genre/movie/list", { language: "en-US" }, { revalidate: 86400 }),
    tmdbJson<{ genres?: Array<{ id?: number; name?: string }> }>("/genre/tv/list", { language: "en-US" }, { revalidate: 86400 }),
  ]);

  const merged = new Map<string, GenreOption>();
  const add = (list: Array<{ id?: number; name?: string }> | undefined, field: "movieId" | "tvId") => {
    for (const genre of list || []) {
      const rawName = (genre.name || "").trim();
      const id = Number(genre.id);
      if (!rawName || !Number.isInteger(id) || id <= 0) continue;
      const canonical = canonicalGenreName(rawName);
      const existing = merged.get(canonical);
      if (existing) {
        if (existing[field] === null) existing[field] = id;
        continue;
      }
      merged.set(canonical, {
        name: genreDisplayName(canonical, rawName),
        movieId: field === "movieId" ? id : null,
        tvId: field === "tvId" ? id : null,
      });
    }
  };
  add(movies.genres, "movieId");
  add(shows.genres, "tvId");

  const rank = (name: string) => {
    const index = GENRE_ORDER.indexOf(normalizeGenreKey(name));
    return index === -1 ? GENRE_ORDER.length : index;
  };
  return [...merged.values()].sort((a, b) => {
    const diff = rank(a.name) - rank(b.name);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}

export async function getTmdbDiscoverByGenre(genreName: string, page = 1): Promise<TitleSummary[]> {
  const target = canonicalGenreName(genreName);
  if (!target) return [];
  const genres = await getTmdbGenres();
  const genre = genres.find((option) => canonicalGenreName(option.name) === target);
  if (!genre) return [];

  const requests: Array<Promise<TitleSummary[]>> = [];
  if (genre.movieId) {
    requests.push(
      tmdbList(
        "/discover/movie",
        {
          with_genres: genre.movieId,
          sort_by: "popularity.desc",
          "vote_count.gte": 30,
          include_adult: "false",
          page,
        },
        "movie",
      ),
    );
  }
  if (genre.tvId) {
    requests.push(
      tmdbList(
        "/discover/tv",
        {
          with_genres: genre.tvId,
          sort_by: "popularity.desc",
          "vote_count.gte": 20,
          include_adult: "false",
          page,
        },
        "tv",
      ),
    );
  }
  const settled = await Promise.allSettled(requests);
  const unique = new Map<string, TitleSummary>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      if (!item.poster || !Number.isFinite(item.id)) continue;
      if (item.rating < 5.5) continue;
      const key = `${item.mediaType}:${item.id}`;
      if (!unique.has(key)) unique.set(key, item);
    }
  }
  const items = [...unique.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  if (items.length === 0 && settled.every((result) => result.status === "rejected")) {
    const failure = settled.find((result): result is PromiseRejectedResult => result.status === "rejected");
    throw failure?.reason ?? new TmdbError("Genre titles could not be loaded");
  }
  return items.slice(0, 40);
}

interface RawPerson {
  id?: number;
  name?: string;
  profile_path?: string | null;
  known_for_department?: string;
  known_for?: RawSummary[];
  biography?: string;
  combined_credits?: { cast?: RawSummary[] };
}

function mapPersonSummary(raw: RawPerson): PersonSummary | null {
  const id = Number(raw.id);
  const name = (raw.name || "").trim();
  if (!Number.isInteger(id) || id <= 0 || !name) return null;
  const knownFor = (raw.known_for || [])
    .map((entry) => entry.title || entry.name || "")
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");
  return {
    id,
    name,
    profile: imageUrl(raw.profile_path, "w185"),
    knownFor,
    department: raw.known_for_department || "",
  };
}

export async function searchTmdbPeople(query: string): Promise<PersonSummary[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const raw = await tmdbJson<{ results?: RawPerson[] }>(
    "/search/person",
    { query: trimmed, include_adult: false, language: "en-US", page: 1 },
    { revalidate: 300 },
  );
  const people: PersonSummary[] = [];
  const seen = new Set<number>();
  for (const entry of raw.results || []) {
    const mapped = mapPersonSummary(entry);
    if (!mapped || seen.has(mapped.id)) continue;
    seen.add(mapped.id);
    people.push(mapped);
    if (people.length >= 12) break;
  }
  return people;
}

export async function getTmdbPerson(id: number): Promise<PersonDetails | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  let raw: RawPerson;
  try {
    raw = await tmdbJson<RawPerson>(
      `/person/${id}`,
      { language: "en-US", append_to_response: "combined_credits" },
      { revalidate: 3600 },
    );
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null;
    throw error;
  }
  const name = (raw.name || "").trim();
  if (!name) return null;

  const unique = new Map<string, TitleSummary>();
  for (const entry of raw.combined_credits?.cast || []) {
    const mapped = mapTmdbSummary(entry);
    if (!mapped) continue;
    const key = `${mapped.mediaType}:${mapped.id}`;
    const existing = unique.get(key);
    if (!existing || (mapped.popularity || 0) > (existing.popularity || 0)) unique.set(key, mapped);
  }
  const ranked = [...unique.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  const titles = ranked.slice(0, 24);
  return {
    id,
    name,
    profile: imageUrl(raw.profile_path, "w342"),
    department: raw.known_for_department || "",
    biography: (raw.biography || "").trim(),
    knownFor: ranked.slice(0, 4).map((item) => item.title),
    titles,
  };
}

export interface TrailerInfo {
  key: string;
  site: string;
  name: string;
}

export async function getTmdbTrailer(mediaType: MediaType, id: number): Promise<TrailerInfo | null> {
  const raw = await tmdbJson<{
    results?: Array<{
      key?: string;
      site?: string;
      name?: string;
      official?: boolean;
      type?: string;
      published_at?: string;
    }>;
  }>(`/${mediaType}/${id}/videos`, { language: "en-US" }, { revalidate: 86400 });
  const videos = (raw.results || []).filter((video) => video.key && video.site === "YouTube");
  if (videos.length === 0) return null;
  const score = (video: (typeof videos)[number]): number => {
    let value = 0;
    if (video.official) value += 10;
    if (video.type === "Trailer") value += 5;
    else if (video.type === "Teaser") value += 2;
    return value;
  };
  videos.sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (b.published_at || "").localeCompare(a.published_at || "");
  });
  const best = videos[0];
  return { key: best.key as string, site: best.site as string, name: best.name || "Trailer" };
}
