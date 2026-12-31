import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const SEEN_STORE = 'cinebox:seen-version:v1';

export interface ReleaseNote {
  version: string;
  notes: string[];
}

export const CURRENT_VERSION = Constants.expoConfig?.version ?? '1.1.0';

export const RELEASES: ReleaseNote[] = [
  {
    version: '1.1.0',
    notes: [
      'Sign in when the app opens, or browse as a guest.',
      'Pick the genres you love and home builds shelves around them.',
      'Red rating stars across the app.',
      'Subtitles now let you choose size (S, M, L, XL) and background (None, Dim, Box).',
      'A new loading screen on the player with your logo.',
      'Fullscreen turns to landscape and fills the whole screen.',
      'Next episode button on TV shows, and episode preview cards.',
      'New Archivo type throughout.',
    ],
  },
  {
    version: '1.0.0',
    notes: ['First release of CineBox for iOS.'],
  },
];

export function previousRelease(version: string): ReleaseNote | null {
  const index = RELEASES.findIndex((release) => release.version === version);
  if (index < 0) return null;
  return RELEASES[index + 1] ?? null;
}

export async function readSeenVersion(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(SEEN_STORE);
  } catch {
    return null;
  }
}

export async function markVersionSeen(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SEEN_STORE, version);
  } catch {
    // The welcome screen simply shows again next launch when storage fails.
  }
}
