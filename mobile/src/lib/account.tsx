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

const STORAGE_KEY = 'cinebox:account:v1';

export interface AccountProfile {
  name: string;
  email: string;
  savedAt: string;
}

interface AccountContextValue {
  profile: AccountProfile | null;
  ready: boolean;
  signIn: (name: string, email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as AccountProfile;
        if (parsed?.email) setProfile(parsed);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (name: string, email: string) => {
    const next: AccountProfile = { name: name.trim(), email: email.trim(), savedAt: new Date().toISOString() };
    setProfile(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The in-memory profile still works when storage is unavailable.
    }
  }, []);

  const signOut = useCallback(async () => {
    setProfile(null);
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing else to clear.
    }
  }, []);

  const value = useMemo(() => ({ profile, ready, signIn, signOut }), [profile, ready, signIn, signOut]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount must be used inside AccountProvider');
  return context;
}
