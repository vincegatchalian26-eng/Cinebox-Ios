import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '../../components/brand';
import { Icon } from '../../components/icon';
import { PosterRail } from '../../components/poster-rail';
import { TAB_BAR_CLEARANCE } from '../../components/glass-tab-bar';
import { ErrorMessage, SkeletonBlock } from '../../components/ui';
import { useAccount } from '../../lib/account';
import { assetUrl, getDetails, getHome } from '../../lib/api';
import { adaptHome, genreName } from '../../lib/genres';
import { usePreferences } from '../../lib/preferences';
import { displayCertification } from '../../lib/rating';
import { formatRating, formatRuntime, formatYear, mediaLabel } from '../../lib/format';
import { useSaved } from '../../lib/saved';
import { colors, fonts, radii, spacing, shadows } from '../../lib/theme';
import type { Details, Shelf } from '../../lib/types';
import { useAsync } from '../../lib/use-async';

function shelfKind(shelf: Shelf): 'all' | 'movie' | 'tv' {
  if (shelf.id.includes('tv') || shelf.id.includes('series')) return 'tv';
  if (shelf.id.includes('movie') || shelf.id.includes('film')) return 'movie';
  return 'all';
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const saved = useSaved();
  const account = useAccount();
  const preferences = usePreferences();
  const { data, error, loading, reload } = useAsync(async () => {
    const home = await getHome();
    const featured = home.hero?.featured;
    if (!featured) throw new Error('The home feed came back empty.');
    let details: Details | null = null;
    try {
      details = await getDetails(featured.mediaType, featured.id);
    } catch {
      details = null;
    }
    return { home, featured, details };
  }, []);

  const shelves = data ? adaptHome(data.home, preferences.picks) : [];
  const pickShelves = shelves.filter((shelf) => shelf.id.startsWith('pick-'));
  const restShelves = shelves.filter((shelf) => !shelf.id.startsWith('pick-'));
  const pickedNames = preferences.picks.map(genreName).filter((name): name is string => Boolean(name));

  const rail = (shelf: Shelf) => (
    <PosterRail
      key={shelf.id}
      title={shelf.title}
      items={shelf.items}
      fit={shelf.id.startsWith('pick-')}
      onSeeAll={() => router.push({ pathname: '/browse', params: { kind: shelfKind(shelf) } })}
    />
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
        }}
      >
        <View style={styles.nav}>
          <Brand size={29} />
          <View style={styles.navActions}>
            <Pressable
              onPress={() => router.navigate('/search')}
              accessibilityRole="button"
              accessibilityLabel="Search titles"
              style={({ pressed }) => [styles.glassButton, pressed && styles.pressed]}
            >
              <Icon name="search-outline" size={19} color={colors.ink} />
            </Pressable>
            <Pressable
              onPress={() => router.navigate('/more')}
              accessibilityRole="button"
              accessibilityLabel="More and library"
              style={({ pressed }) => [styles.avatarHit, pressed && styles.pressed]}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(account.profile?.name?.trim()?.[0] ?? 'G').toUpperCase()}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <HomeSkeleton />
        ) : error || !data ? (
          <ErrorMessage message={error ?? 'Something went wrong.'} onRetry={reload} />
        ) : (
          <>
            {pickedNames.length > 0 ? (
              <>
                <View style={styles.main}>
                  <Text style={styles.eyebrow}>Picked for you</Text>
                  <Text style={styles.headline} accessibilityRole="header">
                    Your <Text style={styles.headlineAccent}>shelves</Text>.
                  </Text>
                  <View style={styles.picksRow}>
                    {pickedNames.map((name) => (
                      <View key={name} style={styles.genreChip}>
                        <Text style={styles.genreChipText}>{name}</Text>
                      </View>
                    ))}
                    <Pressable
                      onPress={() => router.push('/preferences')}
                      accessibilityRole="button"
                      accessibilityLabel="Edit genres"
                      hitSlop={8}
                      style={({ pressed }) => [styles.editPicks, pressed && styles.pressed]}
                    >
                      <Text style={styles.editPicksText}>Edit genres</Text>
                    </Pressable>
                  </View>
                </View>

                {pickShelves.map(rail)}

                <View style={styles.featuredWrap}>
                  <Text style={styles.sectionLabel}>Featured tonight</Text>
                  <FeaturedCard
                    featured={data.featured}
                    details={data.details}
                    saved={saved.isSaved(data.featured.mediaType, data.featured.id)}
                    onToggleSaved={() => saved.toggleSaved(data.featured)}
                  />
                </View>

                {restShelves.map(rail)}
              </>
            ) : (
              <>
                <View style={styles.main}>
                  <Text style={styles.headline} accessibilityRole="header">
                    Watch what{'\n'}
                    <Text style={styles.headlineAccent}>catches</Text> you.
                  </Text>
                  <FeaturedCard
                    featured={data.featured}
                    details={data.details}
                    saved={saved.isSaved(data.featured.mediaType, data.featured.id)}
                    onToggleSaved={() => saved.toggleSaved(data.featured)}
                  />
                </View>
                {shelves.map(rail)}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function FeaturedCard({
  featured,
  details,
  saved,
  onToggleSaved,
}: {
  featured: NonNullable<Awaited<ReturnType<typeof getHome>>['hero']>['featured'];
  details: Details | null;
  saved: boolean;
  onToggleSaved: () => void;
}) {
  const backdrop = assetUrl(featured.backdrop) ?? assetUrl(featured.poster);
  const rating = formatRating(featured.rating ?? details?.rating);
  const year = formatYear(featured.year);
  const runtime = formatRuntime(details?.runtimeMinutes);
  const cert = displayCertification(details?.certification, details?.genres, featured.mediaType);
  const genre = details?.genres?.[0];
  const eyebrow = [mediaLabel(featured.mediaType).toUpperCase(), runtime].filter(Boolean).join(' · ');
  const openTitle = () =>
    router.push({
      pathname: '/title/[mediaType]/[id]',
      params: { mediaType: featured.mediaType, id: String(featured.id) },
    });
  const play = () =>
    router.push({
      pathname: '/watch/[mediaType]/[id]',
      params: { mediaType: featured.mediaType, id: String(featured.id), title: featured.title },
    });

  return (
    <Pressable
      onPress={openTitle}
      accessibilityRole="button"
      accessibilityLabel={`${featured.title}. Open details`}
      style={({ pressed }) => [styles.feature, pressed && styles.featurePressed]}
    >
      {backdrop ? (
        <Image
          source={{ uri: backdrop }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={{ top: '30%', left: '50%' }}
          transition={220}
          accessibilityLabel={`${featured.title} artwork`}
        />
      ) : null}
      <LinearGradient
        colors={['rgba(8,6,5,0.2)', 'rgba(8,6,5,0.02)', 'rgba(8,6,5,0.56)', 'rgba(8,6,5,0.93)']}
        locations={[0, 0.28, 0.58, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.featTop} pointerEvents="box-none">
        <View style={styles.pick}>
          <View style={styles.pickDot} />
          <Text style={styles.pickText}>Tonight&apos;s pick</Text>
        </View>
        {cert ? (
          <View style={styles.cert}>
            <Text style={styles.certText}>{cert}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.featBottom} pointerEvents="box-none">
        <Text style={styles.featEyebrow}>{eyebrow}</Text>
        <Text style={styles.featTitle} numberOfLines={2}>
          {featured.title}
        </Text>
        <View style={styles.featMeta}>
          {rating ? (
            <>
              <Icon name="star" size={13} color={colors.star} />
              <Text style={styles.featMetaText}>{rating}</Text>
            </>
          ) : null}
          {rating && year ? <View style={styles.dot} /> : null}
          {year ? <Text style={styles.featMetaText}>{year}</Text> : null}
          {genre && (rating || year) ? <View style={styles.dot} /> : null}
          {genre ? (
            <Text style={styles.featMetaText} numberOfLines={1}>
              {genre}
            </Text>
          ) : null}
        </View>
        <View style={styles.featActions}>
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              }
              play();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Play ${featured.title}`}
            style={({ pressed }) => [styles.playPill, pressed && styles.playPressed]}
          >
            <Icon name="play" size={17} color={colors.white} />
            <Text style={styles.playText}>Play</Text>
          </Pressable>
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              onToggleSaved();
            }}
            accessibilityRole="button"
            accessibilityLabel={saved ? `Remove ${featured.title} from My List` : `Add ${featured.title} to My List`}
            accessibilityState={{ selected: saved }}
            style={({ pressed }) => [styles.roundGlass, pressed && styles.pressed]}
          >
            <Icon name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.white} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function HomeSkeleton() {
  return (
    <View style={styles.main}>
      <SkeletonBlock height={36} width="66%" style={{ marginTop: 10 }} />
      <SkeletonBlock height={36} width="52%" style={{ marginTop: 8 }} />
      <SkeletonBlock height={286} radius={radii.xl} style={{ marginTop: 18 }} />
      <SkeletonBlock height={24} width="72%" style={{ marginTop: 30 }} />
      <View style={styles.skeletonRail}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={{ width: 126 }}>
            <SkeletonBlock height={176} radius={radii.md} />
            <SkeletonBlock height={11} width="84%" style={{ marginTop: 9 }} />
            <SkeletonBlock height={9} width="50%" style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  nav: {
    height: 46,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  glassButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  avatarText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 0.3,
    color: colors.paper,
  },
  pressed: {
    opacity: 0.68,
  },
  main: {
    paddingHorizontal: spacing.xl,
  },
  eyebrow: {
    marginTop: 22,
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.red,
  },
  picksRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  genreChip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genreChipText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
  },
  editPicks: {
    height: 30,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPicksText: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.redDeep,
  },
  featuredWrap: {
    marginTop: 26,
  },
  sectionLabel: {
    paddingHorizontal: spacing.xl,
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  headline: {
    marginTop: 7,
    fontFamily: fonts.serif,
    fontSize: 43,
    lineHeight: 40,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  headlineAccent: {
    fontFamily: fonts.serifItalic,
    color: colors.redDeep,
  },
  feature: {
    height: 286,
    marginTop: 14,
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: '#1B1613',
    ...shadows.card,
  },
  featurePressed: {
    opacity: 0.94,
  },
  featTop: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pick: {
    height: 29,
    paddingHorizontal: 12,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.scrim,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  pickDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.redBright,
  },
  pickText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.1,
    color: colors.white,
  },
  cert: {
    height: 25,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: 'rgba(20,15,12,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  certText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.white,
  },
  featBottom: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 17,
  },
  featEyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 1.35,
    color: '#FFD9DB',
  },
  featTitle: {
    marginTop: 5,
    fontFamily: fonts.serif,
    fontSize: 36,
    lineHeight: 35,
    letterSpacing: -0.4,
    color: colors.white,
  },
  featMeta: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  featMetaText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.onNightSoft,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  featActions: {
    marginTop: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  playPill: {
    height: 45,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.red,
    shadowColor: colors.red,
    shadowOpacity: 0.7,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  playPressed: {
    backgroundColor: colors.redDeep,
  },
  playText: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    letterSpacing: 0.07,
    color: colors.white,
  },
  roundGlass: {
    width: 45,
    height: 45,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
  },
  skeletonRail: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    marginHorizontal: -spacing.xl,
    paddingHorizontal: spacing.xl,
  },
});
