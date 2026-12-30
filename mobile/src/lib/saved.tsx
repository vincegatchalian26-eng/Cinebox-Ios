import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { MediaType, TitleSummary } from './types';

const STORAGE_KEY = 'cinebox:my-list:v1';

export interface SavedItem {
  key: string;
  id: number;
  mediaType: MediaType;
  title: string;
  poster?: string | null;
  year?: string | number | null;
  rating?: number | null;
  savedAt: number;
}

interface SavedContextValue {
  items: SavedItem[];
  ready: boolean;
  isSaved: (mediaType: MediaType, id: number) => boolean;
  toggleSaved: (item: TitleSummary) => void;
  removeSaved: (mediaType: MediaType, id: number) => void;
  clearSaved: () => void;
}

const SavedContext = createContext<SavedContextValue | null>(null);

function savedKey(mediaType: MediaType, id: number | string): string {
  return `${mediaType}-${id}`;
}

function toSavedItem(item: TitleSummary): SavedItem {
  return {
    key: savedKey(item.mediaType, item.id),
    id: item.id,
    mediaType: item.mediaType,
    title: item.title,
    poster: item.poster ?? null,
    year: item.year ?? null,
    rating: item.rating ?? null,
    savedAt: Date.now(),
  };
}

export function SavedProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as SavedItem[];
        if (Array.isArray(parsed)) setItems(parsed.filter((entry) => entry && entry.key));
      })
      .catch(() => {
        // A corrupt or unavailable store starts with an empty list.
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items)).catch(() => {
      // Keep the in-memory list usable even when persistence fails.
    });
  }, [items, ready]);

  const isSaved = useCallback(
    (mediaType: MediaType, id: number) =>
      items.some((entry) => entry.mediaType === mediaType && entry.id === id),
    [items],
  );

  const toggleSaved = useCallback((item: TitleSummary) => {
    setItems((previous) => {
      const key = savedKey(item.mediaType, item.id);
      if (previous.some((entry) => entry.key === key)) {
        return previous.filter((entry) => entry.key !== key);
      }
      return [toSavedItem(item), ...previous];
    });
    void Haptics.selectionAsync().catch(() => undefined);
  }, []);

  const removeSaved = useCallback((mediaType: MediaType, id: number) => {
    setItems((previous) =>
      previous.filter((entry) => !(entry.mediaType === mediaType && entry.id === id)),
    );
  }, []);

  const clearSaved = useCallback(() => setItems([]), []);

  const value = useMemo<SavedContextValue>(
    () => ({ items, ready, isSaved, toggleSaved, removeSaved, clearSaved }),
    [items, ready, isSaved, toggleSaved, removeSaved, clearSaved],
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const context = useContext(SavedContext);
  if (!context) throw new Error('useSaved must be used inside SavedProvider');
  return context;
}
