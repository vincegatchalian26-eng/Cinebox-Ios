import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '../components/brand';
import { Icon } from '../components/icon';
import { ErrorMessage } from '../components/ui';
import { assetUrl, getCatalogue, getHome } from '../lib/api';
import { collectTitles, genreTiles } from '../lib/genres';
import { usePreferences } from '../lib/preferences';
import { colors, fonts, radii } from '../lib/theme';
import { useAsync } from '../lib/use-async';

const MIN_PICKS = 3;

export default function PreferencesScreen() {
  const insets = useSafeAreaInsets();
  const preferences = usePreferences();
  const [selected, setSelected] = useState<number[] | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, error, loading, reload } = useAsync(async () => {
    const [catalogue, home] = await Promise.all([getCatalogue('all'), getHome().catch(() => null)]);
    const titles = [...catalogue, ...(home ? collectTitles(home) : [])];
    return genreTiles(titles);
  }, []);

  const picks = useMemo(() => selected ?? preferences.picks, [selected, preferences.picks]);
  const tiles = data ?? [];
  const enough = picks.length >= MIN_PICKS;

  const toggle = (id: number) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    setSelected(picks.includes(id) ? picks.filter((value) => value !== id) : [...picks, id]);
  };

  const finish = async () => {
    if (!enough || saving) return;
    setSaving(true);
    await preferences.savePicks(picks);
    setSaving(false);
    if (preferences.done && router.canGoBack()) router.back();
    else router.replace('/');
  };

  const skip = () => {
    if (preferences.done) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingHorizontal: 22,
          paddingBottom: 118 + insets.bottom,
        }}
      >
        <View style={styles.topRow}>
          <Brand size={26} />
          {preferences.done ? (
            <Pressable onPress={skip} accessibilityRole="button" accessibilityLabel="Close picks" hitSlop={10}>
              <Icon name="close" size={22} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.eyebrow} accessibilityRole="header">
          {preferences.done ? 'Your shelves' : 'CineBox'}
        </Text>
        <Text style={styles.heading}>
          {preferences.done ? 'Your shelves.' : 'Pick your shelves.'}
        </Text>
        <Text style={styles.sub}>
          {preferences.done
            ? `Add or remove genres, then save. Home reorders its shelves around ${MIN_PICKS} or more picks.`
            : `Tap ${MIN_PICKS} genres you actually watch. Home opens to poster shelves built from those picks.`}
        </Text>

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={colors.red} />
            <Text style={styles.stateText}>Loading genres…</Text>
          </View>
        ) : error || !data ? (
          <View style={styles.state}>
            <ErrorMessage message={error ?? 'Genres could not be loaded.'} onRetry={reload} tone="paper" />
          <Text style={styles.stateText}>Pick your shelves again in a moment.</Text>
          </View>
        ) : tiles.length === 0 ? (
          <View style={styles.state}>
            <Text style={styles.stateText}>No genres came back from the catalogue. Go back and try again.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {tiles.map((tile) => {
              const on = picks.includes(tile.id);
              return (
                <Pressable
                  key={tile.id}
                  onPress={() => toggle(tile.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={tile.name}
                  style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}
                >
                  <View style={styles.strip}>
                    {tile.posters.map((poster, index) => (
                      <Image
                        key={`${tile.id}-${index}`}
                        source={assetUrl(poster)}
                        style={styles.poster}
                        contentFit="cover"
                        transition={160}
                      />
                    ))}
                  </View>
                  <LinearGradient
                    colors={['rgba(7,7,7,0)', 'rgba(7,7,7,0.84)']}
                    locations={[0.3, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <Text style={styles.tileLabel} numberOfLines={1}>
                    {tile.name}
                  </Text>
                  <View style={[styles.tick, on && styles.tickOn]}>
                    {on ? <Icon name="checkmark" size={14} color={colors.white} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={styles.count}>
          {enough ? (
            <>
              <Text style={styles.countNum}>{picks.length}</Text> picked
            </>
          ) : (
            `Pick ${MIN_PICKS - picks.length} more`
          )}
        </Text>
        <Pressable
          onPress={finish}
          disabled={!enough || saving}
          accessibilityRole="button"
          accessibilityLabel="Choose genres"
          accessibilityState={{ disabled: !enough || saving }}
          style={({ pressed }) => [
            styles.start,
            (!enough || saving) && styles.startOff,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.startText}>{saving ? 'Saving…' : 'Choose genres'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    marginTop: 26,
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.red,
  },
  heading: {
    marginTop: 8,
    fontFamily: fonts.serif,
    fontSize: 34,
    lineHeight: 37,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  sub: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  state: {
    marginTop: 36,
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
  },
  grid: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48.5%',
    flexGrow: 1,
    height: 118,
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.nightRaised,
  },
  tileOn: {
    borderWidth: 2.5,
    borderColor: colors.red,
  },
  pressed: {
    opacity: 0.86,
  },
  strip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 2,
  },
  poster: {
    flex: 1,
    height: '100%',
  },
  tileLabel: {
    position: 'absolute',
    left: 12,
    bottom: 10,
    right: 12,
    fontFamily: fonts.serif,
    fontSize: 17,
    letterSpacing: -0.3,
    color: colors.white,
  },
  tick: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
    backgroundColor: 'rgba(7,7,7,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: {
    backgroundColor: colors.red,
    borderColor: colors.red,
  },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: 22,
    backgroundColor: colors.paperRaised,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  count: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.muted,
  },
  countNum: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.ink,
  },
  start: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startOff: {
    opacity: 0.45,
  },
  startText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.white,
  },
});
