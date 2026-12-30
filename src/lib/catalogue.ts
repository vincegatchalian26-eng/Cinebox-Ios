import { mapSummary, searchUpstream, UPSTREAM_BASE } from "./cinebox";
import { SITE_COPY, type SiteCopy } from "./site-copy";
import { getTmdbCataloguePool, getTmdbNewMovies, getTmdbPlayingNow, getTmdbUpdatedShows, hasTmdbKey } from "./tmdb";
import type { CatalogueKind, MediaType, Shelf, TitleSummary } from "./types";

const SEARCH_TERMS = [
  "dune",
  "the",
  "night",
  "star",
  "love",
  "war",
  "king",
  "city",
  "dark",
  "house",
  "game",
  "bad",
  "stranger",
  "crown",
  "office",
  "mission",
  "return",
  "black",
  "spider-verse",
  "avatar",
  "harry potter",
  "breaking bad",
];

const ANIMATION_MOVIE_ORDER = [
  "Spider-Man: Across the Spider-Verse",
  "Inside Out 2",
  "The Wild Robot",
  "Puss in Boots: The Last Wish",
  "Spider-Man: Into the Spider-Verse",
  "Inside Out",
  "Toy Story 4",
  "Toy Story 3",
  "Toy Story 2",
  "Toy Story",
  "Moana 2",
  "Moana",
  "Frozen II",
  "Frozen",
  "Encanto",
  "Coco",
  "Soul",
  "Luca",
  "Elemental",
  "Zootopia 2",
  "Zootopia",
  "Shrek 2",
  "Shrek",
  "How to Train Your Dragon",
  "Kung Fu Panda 4",
  "Kung Fu Panda 3",
  "Kung Fu Panda 2",
  "Kung Fu Panda",
  "The Super Mario Bros. Movie",
  "Sing 2",
  "Sing",
  "The Simpsons Movie",
  "The SpongeBob SquarePants Movie",
  "Demon Slayer -Kimetsu no Yaiba- The Movie: Mugen Train",
  "One Piece Film: Red",
  "The Last: Naruto the Movie",
];

const ANIMATION_TV_ORDER = [
  "Arcane",
  "Bluey",
  "Avatar: The Last Airbender",
  "Rick and Morty",
  "The Simpsons",
  "Family Guy",
  "South Park",
  "SpongeBob SquarePants",
  "Pokémon",
  "Attack on Titan",
  "Demon Slayer: Kimetsu no Yaiba",
  "One Piece",
  "Naruto",
  "Adventure Time",
  "Gravity Falls",
  "Bob's Burgers",
  "Futurama",
  "Castlevania",
  "Cyberpunk: Edgerunners",
  "INVINCIBLE",
  "Kung Fu Panda: The Dragon Knight",
];

const BROWSE_PAGES = 4;
const CACHE_MS = 10 * 60 * 1000;

interface RawBrowseResponse {
  items?: Array<Parameters<typeof mapSummary>[0]>;
}

export interface HomeData {
  hero: {
    featured: TitleSummary;
    supporting: TitleSummary[];
  };
  copy: SiteCopy;
  shelves: Shelf[];
}

let poolCache: { at: number; promise: Promise<TitleSummary[]> } | null = null;

async function mapWithLimit<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function keyOf(item: TitleSummary): string {
  return `${item.mediaType}:${item.id}`;
}

function sortByRating(items: TitleSummary[]): TitleSummary[] {
  return [...items].sort((a, b) => {
    const score = b.rating - a.rating;
    if (Math.abs(score) > 0.001) return score;
    return b.year.localeCompare(a.year);
  });
}

function titleKey(title: string): string {
  return title.trim().toLowerCase();
}

async function loadCataloguePool(): Promise<TitleSummary[]> {
  const termBatches = await mapWithLimit(SEARCH_TERMS, 6, async (term) => {
    try {
      return await searchUpstream(term);
    } catch {
      return [] as TitleSummary[];
    }
  });

  const pageNumbers = Array.from({ length: BROWSE_PAGES }, (_, index) => index + 1);
  const browseRequests = [
    ...pageNumbers.map((page) => ({ endpoint: "movies", page })),
    ...pageNumbers.map((page) => ({ endpoint: "shows", page })),
  ];
  const browseBatches = await mapWithLimit(browseRequests, 4, async ({ endpoint, page }) => {
    try {
      const response = await fetch(`${UPSTREAM_BASE}/api/browse/${endpoint}?page=${page}`, {
        headers: { Accept: "application/json", "User-Agent": "CineBoxRedlineGallery/1.0" },
        signal: AbortSignal.timeout(15000),
        next: { revalidate: 600 },
      });
      if (!response.ok) return [] as TitleSummary[];
      const json = (await response.json()) as RawBrowseResponse;
      return (json.items || []).map(mapSummary).filter((item): item is TitleSummary => Boolean(item));
    } catch {
      return [] as TitleSummary[];
    }
  });

  const unique = new Map<string, TitleSummary>();
  for (const item of [...browseBatches.flat(), ...termBatches.flat()]) {
    if (!item.poster || !Number.isFinite(item.id)) continue;
    const key = keyOf(item);
    if (!unique.has(key)) unique.set(key, item);
  }

  const filtered = [...unique.values()].filter((item) => item.rating >= 5.5);
  if (filtered.length === 0 && hasTmdbKey()) {
    try {
      const fallback = await getTmdbCataloguePool();
      if (fallback.length > 0) return fallback;
    } catch {
      // Keep the empty pool so the UI can show its regular empty state.
    }
  }
  return filtered;
}

function getPool(): Promise<TitleSummary[]> {
  const now = Date.now();
  if (!poolCache || now - poolCache.at > CACHE_MS) {
    poolCache = { at: now, promise: loadCataloguePool() };
  }
  return poolCache.promise;
}

function inCuratedOrder(pool: TitleSummary[], names: string[], mediaType: MediaType): TitleSummary[] {
  const byName = new Map<string, TitleSummary>();
  for (const item of pool) {
    if (item.mediaType !== mediaType) continue;
    const key = titleKey(item.title);
    const existing = byName.get(key);
    if (!existing || item.rating > existing.rating) byName.set(key, item);
  }
  const picked: TitleSummary[] = [];
  const seen = new Set<number>();
  for (const name of names) {
    const match = byName.get(titleKey(name));
    if (!match || seen.has(match.id)) continue;
    seen.add(match.id);
    picked.push(match);
  }
  return picked;
}

export function isAnimation(item: TitleSummary): boolean {
  return item.genres.includes(16);
}

export async function getCatalogue(kind: CatalogueKind): Promise<TitleSummary[]> {
  const pool = await getPool();

  if (kind === "updated") {
    const currentYear = new Date().getFullYear();
    const isRecent = (item: TitleSummary) => (Number(item.year) || 0) >= currentYear - 1;
    const newestFirst = (items: TitleSummary[]) =>
      [...items].sort((a, b) => {
        const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
        return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
      });

    if (hasTmdbKey()) {
      const [playing, freshMovies, freshShows] = await Promise.all([
        getTmdbPlayingNow().catch(() => [] as TitleSummary[]),
        getTmdbNewMovies().catch(() => [] as TitleSummary[]),
        getTmdbUpdatedShows().catch(() => [] as TitleSummary[]),
      ]);
      const seen = new Set<string>();
      const fresh: TitleSummary[] = [];
      for (const item of newestFirst([...playing, ...freshMovies, ...freshShows])) {
        if (!isRecent(item)) continue;
        const key = keyOf(item);
        if (seen.has(key)) continue;
        seen.add(key);
        fresh.push(item);
      }
      if (fresh.length > 0) return fresh;
    }

    const recentPool = newestFirst(pool.filter(isRecent));
    return recentPool.length > 0 ? recentPool : newestFirst(pool);
  }

  if (kind === "animation") {
    const movies = inCuratedOrder(pool, ANIMATION_MOVIE_ORDER, "movie");
    const shows = inCuratedOrder(pool, ANIMATION_TV_ORDER, "tv");
    const combined = [...movies.slice(0, 24), ...shows.slice(0, 20)];
    if (combined.length > 0) return combined;
    return sortByRating(pool.filter(isAnimation)).slice(0, 40);
  }

  const baseMovies = pool.filter((item) => item.mediaType === "movie" && item.rating >= 6);
  const movies = sortByRating(baseMovies);
  const shows = sortByRating(pool.filter((item) => item.mediaType === "tv" && item.rating >= 6.2));

  if (kind === "movie") {
    if (!hasTmdbKey()) return movies;
    const fresh = await getTmdbNewMovies().catch(() => [] as TitleSummary[]);
    if (fresh.length === 0) return movies;
    const seen = new Set<string>();
    const merged: TitleSummary[] = [];
    for (const item of [...fresh, ...movies]) {
      if (item.mediaType !== "movie") continue;
      const key = keyOf(item);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }
  if (kind === "tv") {
    const baseShows = pool.filter((item) => item.mediaType === "tv" && item.rating >= 6.2);
    const newestLocal = [...baseShows].sort((a, b) => {
      const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
      return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
    });
    if (!hasTmdbKey()) return newestLocal;
    const fresh = await getTmdbUpdatedShows().catch(() => [] as TitleSummary[]);
    if (fresh.length === 0) return newestLocal;
    const seen = new Set<string>();
    const merged: TitleSummary[] = [];
    for (const item of [...fresh, ...shows]) {
      if (item.mediaType !== "tv") continue;
      const key = keyOf(item);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }

  const trending = sortByRating(pool.filter((item) => item.rating >= 6.8));
  return trending.slice(0, 220);
}

function pickTitle(items: TitleSummary[], names: string[], fallbackIndex: number): TitleSummary | null {
  for (const name of names) {
    const found = items.find((item) => titleKey(item.title) === titleKey(name));
    if (found) return found;
  }
  return items[fallbackIndex] || null;
}

export async function getHomeData(): Promise<HomeData> {
  const [all, movies, shows, animation, freshFromTmdb, playingFromTmdb] = await Promise.all([
    getCatalogue("all"),
    getCatalogue("movie"),
    getCatalogue("tv"),
    getCatalogue("animation"),
    hasTmdbKey() ? getTmdbNewMovies().catch(() => [] as TitleSummary[]) : Promise.resolve([] as TitleSummary[]),
    hasTmdbKey() ? getTmdbPlayingNow().catch(() => [] as TitleSummary[]) : Promise.resolve([] as TitleSummary[]),
  ]);
  if (all.length === 0) throw new Error("CineBox returned an empty catalogue");

  const newestFirst = (list: TitleSummary[]) =>
    [...list].sort((a, b) => {
      const yearDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
      return yearDiff !== 0 ? yearDiff : b.rating - a.rating;
    });

  const freshMovies = freshFromTmdb.length > 0 ? freshFromTmdb : newestFirst(movies);
  const playing = playingFromTmdb.length > 0 ? playingFromTmdb : newestFirst(all);

  const featured = pickTitle(all, ["Dune: Part Two", "Dune", "The Odyssey"], 0)!;
  const supportCandidates = [
    pickTitle(all, ["The Odyssey", "Project Hail Mary", "Avengers: Doomsday"], 1),
    pickTitle(all, ["Arcane", "Breaking Bad", "The Pitt"], 2),
    pickTitle(all, ["The Wild Robot", "Inside Out 2", "Spider-Man: Across the Spider-Verse"], 3),
  ].filter((item): item is TitleSummary => Boolean(item));
  const seen = new Set<string>([keyOf(featured)]);
  const supporting = supportCandidates.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const movieTop = movies.slice(0, 16);
  const showTop = shows.slice(0, 16);

  return {
    hero: { featured, supporting },
    copy: SITE_COPY,
    shelves: [
      {
        id: "trending",
        title: "Playing everywhere this week",
        description: "Updated weekly with the newest films and series now playing.",
        href: "/catalogue",
        items: playing.slice(0, 14),
      },
      {
        id: "fresh-movies",
        title: "New & updated movies",
        description: "Fresh releases and recently updated films, first on the wall.",
        href: "/movies",
        items: freshMovies.slice(0, 14),
      },
      {
        id: "fresh-tv",
        title: "New & updated series",
        description: "Freshly aired seasons and current hits, ready one episode at a time.",
        href: "/tv",
        items: shows.slice(0, 14),
      },
      {
        id: "movies",
        title: "Movies to sink into",
        description: "Big worlds, sharp scripts and a reason to stay for the credits.",
        href: "/movies",
        items: movieTop.slice(0, 12),
      },
      {
        id: "tv",
        title: "Television, one episode at a time",
        description: "Long-form worlds with a next-episode button that always looks tempting.",
        href: "/tv",
        items: showTop.slice(0, 12),
      },
      {
        id: "animation",
        title: "Animation, in full colour",
        description: "Hand-drawn, computer-drawn and everything in between.",
        href: "/animation",
        items: animation.slice(0, 14),
      },
    ],
  };
}
