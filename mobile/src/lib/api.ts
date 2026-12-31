import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  BrowseKind,
  Details,
  Episode,
  HomeData,
  MediaType,
  StreamPayload,
  TitleSummary,
} from './types';

const configuredBase = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export const API_BASE_URL = (configuredBase || 'https://cinebox-app.pages.dev').replace(/\/+$/, '');

const CACHE_PREFIX = 'cinebox:cache:v1:';

export function assetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function mediaUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T };
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

async function writeCache<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, savedAt: Date.now() }));
  } catch {
    // Caching is best effort; a full or unavailable store must not break playback or browsing.
  }
}

async function requestJson<T>(path: string, timeoutMs = 20_000): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      let detail = `CineBox answered with ${response.status}.`;
      try {
        const body = (await response.json()) as { error?: string };
        if (body?.error) detail = body.error;
      } catch {
        // Keep the status-based message when the body is not JSON.
      }
      throw new Error(detail);
    }
    const data = (await response.json()) as T;
    void writeCache(path, data);
    return data;
  } catch (error) {
    const cached = await readCache<T>(path);
    if (cached) return cached;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('CineBox took too long to answer. Check your connection and try again.');
    }
    if (error instanceof TypeError) {
      throw new Error('You appear to be offline and this title is not saved on this device yet.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getHome(): Promise<HomeData> {
  const data = await requestJson<HomeData>('/api/cinebox/home');
  return { ...data, shelves: Array.isArray(data.shelves) ? data.shelves : [] };
}

export async function getDetails(mediaType: MediaType, id: number | string): Promise<Details> {
  const data = await requestJson<{ item: Details }>(
    `/api/cinebox/details?mediaType=${mediaType}&id=${encodeURIComponent(String(id))}`,
  );
  if (!data?.item?.id) throw new Error('CineBox did not return this title.');
  return data.item;
}

export async function searchTitles(query: string): Promise<TitleSummary[]> {
  const data = await requestJson<{ results?: TitleSummary[] }>(
    `/api/cinebox/search?q=${encodeURIComponent(query)}`,
    15_000,
  );
  const seen = new Set<string>();
  return (data.results ?? []).filter((item) => {
    const key = `${item.mediaType}-${item.id}`;
    if (seen.has(key) || !item.poster) return false;
    seen.add(key);
    return true;
  });
}

export async function getCatalogue(kind: BrowseKind = 'all'): Promise<TitleSummary[]> {
  const data = await requestJson<{ items?: TitleSummary[] }>(
    `/api/cinebox/catalogue?kind=${encodeURIComponent(kind)}`,
  );
  const seen = new Set<string>();
  return (data.items ?? []).filter((item) => {
    const key = `${item.mediaType}-${item.id}`;
    if (seen.has(key) || !item.poster) return false;
    seen.add(key);
    return true;
  });
}

export function filterByKind(items: TitleSummary[], kind: BrowseKind): TitleSummary[] {
  if (kind === 'all') return items;
  if (kind === 'animation') return items.filter((item) => (item.genres ?? []).includes(16));
  return items.filter((item) => item.mediaType === kind);
}

export function relatedTo(details: Details, catalogue: TitleSummary[], limit = 12): TitleSummary[] {
  const isAnimation = (details.genres ?? []).some((genre) => /animation/i.test(genre));
  const kind: BrowseKind = isAnimation ? 'animation' : details.mediaType;
  return filterByKind(catalogue, kind)
    .filter((item) => !(item.id === details.id && item.mediaType === details.mediaType))
    .slice(0, limit);
}

export async function getSimilar(mediaType: MediaType, id: number | string): Promise<TitleSummary[]> {
  const data = await requestJson<{ items?: TitleSummary[] }>(
    `/api/cinebox/similar?mediaType=${encodeURIComponent(mediaType)}&id=${encodeURIComponent(String(id))}`,
  );
  const seen = new Set<string>();
  return (data.items ?? []).filter((item) => {
    const key = `${item.mediaType}-${item.id}`;
    if (seen.has(key) || !item.poster) return false;
    seen.add(key);
    return true;
  });
}

export async function getSeason(
  mediaType: MediaType,
  id: number | string,
  season: number,
): Promise<Episode[]> {
  const data = await requestJson<{ episodes?: Episode[] }>(
    `/api/cinebox/season?mediaType=${mediaType}&id=${encodeURIComponent(String(id))}&season=${season}`,
  );
  return Array.isArray(data.episodes) ? data.episodes : [];
}

export async function getStream(
  mediaType: MediaType,
  id: number | string,
  season?: number,
  episode?: number,
): Promise<StreamPayload> {
  const params = new URLSearchParams({ mediaType, id: String(id) });
  if (mediaType === 'tv' && season != null && episode != null) {
    params.set('season', String(season));
    params.set('episode', String(episode));
  }
  const data = await requestJson<StreamPayload>(
    `/api/cinebox/stream?${params.toString()}`,
    35_000,
  );
  return { ...data, candidates: Array.isArray(data.candidates) ? data.candidates : [] };
}
