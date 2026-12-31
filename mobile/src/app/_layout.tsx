import { useFonts } from 'expo-font';
import { Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountProvider } from '../lib/account';
import { SavedProvider } from '../lib/saved';
import { colors, layout, shadows } from '../lib/theme';
import '../global.css';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const segments = useSegments() as string[];
  const isWatch = segments.includes('watch');
  const [loaded, error] = useFonts({
    InstrumentSerif: require('../../assets/fonts/InstrumentSerif-Regular.ttf'),
    'InstrumentSerif-Italic': require('../../assets/fonts/InstrumentSerif-Italic.ttf'),
    'InterTight-400': require('../../assets/fonts/InterTight-400.ttf'),
    'InterTight-500': require('../../assets/fonts/InterTight-500.ttf'),
    'InterTight-600': require('../../assets/fonts/InterTight-600.ttf'),
    'InterTight-700': require('../../assets/fonts/InterTight-700.ttf'),
    'InterTight-Italic-400': require('../../assets/fonts/InterTight-Italic-400.ttf'),
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <SavedProvider>
        <AccountProvider>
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
                <Stack.Screen name="+not-found" />
              </Stack>
            </View>
          </View>
        </AccountProvider>
      </SavedProvider>
    </SafeAreaProvider>
  );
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
