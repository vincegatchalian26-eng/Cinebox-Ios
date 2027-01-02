import { MIN_SHELF_GENRES, normalizeShelfGenres } from "./genres";

export interface LocalProfile {
  name: string;
  email: string;
}

export interface ShelfState {
  onboarded: boolean;
  profile: LocalProfile | null;
  genres: string[];
}

export const GENRE_SHELF_EVENT = "cinebox:genre-shelf";
export const OPEN_SHELVES_EVENT = "cinebox:open-shelves";

const STORAGE_KEY = "cinebox:genre-shelf:v1";

const EMPTY_STATE: ShelfState = { onboarded: false, profile: null, genres: [] };

function cleanProfile(value: unknown): LocalProfile | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<LocalProfile>;
  if (typeof candidate.name !== "string" || typeof candidate.email !== "string") return null;
  const name = candidate.name.trim().slice(0, 60);
  const email = candidate.email.trim().slice(0, 120);
  if (name.length < 1 || !email.includes("@")) return null;
  return { name, email };
}

export function getShelfState(): ShelfState {
  if (typeof window === "undefined") return { ...EMPTY_STATE, genres: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE, genres: [] };
    const parsed = JSON.parse(raw) as Partial<ShelfState>;
    const genres = normalizeShelfGenres(parsed.genres);
    return {
      onboarded: parsed.onboarded === true,
      profile: cleanProfile(parsed.profile),
      genres,
    };
  } catch {
    return { ...EMPTY_STATE, genres: [] };
  }
}

function writeState(state: ShelfState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The in-memory React state still reflects the choice when storage is unavailable.
  }
  window.dispatchEvent(new Event(GENRE_SHELF_EVENT));
}

export function saveShelfProfile(profile: LocalProfile): ShelfState {
  const current = getShelfState();
  const next: ShelfState = {
    ...current,
    profile: cleanProfile(profile),
  };
  writeState(next);
  return next;
}

export function saveShelfGenres(ids: string[]): ShelfState {
  const current = getShelfState();
  const genres = normalizeShelfGenres(ids);
  if (genres.length < MIN_SHELF_GENRES) {
    return current;
  }
  const next: ShelfState = {
    ...current,
    genres,
    onboarded: true,
  };
  writeState(next);
  return next;
}

export function shelfReady(state: ShelfState): boolean {
  return state.onboarded && state.genres.length >= MIN_SHELF_GENRES;
}

export function openShelfPicker() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_SHELVES_EVENT));
}
