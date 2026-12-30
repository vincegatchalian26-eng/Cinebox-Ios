import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_CLEARANCE } from '../../components/glass-tab-bar';
import { Icon } from '../../components/icon';
import { PosterCard } from '../../components/poster-card';
import { ErrorMessage, PosterGridSkeleton, ScreenMessage } from '../../components/ui';
import { searchTitles } from '../../lib/api';
import { colors, fonts, layout, radii, spacing } from '../../lib/theme';
import { useAsync } from '../../lib/use-async';

const SUGGESTIONS = ['Dune', 'Avatar', 'Perfect Crown', 'Wildwood'];
const MIN_QUERY = 2;

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardWidth = (Math.min(width, layout.maxWidth) - spacing.xl * 2 - spacing.md) / 2;
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  const active = debounced.length >= MIN_QUERY;
  const { data, error, loading, reload } = useAsync(
    async () => (active ? searchTitles(debounced) : []),
    [debounced],
    { keepPrevious: true },
  );
  const results = data ?? [];

  return (
    <View style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
          paddingHorizontal: spacing.xl,
        }}
      >
        <Text style={styles.heading} accessibilityRole="header">
          Search
        </Text>
        <Text style={styles.sub}>Find a film, series or animation by name.</Text>

        <View style={styles.field}>
          <Icon name="search-outline" size={19} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Films, series, animation"
            placeholderTextColor={colors.faint}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="never"
            accessibilityLabel="Search titles"
            style={styles.input}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
            >
              <Icon name="close" size={15} color={colors.inkSoft} />
            </Pressable>
          ) : null}
        </View>

        {!active ? (
          <View style={styles.prompt}>
            <Text style={styles.promptTitle}>Start typing to search the gallery.</Text>
            <Text style={styles.promptBody}>Try one of these:</Text>
            <View style={styles.chips}>
              {SUGGESTIONS.map((suggestion) => (
                <Pressable
                  key={suggestion}
                  onPress={() => setQuery(suggestion)}
                  accessibilityRole="button"
                  accessibilityLabel={`Search for ${suggestion}`}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{suggestion}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : error && !results.length ? (
          <ErrorMessage message={error} onRetry={reload} />
        ) : loading && !results.length ? (
          <View style={{ marginTop: spacing.xl }}>
            <PosterGridSkeleton cardWidth={cardWidth} />
          </View>
        ) : !results.length ? (
          <ScreenMessage
            icon="search-outline"
            title={`No matches for “${debounced}”`}
            body="Check the spelling or try a shorter name."
          />
        ) : (
          <View style={{ marginTop: spacing.xl }}>
            <Text style={styles.count}>
              {results.length} {results.length === 1 ? 'title' : 'titles'} for “{debounced}”
            </Text>
            <View style={styles.grid}>
              {results.map((item) => (
                <PosterCard key={`${item.mediaType}-${item.id}`} item={item} width={cardWidth} />
              ))}
            </View>
          </View>
        )}

        {active && error && results.length ? (
          <Pressable onPress={reload} accessibilityRole="button" style={styles.inlineRetry}>
            <Text style={styles.inlineRetryText}>Couldn&apos;t refresh results. Tap to try again.</Text>
          </Pressable>
        ) : null}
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
  field: {
    marginTop: 18,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
    outlineStyle: 'none',
  } as never,
  clearButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.segmentTrack,
  },
  pressed: {
    opacity: 0.7,
  },
  prompt: {
    marginTop: 28,
  },
  promptTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 28,
    color: colors.ink,
  },
  promptBody: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 13.5,
    color: colors.muted,
  },
  chips: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.chipBorder,
  },
  chipText: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    color: colors.ink,
  },
  count: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.muted,
    marginBottom: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  inlineRetry: {
    marginTop: spacing.lg,
    minHeight: 44,
    justifyContent: 'center',
  },
  inlineRetryText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.redDeep,
  },
});
