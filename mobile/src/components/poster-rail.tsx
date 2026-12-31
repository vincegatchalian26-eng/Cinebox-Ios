import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, fonts } from '../lib/theme';
import type { TitleSummary } from '../lib/types';
import { PosterCard } from './poster-card';

interface PosterRailProps {
  title: string;
  items: TitleSummary[];
  onSeeAll?: () => void;
  tone?: 'paper' | 'night';
  cardWidth?: number;
  fit?: boolean;
}

export function PosterRail({ title, items, onSeeAll, tone = 'paper', cardWidth = 118, fit = false }: PosterRailProps) {
  const night = tone === 'night';
  const { width } = useWindowDimensions();
  if (!items.length) return null;
  const fadeColor = night ? colors.black : colors.paper;
  const fitWidth = Math.max(88, (Math.min(width, 480) - 40 - 24) / 3);
  const grid = fit || width >= 700;
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={[styles.heading, night && styles.headingNight]}>{title}</Text>
        {onSeeAll ? (
          <Pressable
            onPress={onSeeAll}
            accessibilityRole="button"
            accessibilityLabel={`See all ${title}`}
            hitSlop={12}
            style={({ pressed }) => [styles.seeButton, pressed && styles.pressed]}
          >
            <Text style={[styles.see, night && styles.seeNight]}>See all</Text>
          </Pressable>
        ) : null}
      </View>
      {grid ? (
        <View style={styles.fitRow}>
          {items.slice(0, 3).map((item) => (
            <PosterCard key={`${item.mediaType}-${item.id}`} item={item} width={fitWidth} tone={tone} />
          ))}
        </View>
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rail}
            decelerationRate="fast"
          >
            {items.map((item) => (
              <PosterCard key={`${item.mediaType}-${item.id}`} item={item} width={cardWidth} tone={tone} />
            ))}
          </ScrollView>
          <LinearGradient
            colors={[`${fadeColor}00`, fadeColor]}
            style={styles.fade}
            pointerEvents="none"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  heading: {
    fontFamily: fonts.serif,
    fontSize: 23,
    lineHeight: 26,
    letterSpacing: -0.18,
    color: colors.ink,
    flexShrink: 1,
  },
  headingNight: {
    color: colors.white,
  },
  seeButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  see: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.redDeep,
  },
  seeNight: {
    color: colors.redBright,
  },
  pressed: {
    opacity: 0.7,
  },
  fitRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
  },
  rail: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 2,
  },
  fade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 26,
  },
});
