import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/icon';
import { PosterCard } from '../components/poster-card';
import { ErrorMessage, PosterGridSkeleton, ScreenMessage } from '../components/ui';
import { filterByKind, getCatalogue } from '../lib/api';
import { colors, fonts, layout, radii, spacing } from '../lib/theme';
import type { BrowseKind } from '../lib/types';
import { useAsync } from '../lib/use-async';

const TITLES: Record<BrowseKind, { title: string; sub: string }> = {
  all: { title: 'All titles', sub: 'Everything in the gallery, newest first.' },
  movie: { title: 'Films', sub: 'Feature films to settle into.' },
  tv: { title: 'Series', sub: 'Shows with episodes to work through.' },
  animation: { title: 'Animation', sub: 'Animated films and series.' },
};

function parseKind(value: string | string[] | undefined): BrowseKind {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'movie' || raw === 'tv' || raw === 'animation' ? raw : 'all';
}

export default function BrowseScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = parseKind(params.kind);
  const meta = TITLES[kind];
  const cardWidth = (Math.min(width, layout.maxWidth) - spacing.xl * 2 - spacing.md) / 2;
  const { data, error, loading, reload } = useAsync(async () => {
    const items = await getCatalogue(kind);
    return filterByKind(items, kind);
  }, [kind]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.eyebrow}>Browse</Text>
        <View style={styles.backSpacer} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: spacing.xl,
        }}
      >
        <Text style={styles.heading} accessibilityRole="header">
          {meta.title}
        </Text>
        <Text style={styles.sub}>{meta.sub}</Text>

        {loading ? (
          <View style={{ marginTop: spacing.xl }}>
            <PosterGridSkeleton cardWidth={cardWidth} count={8} />
          </View>
        ) : error ? (
          <ErrorMessage message={error} onRetry={reload} />
        ) : !data || !data.length ? (
          <ScreenMessage icon="albums-outline" title="Nothing here yet." body="Try another shelf from the gallery." />
        ) : (
          <View style={styles.grid}>
            {data.map((item) => (
              <PosterCard key={`${item.mediaType}-${item.id}`} item={item} width={cardWidth} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  topBar: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  backSpacer: {
    width: 44,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.redDeep,
  },
  pressed: {
    opacity: 0.7,
  },
  heading: {
    marginTop: 8,
    fontFamily: fonts.serif,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: colors.ink,
  },
  sub: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.muted,
  },
  grid: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});
