import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_CLEARANCE } from '../../components/glass-tab-bar';
import { PosterCard } from '../../components/poster-card';
import { PosterGridSkeleton, ScreenMessage } from '../../components/ui';
import { useSaved } from '../../lib/saved';
import { colors, fonts, layout, spacing } from '../../lib/theme';
import type { TitleSummary } from '../../lib/types';

export default function MyListScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardWidth = (Math.min(width, layout.maxWidth) - spacing.xl * 2 - spacing.md) / 2;
  const saved = useSaved();

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
          paddingHorizontal: spacing.xl,
        }}
      >
        <Text style={styles.heading} accessibilityRole="header">
          My List
        </Text>
        <Text style={styles.sub}>
          {saved.ready && saved.items.length
            ? `${saved.items.length} ${saved.items.length === 1 ? 'title' : 'titles'} saved on this device.`
            : 'Saved on this device, ready when you are.'}
        </Text>

        {!saved.ready ? (
          <View style={{ marginTop: spacing.xl }}>
            <PosterGridSkeleton cardWidth={cardWidth} count={4} />
          </View>
        ) : !saved.items.length ? (
          <ScreenMessage
            icon="bookmark-outline"
            title="Nothing saved yet."
            body="Tap the bookmark on any title and it will wait here, even offline."
            actionLabel="Browse the gallery"
            onAction={() => router.navigate('/')}
          />
        ) : (
          <View style={styles.grid}>
            {saved.items.map((entry) => (
              <PosterCard
                key={entry.key}
                item={entry as TitleSummary}
                width={cardWidth}
                onRemove={() => saved.removeSaved(entry.mediaType, entry.id)}
              />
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
  heading: {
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
