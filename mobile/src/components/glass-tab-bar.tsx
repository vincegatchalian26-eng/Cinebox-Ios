import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radii, shadows } from '../lib/theme';
import { Icon, type IconName } from './icon';

const TABS: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  index: { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  search: { label: 'Search', icon: 'search-outline', activeIcon: 'search' },
  'my-list': { label: 'My List', icon: 'bookmark-outline', activeIcon: 'bookmark' },
  more: { label: 'More', icon: 'grid-outline', activeIcon: 'grid' },
};

export function GlassTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const routes = state.routes.filter((route) => TABS[route.name]);
  const bottom = Math.max(insets.bottom, 14);

  return (
    <View style={[styles.wrap, { paddingBottom: bottom }]} pointerEvents="box-none">
      <View style={styles.shadow}>
        <BlurView intensity={70} tint="light" style={styles.bar}>
          <View style={styles.tint} />
          {routes.map((route) => {
            const focused = state.routes[state.index]?.key === route.key;
            const meta = TABS[route.name];
            const options = descriptors[route.key]?.options;
            const label =
              typeof options?.tabBarAccessibilityLabel === 'string' ? options.tabBarAccessibilityLabel : meta.label;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  const event = emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    if (Platform.OS !== 'web') {
                      Haptics.selectionAsync().catch(() => undefined);
                    }
                    navigateToTab(route.key);
                  }
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
              >
                <Icon name={focused ? meta.activeIcon : meta.icon} size={21} color={focused ? colors.red : colors.muted} />
                <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

export const TAB_BAR_CLEARANCE = 104;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  shadow: {
    width: '100%',
    maxWidth: 444,
    borderRadius: radii.pill,
    ...shadows.bar,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 62,
    borderRadius: radii.pill,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  tint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.glass,
  },
  tab: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pressed: {
    opacity: 0.65,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.02,
    color: colors.muted,
  },
  labelActive: {
    fontFamily: fonts.semibold,
    color: colors.redDeep,
  },
});
