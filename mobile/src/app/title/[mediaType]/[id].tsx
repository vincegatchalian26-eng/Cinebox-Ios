import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EpisodePreview } from '../../../components/episode-preview';
import { Icon } from '../../../components/icon';
import { PosterCard } from '../../../components/poster-card';
import { ErrorMessage, SkeletonBlock } from '../../../components/ui';
import {
  assetUrl,
  getDetails,
  getSeason,
  getSimilar,
  getStream,
  mediaUrl,
} from '../../../lib/api';
import { bestCandidate } from '../../../lib/stream';
import { displayCertification } from '../../../lib/rating';
import { formatRating, formatRuntime, formatYear, mediaLabel } from '../../../lib/format';
import { useSaved } from '../../../lib/saved';
import { colors, fonts, layout, radii, spacing } from '../../../lib/theme';
import type { Details, MediaType, TitleSummary } from '../../../lib/types';
import { useAsync } from '../../../lib/use-async';

type TabKey = 'story' | 'episodes' | 'cast' | 'more';

export default function TitleScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ mediaType?: string; id?: string }>();
  const mediaType: MediaType = params.mediaType === 'tv' ? 'tv' : 'movie';
  const id = params.id ?? '';
  const saved = useSaved();
  const [tab, setTab] = useState<TabKey>('story');
  const [season, setSeason] = useState(1);
  const contentWidth = Math.min(width, layout.maxWidth) - spacing.xl * 2;
  const cardWidth = (contentWidth - spacing.md) / 2;

  const { data, error, loading, reload } = useAsync(async () => {
    const details = await getDetails(mediaType, id);
    return { details };
  }, [mediaType, id]);

  const [similar, setSimilar] = useState<TitleSummary[]>([]);
  useEffect(() => {
    let alive = true;
    setSimilar([]);
    getSimilar(mediaType, id)
      .then((items) => {
        if (alive) setSimilar(items);
      })
      .catch(() => {
        if (alive) setSimilar([]);
      });
    return () => {
      alive = false;
    };
  }, [mediaType, id]);

  const details = data?.details ?? null;
  const related = similar;
  const isTv = mediaType === 'tv';
  const seasons = details?.seasons ?? [];
  const firstSeason = seasons[0]?.number ?? 1;

  useEffect(() => {
    setSeason(firstSeason);
  }, [firstSeason, id]);

  const episodesState = useAsync(
    async () => (isTv && details ? getSeason(mediaType, id, season) : []),
    [isTv, details, mediaType, id, season],
  );

  const [previewEpisode, setPreviewEpisode] = useState<number | null>(null);
  const previewCache = useRef<Record<string, string | undefined>>({});
  const [, bumpPreview] = useState(0);

  useEffect(() => {
    if (previewEpisode == null || !isTv) return;
    const key = `${season}-${previewEpisode}`;
    if (key in previewCache.current) return;
    let alive = true;
    getStream('tv', id, season, previewEpisode)
      .then((result) => {
        const best = bestCandidate(result.candidates);
        if (!alive) return;
        previewCache.current[key] = best ? mediaUrl(best.url) : undefined;
        bumpPreview((value) => value + 1);
      })
      .catch(() => {
        if (!alive) return;
        previewCache.current[key] = undefined;
        bumpPreview((value) => value + 1);
      });
    return () => {
      alive = false;
    };
  }, [previewEpisode, season, id, isTv]);

  useEffect(() => {
    setPreviewEpisode(null);
  }, [season]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const onShare = () => {
    if (!details) return;
    const url = `https://cinebox-app.pages.dev/title?mediaType=${mediaType}&id=${id}`;
    Share.share({ message: `${details.title} on CineBox\n${url}`, url }).catch(() => undefined);
  };

  const openWatch = (seasonNumber?: number, episodeNumber?: number, episodeTitle?: string) => {
    router.push({
      pathname: '/watch/[mediaType]/[id]',
      params: {
        mediaType,
        id: String(id),
        title: details?.title ?? '',
        ...(seasonNumber ? { season: String(seasonNumber), episode: String(episodeNumber ?? 1) } : {}),
        ...(episodeTitle ? { episodeTitle } : {}),
      },
    });
  };

  if (loading) {
    return <TitleSkeleton insetTop={insets.top} onBack={goBack} />;
  }

  if (error || !details) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <View style={styles.loadingTop}>
          <CircleButton icon="chevron-back" label="Go back" onPress={goBack} />
        </View>
        <ErrorMessage message={error ?? 'This title is unavailable.'} onRetry={reload} />
      </View>
    );
  }

  const backdrop = assetUrl(details.backdrop) ?? assetUrl(details.poster);
  const poster = assetUrl(details.poster);
  const savedState = saved.isSaved(mediaType, details.id);
  const rating = formatRating(details.rating);
  const year = formatYear(details.year);
  const runtime = formatRuntime(details.runtimeMinutes);
  const cert = displayCertification(details.certification, details.genres, mediaType);
  const genres = details.genres ?? [];
  const actors = details.actors ?? [];
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'story', label: 'Story' },
    ...(isTv ? [{ key: 'episodes' as TabKey, label: 'Episodes' }] : []),
    { key: 'cast', label: 'Cast' },
    { key: 'more', label: 'More' },
  ];
  const playLabel = isTv ? 'Play S1 E1' : 'Play film';

  const toggleSaved = () => {
    saved.toggleSaved({
      id: details.id,
      mediaType,
      title: details.title,
      poster: details.poster,
      year: details.year,
      rating: details.rating,
      genres: details.genres,
    });
    if (Platform.OS === 'android') {
      ToastAndroid.show(savedState ? 'Removed from My List' : 'Added to My List', ToastAndroid.SHORT);
    }
  };

  return (
    <View style={styles.screen}>
      {backdrop ? (
        <Image
          source={{ uri: backdrop }}
          style={styles.backdrop}
          contentFit="cover"
          contentPosition={{ top: '24%', left: '50%' }}
          transition={200}
          accessibilityLabel={`${details.title} backdrop`}
        />
      ) : null}
      <LinearGradient
        colors={[
          'rgba(12,9,7,0.58)',
          'rgba(12,9,7,0.12)',
          'rgba(12,9,7,0)',
          'rgba(246,241,232,0.3)',
          'rgba(246,241,232,0.94)',
          colors.paper,
        ]}
        locations={[0, 0.17, 0.3, 0.48, 0.64, 0.78]}
        style={styles.wash}
        pointerEvents="none"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
      >
        <View style={[styles.topActions, { paddingTop: insets.top + 10 }]}>
          <CircleButton icon="chevron-back" label="Go back" onPress={goBack} />
          <View style={styles.topGroup}>
            <CircleButton icon="share-outline" label={`Share ${details.title}`} onPress={onShare} />
            <CircleButton
              icon={savedState ? 'bookmark' : 'bookmark-outline'}
              label={savedState ? `Remove ${details.title} from My List` : `Add ${details.title} to My List`}
              onPress={toggleSaved}
              active={savedState}
            />
          </View>
        </View>

        <View style={styles.spacer} />

        <View style={styles.infoRow}>
          <View style={styles.posterWrap}>
            {poster ? (
              <Image
                source={{ uri: poster }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
                accessibilityLabel={`${details.title} poster`}
              />
            ) : null}
          </View>
          <View style={styles.infoText}>
            <Text style={styles.eyebrow}>{isTv ? 'Series' : 'Feature film'}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {details.title}
            </Text>
            <View style={styles.facts}>
              {rating ? (
                <>
                  <Icon name="star" size={13} color={colors.starDark} />
                  <Text style={styles.fact}>{rating}</Text>
                </>
              ) : null}
              {year ? <Text style={styles.fact}>{year}</Text> : null}
              {runtime ? <Text style={styles.fact}>{runtime}</Text> : null}
              {cert ? (
                <View style={styles.cert}>
                  <Text style={styles.certText}>{cert}</Text>
                </View>
              ) : null}
            </View>
            {genres.length ? (
              <Text style={styles.genres} numberOfLines={2}>
                {genres.join(', ')}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => (isTv ? openWatch(1, 1) : openWatch())}
            accessibilityRole="button"
            accessibilityLabel={isTv ? `Play ${details.title} season 1 episode 1` : `Play ${details.title}`}
            style={({ pressed }) => [styles.playButton, pressed && styles.playPressed]}
          >
            <Icon name="play" size={19} color={colors.white} />
            <Text style={styles.playText}>{playLabel}</Text>
          </Pressable>
          <CircleButton
            icon={savedState ? 'bookmark' : 'bookmark-outline'}
            label={savedState ? `Remove ${details.title} from My List` : `Add ${details.title} to My List`}
            onPress={toggleSaved}
            active={savedState}
            light
          />
        </View>

        <View style={styles.track}>
          {tabs.map((entry) => {
            const active = tab === entry.key;
            return (
              <Pressable
                key={entry.key}
                onPress={() => setTab(entry.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={entry.label}
                style={[styles.segment, active && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]} numberOfLines={1}>
                  {entry.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'story' ? (
          <View style={styles.section}>
            <Text style={styles.body}>{details.overview?.trim() || 'No story summary is available for this title yet.'}</Text>
            {actors.length ? (
              <>
                <View style={styles.divider} />
                <Text style={styles.sectionTitle}>Top cast</Text>
                <View style={styles.castGrid}>
                  {actors.slice(0, 9).map((actor, index) => (
                    <ActorAvatar key={`${actor.name}-${index}`} name={actor.name} character={actor.character} profile={actor.profile} />
                  ))}
                </View>
              </>
            ) : null}
            {details.directors?.length ? (
              <Text style={styles.creditLine}>
                <Text style={styles.creditLabel}>Directed by </Text>
                {details.directors.join(', ')}
              </Text>
            ) : null}
          </View>
        ) : null}

        {tab === 'episodes' && isTv ? (
          <View style={styles.section}>
            {seasons.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.seasonChips}
              >
                {seasons.map((entry) => {
                  const active = entry.number === season;
                  return (
                    <Pressable
                      key={entry.number}
                      onPress={() => setSeason(entry.number)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.seasonChip, active && styles.seasonChipActive]}
                    >
                      <Text style={[styles.seasonChipText, active && styles.seasonChipTextActive]}>
                        Season {entry.number}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            {episodesState.loading ? (
              <View style={styles.episodeList}>
                {[0, 1, 2, 3].map((index) => (
                  <SkeletonBlock key={index} height={58} radius={radii.md} />
                ))}
              </View>
            ) : episodesState.error ? (
              <ErrorMessage message={episodesState.error} onRetry={episodesState.reload} />
            ) : !episodesState.data?.length ? (
              <Text style={styles.body}>No episodes are listed for this season yet.</Text>
            ) : (
              <View style={styles.episodeList}>
                {episodesState.data.map((episode, index) => {
                  const previewKey = `${season}-${episode.id}`;
                  const previewing = previewEpisode === episode.id;
                  const previewSource = previewing ? previewCache.current[previewKey] : undefined;
                  return (
                    <Pressable
                      key={episode.id}
                      onPress={() => openWatch(season, episode.id, episode.name)}
                      onHoverIn={() => setPreviewEpisode(episode.id)}
                      onHoverOut={() => setPreviewEpisode((current) => (current === episode.id ? null : current))}
                      onLongPress={() => setPreviewEpisode(episode.id)}
                      onPressOut={() => setPreviewEpisode((current) => (current === episode.id ? null : current))}
                      delayLongPress={250}
                      accessibilityRole="button"
                      accessibilityLabel={`Play season ${season} episode ${episode.id}`}
                      style={({ pressed }) => [styles.episodeRow, pressed && styles.episodePressed]}
                    >
                      <View style={[styles.episodeThumb, previewing && styles.episodeThumbLive]}>
                        <EpisodePreview source={previewSource} poster={backdrop} active={previewing} />
                        {!previewing ? (
                          <Text style={styles.episodeThumbNumber}>{String(index + 1).padStart(2, '0')}</Text>
                        ) : null}
                        {previewing ? (
                          <View style={styles.previewBadge}>
                            <View style={styles.previewDot} />
                            <Text style={styles.previewBadgeText}>{previewSource ? 'Preview' : 'Loading'}</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.episodeText}>
                        <Text style={styles.episodeName} numberOfLines={1}>
                          {episode.name}
                        </Text>
                        <Text style={styles.episodeMeta}>
                          Season {season} · Episode {episode.id}
                        </Text>
                      </View>
                      <View style={styles.episodePlay}>
                        <Icon name="play" size={14} color={colors.white} />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {tab === 'cast' ? (
          <View style={styles.section}>
            {actors.length ? (
              actors.map((actor, index) => (
                <View key={`${actor.name}-${index}`} style={styles.castRow}>
                  <View style={styles.castAvatar}>
                    <ActorImage profile={actor.profile} name={actor.name} size={52} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.castName}>{actor.name}</Text>
                    {actor.character ? <Text style={styles.castCharacter}>{actor.character}</Text> : null}
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.body}>No cast information is listed for this title.</Text>
            )}
          </View>
        ) : null}

        {tab === 'more' ? (
          <View style={styles.section}>
            {related.length ? (
              <View style={styles.grid}>
                {related.map((item) => (
                  <PosterCard key={`${item.mediaType}-${item.id}`} item={item} width={cardWidth} />
                ))}
              </View>
            ) : (
              <Text style={styles.body}>Nothing else to suggest for this title yet.</Text>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function ActorImage({ profile, name, size }: { profile?: string | null; name: string; size: number }) {
  const [failed, setFailed] = useState(false);
  const uri = failed ? undefined : assetUrl(profile);
  if (!uri) {
    return (
      <View style={[styles.actorFallback, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={[styles.actorInitial, { fontSize: size * 0.36 }]}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      contentFit="cover"
      transition={160}
      onError={() => setFailed(true)}
      accessibilityLabel={`${name} portrait`}
    />
  );
}

function ActorAvatar({ name, character, profile }: { name: string; character?: string; profile?: string | null }) {
  return (
    <View style={styles.actorCard}>
      <ActorImage profile={profile} name={name} size={64} />
      <Text style={styles.actorName}>
        {name}
      </Text>
      {character ? (
        <Text style={styles.actorCharacter}>
          {character}
        </Text>
      ) : null}
    </View>
  );
}

function CircleButton({
  icon,
  label,
  onPress,
  active,
  light,
}: {
  icon: 'chevron-back' | 'share-outline' | 'bookmark' | 'bookmark-outline';
  label: string;
  onPress: () => void;
  active?: boolean;
  light?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active === undefined ? undefined : { selected: active }}
      style={({ pressed }) => [styles.circleButton, light && styles.circleButtonLight, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={light ? colors.ink : colors.white} />
    </Pressable>
  );
}

function TitleSkeleton({ insetTop, onBack }: { insetTop: number; onBack: () => void }) {
  return (
    <View style={[styles.screen, { paddingHorizontal: spacing.xl }]}>
      <View style={[styles.loadingTop, { paddingTop: insetTop + 10 }]}>
        <CircleButton icon="chevron-back" label="Go back" onPress={onBack} />
      </View>
      <View style={{ marginTop: 120, flexDirection: 'row', gap: 14 }}>
        <SkeletonBlock width={108} height={162} radius={radii.md} />
        <View style={{ flex: 1, gap: 10 }}>
          <SkeletonBlock height={11} width="38%" />
          <SkeletonBlock height={32} width="92%" />
          <SkeletonBlock height={13} width="64%" />
          <SkeletonBlock height={13} width="52%" />
        </View>
      </View>
      <SkeletonBlock height={52} radius={radii.pill} style={{ marginTop: 20 }} />
      <SkeletonBlock height={38} radius={radii.pill} style={{ marginTop: 20 }} />
      <SkeletonBlock height={13} style={{ marginTop: 22 }} />
      <SkeletonBlock height={13} width="94%" style={{ marginTop: 9 }} />
      <SkeletonBlock height={13} width="80%" style={{ marginTop: 9 }} />
      <SkeletonBlock height={13} width="60%" style={{ marginTop: 9 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 328,
    backgroundColor: colors.segmentTrack,
  },
  wash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 400,
  },
  topActions: {
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20,15,12,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  circleButtonLight: {
    backgroundColor: colors.paperRaised,
    borderColor: colors.line,
  },
  pressed: {
    opacity: 0.7,
  },
  spacer: {
    height: 110,
  },
  infoRow: {
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
  posterWrap: {
    width: 108,
    height: 162,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.segmentTrack,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  infoText: {
    flex: 1,
    paddingBottom: 2,
  },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    lineHeight: 15,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.redDeep,
  },
  title: {
    marginTop: 8,
    fontFamily: fonts.serif,
    fontSize: 35,
    lineHeight: 39,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  facts: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  fact: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  cert: {
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  certText: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: colors.inkSoft,
  },
  genres: {
    marginTop: 5,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.muted,
  },
  actions: {
    marginTop: 18,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: colors.red,
    shadowColor: colors.red,
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  playPressed: {
    backgroundColor: colors.redDeep,
  },
  playText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    letterSpacing: 0.05,
    color: colors.white,
  },
  track: {
    marginTop: 18,
    marginHorizontal: spacing.xl,
    height: 40,
    padding: 3,
    borderRadius: 20,
    flexDirection: 'row',
    backgroundColor: colors.segmentTrack,
  },
  segment: {
    flex: 1,
    minHeight: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.white,
    shadowColor: '#141414',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.muted,
  },
  segmentTextActive: {
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  section: {
    marginTop: 18,
    paddingHorizontal: spacing.xl,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    letterSpacing: 0.01,
    color: colors.inkSoft,
  },
  divider: {
    height: 1,
    marginTop: 22,
    backgroundColor: colors.line,
  },
  sectionTitle: {
    marginTop: 18,
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 27,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  castGrid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  actorCard: {
    width: 94,
    alignItems: 'center',
  },
  actorFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.segmentTrack,
  },
  actorInitial: {
    fontFamily: fonts.serif,
    color: colors.muted,
  },
  actorName: {
    marginTop: 7,
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 15,
    color: colors.ink,
    textAlign: 'center',
  },
  actorCharacter: {
    marginTop: 1,
    fontFamily: fonts.medium,
    fontSize: 10.5,
    lineHeight: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  creditLine: {
    marginTop: 16,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  creditLabel: {
    fontFamily: fonts.semibold,
    color: colors.inkSoft,
  },
  seasonChips: {
    gap: 8,
    paddingBottom: 4,
  },
  seasonChip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.chipBorder,
  },
  seasonChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  seasonChipText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
  },
  seasonChipTextActive: {
    color: colors.paper,
  },
  episodeList: {
    marginTop: 14,
    gap: 8,
  },
  episodeRow: {
    minHeight: 78,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  episodePressed: {
    backgroundColor: colors.segmentTrack,
  },
  episodeThumb: {
    width: 104,
    height: 58,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeThumbLive: {
    borderWidth: 2,
    borderColor: colors.red,
  },
  episodeThumbNumber: {
    position: 'absolute',
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.white,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowRadius: 6,
  },
  previewBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(7,7,7,0.72)',
  },
  previewDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.red,
  },
  previewBadgeText: {
    fontFamily: fonts.semibold,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.white,
  },
  episodeText: {
    flex: 1,
  },
  episodeName: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    color: colors.ink,
  },
  episodeMeta: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.muted,
  },
  episodePlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
  castRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  castAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: colors.segmentTrack,
  },
  castName: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    color: colors.ink,
  },
  castCharacter: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.muted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  loadingTop: {
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
  },
});
