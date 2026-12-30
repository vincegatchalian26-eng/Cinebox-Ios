import type { ProgressEntry, SavedTitle } from "./types";

const LIST_KEY = "cinebox:list:v1";
const PROGRESS_KEY = "cinebox:progress:v1";
export const LIBRARY_EVENT = "cinebox:library";

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readArray<T>(key: string): T[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeArray<T>(key: string, value: T[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(LIBRARY_EVENT));
  } catch {
    // Storage can be full or blocked in private browsing; the UI stays usable.
  }
}

export function readList(): SavedTitle[] {
  return readArray<SavedTitle>(LIST_KEY).filter(
    (entry) => entry && (entry.mediaType === "movie" || entry.mediaType === "tv") && Number.isFinite(entry.id),
  );
}

export function isInList(mediaType: string, id: number): boolean {
  return readList().some((entry) => entry.mediaType === mediaType && entry.id === id);
}

export function toggleInList(entry: SavedTitle): boolean {
  const current = readList();
  const exists = current.some((item) => item.mediaType === entry.mediaType && item.id === entry.id);
  const next = exists
    ? current.filter((item) => !(item.mediaType === entry.mediaType && item.id === entry.id))
    : [entry, ...current];
  writeArray(LIST_KEY, next);
  return !exists;
}

export function removeFromList(mediaType: string, id: number): void {
  writeArray(
    LIST_KEY,
    readList().filter((item) => !(item.mediaType === mediaType && item.id === id)),
  );
}

export function readProgress(): ProgressEntry[] {
  return readArray<ProgressEntry>(PROGRESS_KEY).filter(
    (entry) =>
      entry &&
      (entry.mediaType === "movie" || entry.mediaType === "tv") &&
      Number.isFinite(entry.id) &&
      Number.isFinite(entry.currentTime) &&
      Number.isFinite(entry.duration) &&
      entry.duration > 0 &&
      entry.currentTime > 5 &&
      entry.currentTime < entry.duration - 20,
  );
}

export function saveProgress(entry: ProgressEntry): void {
  const current = readProgress().filter(
    (item) =>
      !(
        item.mediaType === entry.mediaType &&
        item.id === entry.id &&
        item.season === entry.season &&
        item.episode === entry.episode
      ),
  );
  const next = [entry, ...current].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 20);
  writeArray(PROGRESS_KEY, next);
}

export function clearProgress(): void {
  writeArray(PROGRESS_KEY, []);
}

export function clearList(): void {
  writeArray(LIST_KEY, []);
}

export function removeProgress(mediaType: string, id: number, season: number, episode: number): void {
  const next = readProgress().filter(
    (item) =>
      !(item.mediaType === mediaType && item.id === id && item.season === season && item.episode === episode),
  );
  writeArray(PROGRESS_KEY, next);
}

export function findProgress(mediaType: string, id: number, season = 0, episode = 0): ProgressEntry | null {
  return (
    readProgress().find(
      (item) =>
        item.mediaType === mediaType &&
        item.id === id &&
        item.season === season &&
        item.episode === episode,
    ) || null
  );
}
