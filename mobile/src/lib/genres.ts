import type { HomeData, Shelf, TitleSummary } from './types';

const GENRE_NAMES: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

export function genreName(id: number): string | null {
  return GENRE_NAMES[id] ?? null;
}

function genreIds(item: TitleSummary): number[] {
  return (item.genres ?? [])
    .map((value) => (typeof value === 'number' ? value : Number(value)))
    .filter((value) => Number.isFinite(value) && Boolean(genreName(value)));
}

export function collectTitles(home: HomeData): TitleSummary[] {
  const seen = new Set<string>();
  const titles: TitleSummary[] = [];
  const add = (item?: TitleSummary | null) => {
    if (!item) return;
    const key = `${item.mediaType}-${item.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    titles.push(item);
  };
  add(home.hero?.featured);
  home.hero?.supporting?.forEach(add);
  home.shelves?.forEach((shelf) => shelf.items.forEach(add));
  return titles;
}

export interface GenreTile {
  id: number;
  name: string;
  posters: string[];
}

export function genreTiles(titles: TitleSummary[]): GenreTile[] {
  const byGenre = new Map<number, { posters: string[]; count: number }>();
  for (const title of titles) {
    for (const id of genreIds(title)) {
      const entry = byGenre.get(id) ?? { posters: [], count: 0 };
      entry.count += 1;
      if (entry.posters.length < 2 && title.poster) entry.posters.push(title.poster);
      byGenre.set(id, entry);
    }
  }
  return Array.from(byGenre.entries())
    .map(([id, entry]) => ({ id, name: genreName(id) ?? '', posters: entry.posters, count: entry.count }))
    .filter((tile) => tile.name && tile.posters.length > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map(({ id, name, posters }) => ({ id, name, posters }));
}

export function adaptHome(home: HomeData, picks: number[]): Shelf[] {
  const shelves = home.shelves ?? [];
  if (!picks.length) return shelves;
  const titles = collectTitles(home);
  const tasteShelves: Shelf[] = [];
  for (const genre of picks) {
    const name = genreName(genre);
    if (!name) continue;
    const items = titles
      .filter((title) => genreIds(title).includes(genre))
      .sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 3);
    if (items.length) {
      tasteShelves.push({ id: `pick-${genre}`, title: `Because you like ${name}`, items });
    }
  }
  return [...tasteShelves, ...shelves];
}
