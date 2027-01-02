import {
  getCatalogue,
  getHomeData,
  getSimilarTitles,
} from "./catalogue";
import { getTmdbTrailer } from "./tmdb";
import {
  getDetailsUpstream,
  getSeasonUpstream,
  searchUpstream,
  UPSTREAM_BASE,
  UPSTREAM_ORIGIN,
  UpstreamError,
  upstreamJson,
} from "./cinebox";
import { CINEJOY_MEDIA_ORIGINS, resolveCinejoyStreams } from "./cinejoy";
import { rewritePlaylist } from "./hls";
import { normalizeMediaType } from "./media";
import { SITE_COPY } from "./site-copy";
import {
  getTmdbDiscoverByGenre,
  getTmdbGenres,
  getTmdbPerson,
  hasTmdbKey,
  searchTmdbPeople,
  TmdbError,
} from "./tmdb";
import type { CatalogueKind, StreamCandidate, StreamInfo, SubtitleTrack } from "./types";

const KINDS: CatalogueKind[] = ["all", "updated", "movie", "tv", "animation"];
const SERVER_RANK: Record<string, number> = {
  movienerds: 0,
  cineruv: 1,
  vidrift: 2,
  "cinejoy-light": 3,
  "cinejoy-nebula": 4,
  "cinejoy-solara": 5,
  "cinejoy-polaris": 6,
};
const SERVER_LABEL: Record<string, string> = {
  movienerds: "MovieNerds",
  cineruv: "CineRuv",
  vidrift: "VidRift",
  "cinejoy-light": "Cinejoy Light",
  "cinejoy-nebula": "Cinejoy Nebula",
  "cinejoy-solara": "Cinejoy Solara",
  "cinejoy-polaris": "Cinejoy Polaris",
};
const CINEJOY_SUBTITLE_LIMIT = 12;
const MAX_SUBTITLES = 10;
const MAX_PER_LANGUAGE: Record<string, number> = { en: 5 };
const MAX_PLAYLIST_BYTES = 8 * 1024 * 1024;
const TMDB_ORIGIN = "https://image.tmdb.org";
const IMAGE_PATH = /^(w185|w342|w500|w780|w1280|original)\/[A-Za-z0-9._-]+$/;
const BUCKETS = new Set(["w185", "w342", "w500", "w780", "w1280", "original"]);
const PASS_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "cache-control"];

interface RawCandidate {
  server?: string;
  kind?: string;
  quality?: string | null;
  url?: string;
}

interface RawStreamResponse {
  engine?: string;
  candidates?: RawCandidate[];
}

import { handleSync } from "./sync";
import { handleParty } from "./party";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function localMediaUrl(rawUrl: string, playlist = false): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin !== new URL(UPSTREAM_BASE).origin) return null;
    if (parsed.protocol !== "https:") return null;
    const path = playlist ? "/api/cinebox/media.m3u8" : "/api/cinebox/media";
    return `${path}?u=${encodeURIComponent(parsed.toString())}`;
  } catch {
    return null;
  }
}

async function getSubtitleTracks(params: {
  id: number;
  mediaType: string;
  season?: string;
  episode?: string;
  imdbId?: string;
}): Promise<SubtitleTrack[]> {
  try {
    const raw = await upstreamJson<{
      subtitles?: Array<{ id?: string; language?: string; label?: string; url?: string; source?: string; display?: string }>;
    }>(
      "/api/subtitles",
      {
        tmdbId: params.id,
        mediaType: params.mediaType,
        v: "3",
        season: params.season,
        episode: params.episode,
        imdbId: params.imdbId,
      },
      { timeoutMs: 6000 },
    );
    const seenUrls = new Set<string>();
    const perLanguage = new Map<string, number>();
    const tracks: SubtitleTrack[] = [];
    for (const entry of raw.subtitles || []) {
      if (!entry.url) continue;
      const url = localMediaUrl(entry.url);
      if (!url || seenUrls.has(url)) continue;
      const language = (entry.language || "en").toLowerCase().split(/[-_]/)[0];
      const used = perLanguage.get(language) ?? 0;
      const cap = MAX_PER_LANGUAGE[language] ?? 2;
      if (used >= cap) continue;
      if (tracks.length >= MAX_SUBTITLES && language !== "en") continue;
      seenUrls.add(url);
      perLanguage.set(language, used + 1);
      tracks.push({
        id: entry.id || `${language}-${tracks.length}`,
        label: entry.label || language.toUpperCase(),
        language,
        url,
        source: entry.source,
        display: entry.display,
      });
    }
    return tracks.sort((a, b) => {
      if (a.language === "en") return -1;
      if (b.language === "en") return 1;
      return a.label.localeCompare(b.label);
    });
  } catch (error) {
    console.warn("Subtitle lookup skipped", error);
    return [];
  }
}

function isAllowedMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && (parsed.origin === UPSTREAM_ORIGIN || CINEJOY_MEDIA_ORIGINS.has(parsed.origin));
  } catch {
    return false;
  }
}

function proxyMediaUrl(rawUrl: string, playlist = false): string | null {
  if (!isAllowedMediaUrl(rawUrl)) return null;
  const path = playlist ? "/api/cinebox/media.m3u8" : "/api/cinebox/media";
  return `${path}?u=${encodeURIComponent(rawUrl)}`;
}

function appendCinejoySubtitles(
  tracks: SubtitleTrack[],
  streams: Array<{ captions: Array<{ id?: string; url?: string; language?: string }> }>,
): SubtitleTrack[] {
  const languages = new Set(tracks.map((track) => track.language));
  const merged = [...tracks];
  for (const stream of streams) {
    for (const caption of stream.captions || []) {
      if (merged.length >= CINEJOY_SUBTITLE_LIMIT + tracks.length) return merged;
      if (merged.filter((track) => track.source === "Cinejoy").length >= CINEJOY_SUBTITLE_LIMIT) return merged;
      if (!caption.url) continue;
      const language = (caption.language || caption.id || "en").toLowerCase().split(/[-_]/)[0];
      if (!language || languages.has(language)) continue;
      const url = proxyMediaUrl(caption.url);
      if (!url) continue;
      languages.add(language);
      merged.push({
        id: `cinejoy-${language}-${merged.length}`,
        label: language.toUpperCase(),
        language,
        url,
        source: "Cinejoy",
      });
    }
  }
  return merged;
}

async function handleCatalogue(params: URLSearchParams): Promise<Response> {
  const requested = (params.get("kind") || "all") as CatalogueKind;
  if (!KINDS.includes(requested)) {
    return json({ error: "Unknown catalogue." }, 400);
  }

  try {
    const items = await getCatalogue(requested);
    if (items.length === 0) {
      return json({ error: "The gallery is empty right now. Try again shortly." }, 502);
    }
    return json({ kind: requested, items });
  } catch (error) {
    console.error("CineBox catalogue failed", error);
    return json({ error: "The catalogue is not answering right now. Try again in a moment." }, 502);
  }
}

async function handleHome(): Promise<Response> {
  try {
    const data = await getHomeData();
    return json(data);
  } catch (error) {
    console.error("CineBox home failed", error);
    return json({ error: "The gallery is empty right now. Try again shortly." }, 502);
  }
}

async function handleSimilar(params: URLSearchParams): Promise<Response> {
  const mediaType = normalizeMediaType(params.get("mediaType"));
  const id = Number(params.get("id"));
  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid title is required." }, 400);
  }
  try {
    const items = await getSimilarTitles(mediaType, id, 12);
    return json({ items });
  } catch (error) {
    console.warn("Similar lookup failed", error);
    return json({ items: [] });
  }
}

async function handleBecause(params: URLSearchParams): Promise<Response> {
  const mediaType = normalizeMediaType(params.get("mediaType"));
  const id = Number(params.get("id"));
  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid title is required." }, 400);
  }
  try {
    const items = await getSimilarTitles(mediaType, id, 12);
    return json({ items });
  } catch (error) {
    console.warn("Because-you-watched lookup failed", error);
    return json({ items: [] });
  }
}

async function handleTrailer(params: URLSearchParams): Promise<Response> {  const mediaType = normalizeMediaType(params.get("mediaType"));
  const id = Number(params.get("id"));
  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid title is required." }, 400);
  }
  try {
    const trailer = await getTmdbTrailer(mediaType, id);
    return json({ trailer });
  } catch (error) {
    console.warn("Trailer lookup failed", error);
    return json({ trailer: null });
  }
}

async function handleDetails(params: URLSearchParams): Promise<Response> {  const mediaType = normalizeMediaType(params.get("mediaType"));
  const id = Number(params.get("id"));

  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid title is required." }, 400);
  }

  try {
    const item = await getDetailsUpstream(mediaType, id);
    return json({ item });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) {
      return json({ error: "This title could not be found." }, 404);
    }
    console.error("CineBox details failed", error);
    return json({ error: "This title's details could not be loaded." }, 502);
  }
}

async function handleGenreSearch(query: string): Promise<Response> {
  if (!hasTmdbKey()) {
    return json({ error: "Genre search is not available right now." }, 503);
  }
  try {
    const genres = await getTmdbGenres();
    const needle = query.toLowerCase();
    const matches = needle ? genres.filter((genre) => genre.name.toLowerCase().includes(needle)) : genres;
    const match = needle
      ? matches.find((genre) => genre.name.toLowerCase() === needle) || matches[0] || null
      : null;
    const results = match ? await getTmdbDiscoverByGenre(match.name) : [];
    return json({ query, type: "genre", genres: matches, match, results });
  } catch (error) {
    console.error("CineBox genre search failed", error);
    const status = error instanceof TmdbError && error.status === 503 ? 503 : 502;
    return json({ error: "Genres are not answering right now. Try again in a moment." }, status);
  }
}

async function handlePersonSearch(query: string): Promise<Response> {
  if (query.length < 2) return json({ query, type: "person", people: [] });
  if (!hasTmdbKey()) {
    return json({ error: "Artist search is not available right now." }, 503);
  }
  try {
    const people = await searchTmdbPeople(query);
    return json({ query, type: "person", people });
  } catch (error) {
    console.error("CineBox person search failed", error);
    const status = error instanceof TmdbError && error.status === 503 ? 503 : 502;
    return json({ error: "Artist search is not answering right now. Try again in a moment." }, status);
  }
}

async function handleSearch(params: URLSearchParams): Promise<Response> {
  const query = (params.get("q") || "").trim().slice(0, 100);
  const type = (params.get("type") || "title").trim().toLowerCase();
  if (type === "genre") return handleGenreSearch(query);
  if (type === "person") return handlePersonSearch(query);
  if (!query) return json({ query, results: [] });

  try {
    const results = await searchUpstream(query);
    return json({ query, results });
  } catch (error) {
    console.error("CineBox search failed", error);
    return json({ error: "Search is not answering right now. Try again in a moment." }, 502);
  }
}

async function handleGenres(): Promise<Response> {
  if (!hasTmdbKey()) {
    return json({ error: "Genres are not available right now." }, 503);
  }
  try {
    const genres = await getTmdbGenres();
    return json({ genres });
  } catch (error) {
    console.error("CineBox genres failed", error);
    return json({ error: "Genres are not answering right now. Try again in a moment." }, 502);
  }
}

async function handleDiscover(params: URLSearchParams): Promise<Response> {
  const name = (params.get("name") || "").trim().slice(0, 60);
  if (!name) return json({ error: "A genre name is required." }, 400);
  if (!hasTmdbKey()) {
    return json({ error: "Genre browsing is not available right now." }, 503);
  }
  try {
    const genres = await getTmdbGenres();
    const needle = name.toLowerCase();
    const genre = genres.find((option) => option.name.toLowerCase() === needle);
    if (!genre) return json({ error: "That genre could not be found." }, 404);
    const results = await getTmdbDiscoverByGenre(genre.name);
    return json({ genre: genre.name, results });
  } catch (error) {
    console.error("CineBox discover failed", error);
    return json({ error: "Genre titles could not be loaded right now." }, 502);
  }
}

async function handlePerson(params: URLSearchParams): Promise<Response> {
  const id = Number(params.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid artist is required." }, 400);
  }
  if (!hasTmdbKey()) {
    return json({ error: "Artist profiles are not available right now." }, 503);
  }
  try {
    const person = await getTmdbPerson(id);
    if (!person) return json({ error: "That artist could not be found." }, 404);
    return json({ person });
  } catch (error) {
    console.error("CineBox person failed", error);
    return json({ error: "This artist's profile could not be loaded right now." }, 502);
  }
}

async function handleSeason(params: URLSearchParams): Promise<Response> {
  const id = Number(params.get("id"));
  const season = Number(params.get("season"));

  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(season) || season < 0) {
    return json({ error: "A valid series and season are required." }, 400);
  }

  try {
    await getDetailsUpstream("tv", id);
    const episodes = await getSeasonUpstream(id, season);
    return json({ episodes });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) {
      return json({ error: "This season could not be found." }, 404);
    }
    console.error("CineBox season failed", error);
    return json({ error: "The episode list could not be loaded." }, 502);
  }
}

async function handleStream(params: URLSearchParams): Promise<Response> {
  const mediaType = normalizeMediaType(params.get("mediaType"));
  const id = Number(params.get("tmdbId") || params.get("id"));
  const season = params.get("season") || "";
  const episode = params.get("episode") || "";

  if (!mediaType || !Number.isInteger(id) || id <= 0) {
    return json({ error: "A valid title is required to start playback." }, 400);
  }

  let title = params.get("title") || "";
  let year = params.get("year") || "";
  let imdbId = params.get("imdbId") || "";
  let originalLanguage = params.get("originalLanguage") || "";

  try {
    const details = await getDetailsUpstream(mediaType, id);
    title = details.title;
    year = year || details.year;
    imdbId = imdbId || details.imdbId;
    originalLanguage = originalLanguage || details.language;

    let raw: RawStreamResponse = {};
    let upstreamFailed = false;
    try {
      raw = await upstreamJson<RawStreamResponse>(
        "/api/stream",
        {
          tmdbId: id,
          mediaType,
          title,
          year,
          imdbId,
          originalLanguage,
          seasonId: mediaType === "tv" ? season : undefined,
          episodeId: mediaType === "tv" ? episode : undefined,
        },
        { timeoutMs: 20000 },
      );
    } catch (error) {
      upstreamFailed = true;
      console.warn("CineBox upstream stream lookup skipped", error);
    }

    const seen = new Set<string>();
    const candidates: StreamCandidate[] = [];
    for (const candidate of raw.candidates || []) {
      if ((candidate.kind || "").toLowerCase() !== "hls" || !candidate.url || !candidate.server) continue;
      const server = candidate.server.toLowerCase();
      if (!(server in SERVER_RANK)) continue;
      if (seen.has(candidate.url)) continue;
      const url = localMediaUrl(candidate.url, true);
      if (!url) continue;
      seen.add(candidate.url);
      candidates.push({
        server,
        kind: "hls",
        quality: candidate.quality || null,
        label: SERVER_LABEL[server] || server,
        url,
      });
    }

    const cinejoyStreams = await resolveCinejoyStreams({
      mediaType,
      tmdbId: id,
      imdbId: imdbId || undefined,
      year: year || undefined,
      title: title || undefined,
      season: season || undefined,
      episode: episode || undefined,
    });
    for (const stream of cinejoyStreams) {
      const server = `cinejoy-${stream.server}`;
      if (!(server in SERVER_RANK)) continue;
      if (seen.has(stream.playlist)) continue;
      const url = proxyMediaUrl(stream.playlist, true);
      if (!url) continue;
      seen.add(stream.playlist);
      candidates.push({
        server,
        kind: "hls",
        quality: null,
        label: SERVER_LABEL[server] || server,
        url,
      });
    }

    candidates.sort((a, b) => (SERVER_RANK[a.server] ?? 9) - (SERVER_RANK[b.server] ?? 9));

    if (candidates.length === 0) {
      if (upstreamFailed) {
        return json({ error: "The playback source did not answer. Check your connection and try again." }, 502);
      }
      return json(
        { error: "No playable stream was found for this title. Try another episode or come back later." },
        404,
      );
    }

    const subtitles = upstreamFailed ? [] : await getSubtitleTracks({ id, mediaType, season, episode, imdbId });
    const mergedSubtitles = appendCinejoySubtitles(subtitles, cinejoyStreams);

    const payload: StreamInfo = {
      engine: raw.engine || (upstreamFailed ? "cinejoy" : candidates[0].server),
      candidates,
      subtitles: mergedSubtitles,
    };
    return json(payload);
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) {
      return json({ error: "This title is not available in your catalog." }, 404);
    }
    console.error("CineBox stream lookup failed", error);
    return json({ error: "The playback source did not answer. Check your connection and try again." }, 502);
  }
}

async function handleMedia(request: Request, params: URLSearchParams): Promise<Response> {
  const rawUrl = params.get("u");
  if (!rawUrl || !isAllowedMediaUrl(rawUrl)) {
    return json({ error: "Unsupported media address." }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  request.signal.addEventListener("abort", () => controller.abort(), { once: true });

  try {
    const headers: Record<string, string> = { Accept: "*/*", "User-Agent": "CineBoxRedlineGallery/1.0" };
    const range = request.headers.get("range");
    if (range) headers.Range = range;

    const upstream = await fetch(rawUrl, { headers, signal: controller.signal, cache: "no-store", redirect: "follow" });
    if (!upstream.ok && upstream.status !== 206) {
      return json(
        { error: `The media source answered with ${upstream.status}.` },
        upstream.status === 404 ? 404 : 502,
      );
    }

    const contentType = upstream.headers.get("content-type") || "";
    const looksLikePlaylist = /mpegurl/i.test(contentType) || /\.m3u8(\?|$)/i.test(rawUrl);

    if (looksLikePlaylist) {
      const length = Number(upstream.headers.get("content-length") || 0);
      if (length > MAX_PLAYLIST_BYTES) {
        return json({ error: "Playlist is too large." }, 502);
      }
      const text = await upstream.text();
      if (!text.trimStart().startsWith("#EXTM3U")) {
        return new Response(text, {
          status: 502,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      return new Response(rewritePlaylist(text, rawUrl), {
        status: 200,
        headers: {
          "content-type": "application/vnd.apple.mpegurl; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }

    const responseHeaders = new Headers();
    for (const name of PASS_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (!responseHeaders.has("cache-control")) responseHeaders.set("cache-control", "no-store");

    return new Response(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers: responseHeaders,
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return json(
      { error: aborted ? "The media source timed out." : "The media source could not be reached." },
      aborted ? 504 : 502,
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function handleImage(params: URLSearchParams): Promise<Response> {
  const size = params.get("size") || "";
  const file = params.get("file") || "";
  if (!BUCKETS.has(size) || !IMAGE_PATH.test(`${size}/${file}`)) {
    return json({ error: "A valid image is required." }, 400);
  }

  try {
    const response = await fetch(`${TMDB_ORIGIN}/t/p/${size}/${file}`, {
      headers: { Accept: "image/*" },
      next: { revalidate: 86400 },
    } as RequestInit);
    if (!response.ok) {
      return json({ error: "Image not found." }, response.status === 404 ? 404 : 502);
    }
    const body = await response.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": response.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return json({ error: "Image could not be loaded." }, 502);
  }
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "range, content-type",
  "access-control-expose-headers": "content-length, content-range, accept-ranges, content-type",
  "access-control-max-age": "86400",
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(CORS_HEADERS)) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function routeCineboxRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const prefix = "/api/cinebox/";
  if (!url.pathname.startsWith(prefix)) {
    return json({ error: "Not found." }, 404);
  }

  const endpoint = url.pathname.slice(prefix.length).replace(/\/+$/, "");
  const params = url.searchParams;

  switch (endpoint) {
    case "home":
      return handleHome();
    case "site":
      return json(SITE_COPY);
    case "catalogue":
      return handleCatalogue(params);
    case "details":
      return handleDetails(params);
    case "similar":
      return handleSimilar(params);
    case "trailer":
      return handleTrailer(params); // feature 7
    case "search":
      return handleSearch(params);
    case "genres":
      return handleGenres();
    case "discover":
      return handleDiscover(params);
    case "because":
      return handleBecause(params);
    case "person":
      return handlePerson(params);
    case "season":
      return handleSeason(params);
    case "stream":
      return handleStream(params);
    case "media":
    case "media.m3u8":
      return handleMedia(request, params);
    case "image":
      return handleImage(params);
    case "sync":
      return handleSync(request, params);
    case "party":
      return handleParty(request, params);
    default:
      return json({ error: "Not found." }, 404);
  }
}

export async function handleCineboxApi(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return withCors(await routeCineboxRequest(request));
}
