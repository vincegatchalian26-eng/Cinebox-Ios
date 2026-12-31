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

const STORAGE_KEY = 'cinebox:subtitle-style:v1';

export type SubtitleSize = 's' | 'm' | 'l' | 'xl';
export type SubtitleBg = 'none' | 'ghost' | 'box';

export const SUBTITLE_SIZES: { id: SubtitleSize; label: string; fontSize: number }[] = [
  { id: 's', label: 'S', fontSize: 13 },
  { id: 'm', label: 'M', fontSize: 15 },
  { id: 'l', label: 'L', fontSize: 18 },
  { id: 'xl', label: 'XL', fontSize: 22 },
];

export const SUBTITLE_BGS: { id: SubtitleBg; label: string; color: string | null }[] = [
  { id: 'none', label: 'None', color: null },
  { id: 'ghost', label: 'Dim', color: 'rgba(0,0,0,0.35)' },
  { id: 'box', label: 'Box', color: 'rgba(0,0,0,0.82)' },
];

interface SubtitleStyleContextValue {
  size: SubtitleSize;
  bg: SubtitleBg;
  setSize: (size: SubtitleSize) => void;
  setBg: (bg: SubtitleBg) => void;
  ready: boolean;
}

const SubtitleStyleContext = createContext<SubtitleStyleContextValue | null>(null);

export function SubtitleStyleProvider({ children }: { children: ReactNode }) {
  const [size, setSizeState] = useState<SubtitleSize>('m');
  const [bg, setBgState] = useState<SubtitleBg>('ghost');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as { size?: SubtitleSize; bg?: SubtitleBg };
        if (parsed?.size && SUBTITLE_SIZES.some((entry) => entry.id === parsed.size)) {
          setSizeState(parsed.size);
        }
        if (parsed?.bg && SUBTITLE_BGS.some((entry) => entry.id === parsed.bg)) {
          setBgState(parsed.bg);
        }
      })
      .catch(() => {
        // Defaults stay in place when the store is unreadable.
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: { size: SubtitleSize; bg: SubtitleBg }) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
      // The in-memory style still applies for this session.
    });
  }, []);

  const setSize = useCallback(
    (next: SubtitleSize) => {
      setSizeState(next);
      persist({ size: next, bg });
    },
    [bg, persist],
  );

  const setBg = useCallback(
    (next: SubtitleBg) => {
      setBgState(next);
      persist({ size, bg: next });
    },
    [size, persist],
  );

  const value = useMemo<SubtitleStyleContextValue>(
    () => ({ size, bg, setSize, setBg, ready }),
    [size, bg, setSize, setBg, ready],
  );

  return <SubtitleStyleContext.Provider value={value}>{children}</SubtitleStyleContext.Provider>;
}

export function useSubtitleStyle(): SubtitleStyleContextValue {
  const context = useContext(SubtitleStyleContext);
  if (!context) throw new Error('useSubtitleStyle must be used inside SubtitleStyleProvider');
  return context;
}

export function subtitleCueStyle(size: SubtitleSize, bg: SubtitleBg) {
  const fontSize = SUBTITLE_SIZES.find((entry) => entry.id === size)?.fontSize ?? 15;
  const color = SUBTITLE_BGS.find((entry) => entry.id === bg)?.color ?? 'rgba(0,0,0,0.35)';
  return {
    fontSize,
    lineHeight: Math.round(fontSize * 1.35),
    backgroundColor: color,
  };
}
