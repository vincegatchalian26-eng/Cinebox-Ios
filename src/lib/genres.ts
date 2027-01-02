import type { TitleSummary } from "./types";

export interface ShelfGenre {
  id: string;
  name: string;
  tmdbIds: number[];
  blurb: string;
}

export const MIN_SHELF_GENRES = 3;

export const SHELF_GENRES: ShelfGenre[] = [
  {
    id: "drama",
    name: "Drama",
    tmdbIds: [18],
    blurb: "Big performances and stories that stay with you after the credits.",
  },
  {
    id: "comedy",
    name: "Comedy",
    tmdbIds: [35],
    blurb: "Sharp scripts, warm misfits and picks made for a lighter night.",
  },
  {
    id: "animation",
    name: "Animation",
    tmdbIds: [16],
    blurb: "Drawn worlds with big imaginations, from family adventures to grown-up gems.",
  },
  {
    id: "crime",
    name: "Crime",
    tmdbIds: [80],
    blurb: "Heists, hard cases and loose ends worth chasing to the last scene.",
  },
  {
    id: "mystery",
    name: "Mystery",
    tmdbIds: [9648],
    blurb: "Clues to follow, secrets to untangle and twists that earn their keep.",
  },
  {
    id: "adventure",
    name: "Adventure",
    tmdbIds: [12],
    blurb: "Far-off maps, unlikely detours and discoveries on the road.",
  },
  {
    id: "action",
    name: "Action",
    tmdbIds: [28, 10759],
    blurb: "High stakes, clean set pieces and no brakes on the way there.",
  },
  {
    id: "sci-fi",
    name: "Sci-Fi",
    tmdbIds: [878, 10765],
    blurb: "Tomorrows imagined boldly, with big ideas at the centre.",
  },
];

export function isShelfGenre(id: string): boolean {
  return SHELF_GENRES.some((genre) => genre.id === id);
}

export function genreById(id: string): ShelfGenre | undefined {
  return SHELF_GENRES.find((genre) => genre.id === id);
}

export function normalizeShelfGenres(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && isShelfGenre(item) && !out.includes(item)) out.push(item);
  }
  return out;
}

export function titlesForGenre(items: TitleSummary[], genre: ShelfGenre): TitleSummary[] {
  return items
    .filter((item) => item.genres.some((id) => genre.tmdbIds.includes(id)))
    .sort((a, b) => b.rating - a.rating || Number(b.year || 0) - Number(a.year || 0));
}

export function genreArtwork(items: TitleSummary[], genre: ShelfGenre, count = 2): TitleSummary[] {
  return titlesForGenre(items, genre)
    .filter((item) => Boolean(item.poster) && item.rating > 0)
    .slice(0, count);
}
