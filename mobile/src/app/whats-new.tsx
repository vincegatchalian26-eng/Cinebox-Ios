import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '../components/brand';
import { colors, fonts, radii } from '../lib/theme';
import { CURRENT_VERSION, RELEASES, markVersionSeen, previousRelease } from '../lib/whats-new';

export default function WhatsNewScreen() {
  const insets = useSafeAreaInsets();
  const [leaving, setLeaving] = useState(false);
  const release = RELEASES.find((entry) => entry.version === CURRENT_VERSION) ?? RELEASES[0];
  const previous = previousRelease(release.version);
  const notes = release.notes;

  const close = async () => {
    if (leaving) return;
    setLeaving(true);
    await markVersionSeen(CURRENT_VERSION);
    setLeaving(false);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingHorizontal: 22,
          paddingBottom: 128 + insets.bottom,
        }}
      >
        <Brand size={26} />
        <View style={styles.versionRow}>
          <View style={styles.versionChip}>
            <Text style={styles.versionChipText}>Version {CURRENT_VERSION}</Text>
          </View>
          {previous ? (
            <Text style={styles.previousText}>after {previous.version}</Text>
          ) : (
            <Text style={styles.previousText}>first release</Text>
          )}
        </View>
        <Text style={styles.heading} accessibilityRole="header">
          What&apos;s new
        </Text>
        <Text style={styles.sub}>
          {previous
            ? `Here is what changed since version ${previous.version}:`
            : 'Everything in this release:'}
        </Text>

        <View style={styles.list}>
          {notes.map((note, index) => (
            <View key={`${release.version}-${index}`} style={styles.item}>
              <View style={styles.bullet} />
              <Text style={styles.itemText}>{note}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          onPress={close}
          disabled={leaving}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{leaving ? 'One moment…' : 'Continue'}</Text>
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
  versionRow: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.red,
  },
  versionChipText: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    letterSpacing: 0.2,
    color: colors.white,
  },
  previousText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.muted,
  },
  heading: {
    marginTop: 14,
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
  list: {
    marginTop: 18,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paperRaised,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
  },
  bullet: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.red,
    marginTop: 7,
  },
  itemText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkSoft,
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
  },
  button: {
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
  pressed: {
    opacity: 0.84,
  },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.white,
  },
});
