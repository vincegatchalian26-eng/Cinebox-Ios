import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { colors, fonts, radii, spacing } from '../lib/theme';
import { Icon, type IconName } from './icon';

export function SkeletonBlock({
  width,
  height,
  radius = radii.sm,
  tone = 'paper',
  style,
}: {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  tone?: 'paper' | 'night';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          width: width ?? '100%',
          height,
          borderRadius: radius,
          backgroundColor: tone === 'night' ? colors.skeletonNight : colors.skeleton,
        },
        style,
      ]}
    />
  );
}

export function ScreenMessage({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  tone = 'paper',
}: {
  icon: IconName;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'paper' | 'night';
}) {
  const night = tone === 'night';
  return (
    <View style={styles.message}>
      <View style={[styles.messageIcon, night && styles.messageIconNight]}>
        <Icon name={icon} size={24} color={night ? colors.white : colors.redDeep} />
      </View>
      <Text style={[styles.messageTitle, night && styles.messageTitleNight]}>{title}</Text>
      {body ? <Text style={[styles.messageBody, night && styles.messageBodyNight]}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorMessage({
  message,
  onRetry,
  tone = 'paper',
}: {
  message: string;
  onRetry: () => void;
  tone?: 'paper' | 'night';
}) {
  return (
    <ScreenMessage
      icon="alert-circle-outline"
      title="Couldn't load this"
      body={message}
      actionLabel="Try again"
      onAction={onRetry}
      tone={tone}
    />
  );
}

export function PosterGridSkeleton({ cardWidth, count = 6 }: { cardWidth: number; count?: number }) {
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={{ width: cardWidth }}>
          <SkeletonBlock height={cardWidth * 1.4} radius={radii.md} />
          <SkeletonBlock height={11} width="82%" style={{ marginTop: 9 }} />
          <SkeletonBlock height={9} width="48%" style={{ marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  pressed: {
    opacity: 0.72,
  },
  message: {
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: 40,
    gap: spacing.sm,
  },
  messageIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: spacing.xs,
  },
  messageIconNight: {
    backgroundColor: colors.nightRaised,
    borderColor: colors.nightLine,
  },
  messageTitle: {
    fontFamily: fonts.serif,
    fontSize: 25,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'center',
  },
  messageTitleNight: {
    color: colors.white,
  },
  messageBody: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  messageBodyNight: {
    color: colors.onNightMuted,
  },
  actionButton: {
    marginTop: spacing.sm,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});
