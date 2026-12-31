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

import { sha256Hex } from './hash';

const PROFILES_STORE = 'cinebox:profiles:v1';
const SESSION_STORE = 'cinebox:session:v1';

export interface AccountProfile {
  name: string;
  email: string;
}

interface StoredAccount {
  name: string;
  email: string;
  salt: string;
  hash: string;
}

interface Session {
  email?: string;
  guest?: boolean;
}

type AccountResult = { ok: true } | { ok: false; error: string };

interface AccountContextValue {
  profile: AccountProfile | null;
  guest: boolean;
  ready: boolean;
  signedIn: boolean;
  createAccount: (name: string, email: string, password: string) => Promise<AccountResult>;
  signIn: (email: string, password: string) => Promise<AccountResult>;
  continueAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

async function readAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(PROFILES_STORE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) ? parsed.filter((entry) => entry && entry.email && entry.hash) : [];
  } catch {
    return [];
  }
}

async function writeAccounts(accounts: StoredAccount[]): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILES_STORE, JSON.stringify(accounts));
  } catch {
    // The in-memory session still works when storage is unavailable.
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function newSalt(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [guest, setGuest] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [accounts, rawSession] = await Promise.all([
        readAccounts(),
        AsyncStorage.getItem(SESSION_STORE).catch(() => null),
      ]);
      if (!alive) return;
      if (rawSession) {
        try {
          const session = JSON.parse(rawSession) as Session;
          if (session.guest) setGuest(true);
          else if (session.email) {
            const match = accounts.find((entry) => entry.email === normalizeEmail(session.email ?? ''));
            if (match) setProfile({ name: match.name, email: match.email });
          }
        } catch {
          // Ignore an unreadable session and start signed out.
        }
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const persistSession = useCallback(async (session: Session | null) => {
    try {
      if (session) await AsyncStorage.setItem(SESSION_STORE, JSON.stringify(session));
      else await AsyncStorage.removeItem(SESSION_STORE);
    } catch {
      // Keep the in-memory session usable when persistence fails.
    }
  }, []);

  const createAccount = useCallback(
    async (name: string, email: string, password: string): Promise<AccountResult> => {
      const cleanName = name.trim();
      const cleanEmail = normalizeEmail(email);
      if (cleanName.length < 2) return { ok: false, error: 'Enter your name.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }
      if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
      const accounts = await readAccounts();
      if (accounts.some((entry) => entry.email === cleanEmail)) {
        return { ok: false, error: 'An account with that email already exists. Sign in instead.' };
      }
      const salt = newSalt();
      const account: StoredAccount = {
        name: cleanName,
        email: cleanEmail,
        salt,
        hash: sha256Hex(`${salt}:${password}`),
      };
      await writeAccounts([...accounts, account]);
      setProfile({ name: cleanName, email: cleanEmail });
      setGuest(false);
      await persistSession({ email: cleanEmail });
      return { ok: true };
    },
    [persistSession],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AccountResult> => {
      const cleanEmail = normalizeEmail(email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }
      if (!password) return { ok: false, error: 'Enter your password.' };
      const accounts = await readAccounts();
      const match = accounts.find((entry) => entry.email === cleanEmail);
      if (!match) return { ok: false, error: 'No account on this device uses that email. Create one instead.' };
      if (sha256Hex(`${match.salt}:${password}`) !== match.hash) {
        return { ok: false, error: 'That password does not match this account.' };
      }
      setProfile({ name: match.name, email: match.email });
      setGuest(false);
      await persistSession({ email: match.email });
      return { ok: true };
    },
    [persistSession],
  );

  const continueAsGuest = useCallback(async () => {
    setProfile(null);
    setGuest(true);
    await persistSession({ guest: true });
  }, [persistSession]);

  const signOut = useCallback(async () => {
    setProfile(null);
    setGuest(false);
    await persistSession(null);
  }, [persistSession]);

  const value = useMemo<AccountContextValue>(
    () => ({
      profile,
      guest,
      ready,
      signedIn: Boolean(profile) || guest,
      createAccount,
      signIn,
      continueAsGuest,
      signOut,
    }),
    [profile, guest, ready, createAccount, signIn, continueAsGuest, signOut],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount must be used inside AccountProvider');
  return context;
}
