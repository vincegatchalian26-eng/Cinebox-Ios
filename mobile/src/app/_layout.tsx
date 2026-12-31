import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootLoading } from '../components/boot-loading';
import { AccountProvider, useAccount } from '../lib/account';
import { PreferencesProvider, usePreferences } from '../lib/preferences';
import { SavedProvider } from '../lib/saved';
import { SubtitleStyleProvider } from '../lib/subtitle-style';
import { colors, layout, shadows } from '../lib/theme';
import { CURRENT_VERSION, readSeenVersion } from '../lib/whats-new';
import '../global.css';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const segments = useSegments() as string[];
  const isWatch = segments.includes('watch');
  const [loaded, error] = useFonts({
    'Archivo-400': require('../../assets/fonts/Archivo-400.ttf'),
    'Archivo-500': require('../../assets/fonts/Archivo-500.ttf'),
    'Archivo-600': require('../../assets/fonts/Archivo-600.ttf'),
    'Archivo-700': require('../../assets/fonts/Archivo-700.ttf'),
    'Archivo-800': require('../../assets/fonts/Archivo-800.ttf'),
  });

  const fontsReady = Boolean(loaded || error);
  const [bootDone, setBootDone] = useState(false);
  const finishBoot = useCallback(() => setBootDone(true), []);

  useEffect(() => {
    if (fontsReady) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsReady]);

  return (
    <SafeAreaProvider>
      {fontsReady ? (
        <SavedProvider>
          <AccountProvider>
            <PreferencesProvider>
              <SubtitleStyleProvider>
                <SessionGate />
                <View style={styles.page}>
                  <View style={[styles.shell, isWatch && styles.shellFull]}>
                    <StatusBar style="dark" />
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        contentStyle: { backgroundColor: colors.paper },
                        animation: 'slide_from_right',
                      }}
                    >
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="title/[mediaType]/[id]" />
                      <Stack.Screen name="watch/[mediaType]/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: colors.black } }} />
                      <Stack.Screen name="browse" />
                      <Stack.Screen name="login" />
                      <Stack.Screen name="preferences" options={{ animation: 'fade' }} />
                      <Stack.Screen name="whats-new" options={{ animation: 'fade' }} />
                      <Stack.Screen name="+not-found" />
                    </Stack>
                  </View>
                </View>
              </SubtitleStyleProvider>
            </PreferencesProvider>
          </AccountProvider>
        </SavedProvider>
      ) : null}
      {!bootDone ? <BootLoading ready={fontsReady} onDone={finishBoot} /> : null}
    </SafeAreaProvider>
  );
}

function SessionGate() {
  const account = useAccount();
  const preferences = usePreferences();
  const segments = useSegments() as string[];
  const router = useRouter();
  const route = segments[0];
  const [versionReady, setVersionReady] = useState(false);
  const [versionSeen, setVersionSeen] = useState(false);

  useEffect(() => {
    let alive = true;
    readSeenVersion()
      .then((seen) => {
        if (alive) setVersionSeen(seen === CURRENT_VERSION);
      })
      .finally(() => {
        if (alive) setVersionReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!account.ready || !preferences.ready || !versionReady) return;
    let cancelled = false;
    (async () => {
      if (!versionSeen) {
        const seen = (await readSeenVersion()) === CURRENT_VERSION;
        if (cancelled) return;
        if (seen) {
          setVersionSeen(true);
        } else if (route !== 'whats-new') {
          router.replace('/whats-new');
        }
        return;
      }
      if (!account.signedIn) {
        if (route !== 'login') router.replace('/login');
        return;
      }
      if ((account.profile || account.guest) && !preferences.done) {
        if (route !== 'preferences') router.replace('/preferences');
        return;
      }
      if (route === 'login') router.replace('/');
    })();
    return () => {
      cancelled = true;
    };
  }, [
    account.ready,
    account.signedIn,
    account.profile,
    account.guest,
    preferences.ready,
    preferences.done,
    versionReady,
    versionSeen,
    route,
    router,
  ]);

  return null;
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? colors.pageBackdrop : colors.paper,
    alignItems: 'center',
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    backgroundColor: colors.paper,
    overflow: 'hidden',
    ...(Platform.OS === 'web' ? shadows.bar : null),
  },
  shellFull: {
    maxWidth: '100%',
  },
});
