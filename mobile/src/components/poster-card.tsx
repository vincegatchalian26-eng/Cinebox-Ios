import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { assetUrl } from '../lib/api';
import { formatRating, formatYear, mediaLabel } from '../lib/format';
import { colors, fonts, radii, spacing } from '../lib/theme';
import type { TitleSummary } from '../lib/types';
import { IconButton, useFocusRing } from './controls';
import { Icon } from './icon';

interface PosterCardProps {
  item: TitleSummary;
  width: number;
  tone?: 'paper' | 'night';
  onRemove?: () => void;
}

export function PosterCard({ item, width, tone = 'paper', onRemove }: PosterCardProps) {
  const night = tone === 'night';
  const { focusProps, focusStyle } = useFocusRing(tone);
  const rating = formatRating(item.rating);
  const year = formatYear(item.year);
  const meta = [year, mediaLabel(item.mediaType)].filter(Boolean).join(' · ');
  const poster = assetUrl(item.poster);

  return (
    <View style={{ width }}>
      <Pressable
        {...focusProps}
        onPress={() =>
          router.push({
            pathname: '/title/[mediaType]/[id]',
            params: { mediaType: item.mediaType, id: String(item.id) },
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`${item.title}${rating ? `, rated ${rating}` : ''}${meta ? `, ${meta}` : ''}`}
        style={({ pressed }) => [styles.card, focusStyle, pressed && styles.pressed]}
      >
        <View style={[styles.posterWrap, { height: width * 1.4 }, night && styles.posterWrapNight]}>
          {poster ? (
            <Image
              source={{ uri: poster }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={180}
              accessibilityLabel={`${item.title} poster`}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.fallbackPoster]}>
              <Icon name={item.mediaType === 'tv' ? 'tv-outline' : 'film-outline'} size={26} color={colors.faint} />
            </View>
          )}
          {rating ? (
            <View style={styles.score}>
              <Icon name="star" size={10} color={colors.white} />
              <Text style={styles.scoreText}>{rating}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.title, night && styles.titleNight]} numberOfLines={2}>
          {item.title}
        </Text>
        {meta ? (
          <Text style={[styles.meta, night && styles.metaNight]} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </Pressable>
      {onRemove ? (
        <IconButton
          variant="solid"
          icon="close"
          iconSize={14}
          onPress={onRemove}
          accessibilityLabel={`Remove ${item.title} from My List`}
          hitSlop={8}
          style={styles.removeButton}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: radii.md,
  },
  pressed: {
    opacity: 0.78,
  },
  posterWrap: {
    width: '100%',
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.segmentTrack,
  },
  posterWrapNight: {
    backgroundColor: colors.nightRaised,
  },
  fallbackPoster: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    height: 24,
    paddingHorizontal: spacing.sm,
    paddingLeft: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0B0A0A',
  },
  scoreText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  title: {
    marginTop: spacing.sm,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: -0.06,
    color: colors.ink,
  },
  titleNight: {
    color: colors.white,
  },
  meta: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.muted,
  },
  metaNight: {
    color: colors.nightMuted,
  },
  removeButton: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
});
