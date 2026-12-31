import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'cinebox:picks:v1';

interface StoredPicks {
  picks: number[];
  done: boolean;
}

interface PreferencesContextValue {
  picks: number[];
  done: boolean;
  ready: boolean;
  savePicks: (ids: number[]) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [picks, setPicks] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as StoredPicks;
        if (Array.isArray(parsed?.picks)) {
          setPicks(parsed.picks.filter((id) => typeof id === 'number'));
          setDone(Boolean(parsed.done));
        }
      })
      .catch(() => {
        // Start with no picks when the store is unreadable.
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const savePicks = useCallback(async (ids: number[]) => {
    const unique = Array.from(new Set(ids));
    setPicks(unique);
    setDone(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ picks: unique, done: true }));
    } catch {
      // The in-memory picks still drive home for this session.
    }
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({ picks, done, ready, savePicks }),
    [picks, done, ready, savePicks],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider');
  return context;
}
