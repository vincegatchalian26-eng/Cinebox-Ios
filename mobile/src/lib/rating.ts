import type { MediaType } from './types';

const UNRATED = /^(nr|not rated|unrated|n\/a|none)$/i;

function hasGenre(genres: string[], words: string[]): boolean {
  return words.some((word) => genres.some((genre) => genre.toLowerCase().includes(word)));
}

export function genreRating(genres: string[] | null | undefined, mediaType: MediaType): string {
  const list = genres ?? [];
  if (mediaType === 'tv') {
    if (hasGenre(list, ['horror', 'crime', 'war'])) return 'TV-MA';
    if (hasGenre(list, ['documentary', 'news', 'reality'])) return 'TV-G';
    if (hasGenre(list, ['kids', 'family', 'animation'])) return 'TV-Y7';
    if (hasGenre(list, ['action', 'adventure', 'sci-fi', 'fantasy', 'mystery', 'thriller', 'drama'])) {
      return 'TV-14';
    }
    return 'TV-PG';
  }
  if (hasGenre(list, ['horror', 'crime', 'war'])) return 'R';
  if (hasGenre(list, ['animation', 'family'])) return 'PG';
  if (hasGenre(list, ['thriller', 'action', 'adventure', 'sci-fi', 'fantasy', 'mystery', 'drama'])) {
    return 'PG-13';
  }
  if (hasGenre(list, ['comedy', 'romance', 'documentary'])) return 'PG';
  return 'PG-13';
}

export function displayCertification(
  certification: string | null | undefined,
  genres: string[] | null | undefined,
  mediaType: MediaType,
): string | null {
  const cert = certification?.trim();
  if (cert && !UNRATED.test(cert)) return cert;
  if (!genres?.length) return cert || null;
  return genreRating(genres, mediaType);
}
