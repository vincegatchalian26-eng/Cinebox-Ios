import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_CLEARANCE } from '../../components/glass-tab-bar';
import { Icon, type IconName } from '../../components/icon';
import { useAccount } from '../../lib/account';
import { useSaved } from '../../lib/saved';
import { colors, fonts, radii, spacing } from '../../lib/theme';

const BROWSE_ROWS: { kind: 'movie' | 'tv' | 'animation'; label: string; detail: string; icon: IconName }[] = [
  { kind: 'movie', label: 'Films', detail: 'Feature films, poster by poster', icon: 'film-outline' },
  { kind: 'tv', label: 'Series', detail: 'Long-form shows and their episodes', icon: 'tv-outline' },
  { kind: 'animation', label: 'Animation', detail: 'Animated films and series', icon: 'sparkles-outline' },
];

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const saved = useSaved();
  const account = useAccount();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const confirmClear = () => {
    if (!saved.items.length) return;
    const clear = () => saved.clearSaved();
    if (Platform.OS === 'web') {
      const webConfirm = (globalThis as { confirm?: (message: string) => boolean }).confirm;
      if (!webConfirm || webConfirm(`Clear all ${saved.items.length} titles from My List?`)) clear();
      return;
    }
    Alert.alert('Clear My List?', `This removes all ${saved.items.length} saved titles from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clear },
    ]);
  };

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
          More
        </Text>

        <Text style={styles.kicker}>Browse</Text>
        <View style={styles.card}>
          {BROWSE_ROWS.map((row, index) => (
            <Pressable
              key={row.kind}
              onPress={() => router.push({ pathname: '/browse', params: { kind: row.kind } } as Href)}
              accessibilityRole="button"
              accessibilityLabel={row.label}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.pressed]}
            >
              <View style={styles.rowIcon}>
                <Icon name={row.icon} size={19} color={colors.redDeep} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Text style={styles.rowDetail}>{row.detail}</Text>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.kicker}>Account</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => router.push('/preferences')}
            accessibilityRole="button"
            accessibilityLabel={
              account.profile ? `Your picks, signed in as ${account.profile.name}` : 'Your picks, browsing as guest'
            }
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}>
              <Icon name="person-circle-outline" size={19} color={colors.redDeep} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>{account.profile ? account.profile.name : 'Browsing as guest'}</Text>
              <Text style={styles.rowDetail}>
                {account.profile
                  ? `${account.profile.email} · stored on this device`
                  : 'Sign in next time to keep your picks and your list'}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
          <View style={styles.rowDivider} />
          <Pressable
            onPress={() => router.push('/preferences')}
            accessibilityRole="button"
            accessibilityLabel="Your picks"
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}>
              <Icon name="sparkles-outline" size={19} color={colors.redDeep} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Your picks</Text>
              <Text style={styles.rowDetail}>Choose the genres your home screen follows</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
          {account.guest ? (
            <>
              <View style={styles.rowDivider} />
              <Pressable
                onPress={() => router.replace('/login')}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowIcon}>
                  <Icon name="log-in-outline" size={19} color={colors.redDeep} />
                </View>
                <Text style={[styles.rowLabel, styles.destructive]}>Sign in</Text>
              </Pressable>
            </>
          ) : account.profile ? (
            <>
              <View style={styles.rowDivider} />
              <Pressable
                onPress={() => void account.signOut()}
                accessibilityRole="button"
                accessibilityLabel="Sign out"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowIcon}>
                  <Icon name="log-out-outline" size={19} color={colors.redDeep} />
                </View>
                <Text style={[styles.rowLabel, styles.destructive]}>Sign out</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        <View style={styles.disclaimer} accessibilityLabel="No data collected">
          <Icon name="shield-checkmark-outline" size={18} color={colors.inkSoft} />
          <View style={styles.rowText}>
            <Text style={styles.disclaimerTitle}>No data collected</Text>
            <Text style={styles.disclaimerBody}>
              CineBox does not collect, track, sell or share your data. Your profile and My List stay on
              this phone and are never uploaded.
            </Text>
          </View>
        </View>

        <Text style={styles.kicker}>Your library</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => router.navigate('/my-list')}
            accessibilityRole="button"
            accessibilityLabel={`My List, ${saved.items.length} saved`}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}>
              <Icon name="bookmark-outline" size={19} color={colors.redDeep} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>My List</Text>
              <Text style={styles.rowDetail}>
                {saved.ready
                  ? `${saved.items.length} ${saved.items.length === 1 ? 'title' : 'titles'} saved on this device`
                  : 'Loading your saved titles…'}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
          {saved.ready && saved.items.length > 0 ? (
            <>
              <View style={styles.rowDivider} />
              <Pressable
                onPress={confirmClear}
                accessibilityRole="button"
                accessibilityLabel="Clear My List"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowIcon}>
                  <Icon name="trash-outline" size={19} color={colors.redDeep} />
                </View>
                <Text style={[styles.rowLabel, styles.destructive]}>Clear My List</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        <Text style={styles.kicker}>About</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => router.push('/whats-new')}
            accessibilityRole="button"
            accessibilityLabel={`What's new in version ${version}`}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowIcon}>
              <Icon name="newspaper-outline" size={19} color={colors.redDeep} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>What&apos;s new</Text>
              <Text style={styles.rowDetail}>See what changed in version {version}</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
        </View>

        <Text style={styles.footnote}>CineBox {version} · iPhone edition</Text>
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
  kicker: {
    marginTop: 24,
    marginBottom: 10,
    marginLeft: 4,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.3,
    color: colors.muted,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: radii.lg,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  row: {
    minHeight: 62,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink,
  },
  rowDetail: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
  },
  destructive: {
    color: colors.redDeep,
    flex: 1,
  },
  disclaimer: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  disclaimerTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
  },
  disclaimerBody: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
  },
  pressed: {
    backgroundColor: colors.paper,
  },
  footnote: {
    marginTop: 26,
    textAlign: 'center',
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.muted,
  },
});
