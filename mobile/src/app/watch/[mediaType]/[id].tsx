import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, MaterialIcon } from '../../../components/icon';
import { PlayerSurface } from '../../../components/player-surface';
import type { PlayerHandle, PlayerStatus } from '../../../components/player-types';
import { PosterRail } from '../../../components/poster-rail';
import { ErrorMessage } from '../../../components/ui';
import {
  getCatalogue,
  getDetails,
  getStream,
  mediaUrl,
  relatedTo,
} from '../../../lib/api';
import {
  formatClock,
  formatRating,
  formatRemaining,
  formatRuntime,
  formatYear,
  mediaLabel,
} from '../../../lib/format';
import { useSaved } from '../../../lib/saved';
import { colors, fonts, radii, spacing } from '../../../lib/theme';
import type { MediaType } from '../../../lib/types';
import { useAsync } from '../../../lib/use-async';

const SKIP_SECONDS = 15;

export default function WatchScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    mediaType?: string;
    id?: string;
    title?: string;
    season?: string;
    episode?: string;
    episodeTitle?: string;
  }>();
  const mediaType: MediaType = params.mediaType === 'tv' ? 'tv' : 'movie';
  const id = params.id ?? '';
  const season = params.season ? Number(params.season) : undefined;
  const episode = params.episode ? Number(params.episode) : undefined;
  const saved = useSaved();

  const { data, error, loading, reload } = useAsync(async () => {
    const [details, stream, catalogue] = await Promise.all([
      getDetails(mediaType, id),
      getStream(mediaType, id, season, episode),
      getCatalogue('all').catch(() => []),
    ]);
    const candidates = stream.candidates ?? [];
    if (!candidates.length) throw new Error(stream.error || 'No playable source was found for this title.');
    return { details, candidates, related: relatedTo(details, catalogue, 12) };
  }, [mediaType, id, season, episode]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const playerRef = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [mediaType, id, season, episode]);

  const candidates = data?.candidates ?? [];
  const candidate = candidates[selectedIndex] ?? candidates[0];
  const source = candidate ? mediaUrl(candidate.url) : null;

  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setStatus('loading');
    setPlaying(false);
  }, [source]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const details = data?.details ?? null;
  const displayTitle = details?.title || params.title || (mediaType === 'tv' ? 'Episode' : 'Film');
  const isTv = mediaType === 'tv';
  const runtime = formatRuntime(details?.runtimeMinutes);
  const rating = formatRating(details?.rating);
  const year = formatYear(details?.year);
  const cert = details?.certification?.trim();
  const genres = details?.genres ?? [];
  const subtitle = isTv && season != null && episode != null ? `S${season} E${episode} · Now playing` : 'Now playing';
  const eyebrow = isTv
    ? [`S${season ?? 1} E${episode ?? 1}`, 'Series'].join(' · ').toUpperCase()
    : [mediaLabel(mediaType).toUpperCase(), year].filter(Boolean).join(' · ');
  const facts = [
    isTv && params.episodeTitle ? params.episodeTitle : null,
    isTv && episode != null ? `Episode ${episode}` : null,
    !isTv ? runtime : null,
    cert,
    genres.length ? genres.slice(0, 2).join(', ') : null,
  ].filter(Boolean) as string[];
  const savedState = details ? saved.isSaved(mediaType, details.id) : false;
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const bufferedPct = duration > 0 ? Math.max(0, Math.min(1, buffered / duration)) : 0;
  const hasMoreSources = candidates.length > 1;

  const toggleSaved = () => {
    if (!details) return;
    saved.toggleSaved({
      id: details.id,
      mediaType,
      title: details.title,
      poster: details.poster,
      year: details.year,
      rating: details.rating,
      genres: details.genres,
    });
  };

  const onShare = () => {
    const url = isTv
      ? `https://cinebox-app.pages.dev/watch?mediaType=${mediaType}&id=${id}&season=${season ?? 1}&episode=${episode ?? 1}`
      : `https://cinebox-app.pages.dev/watch?mediaType=${mediaType}&id=${id}`;
    Share.share({ message: `${displayTitle} on CineBox\n${url}`, url }).catch(() => undefined);
  };

  const tryNextSource = () => {
    if (!hasMoreSources) {
      reload();
      return;
    }
    setSelectedIndex((index) => (index + 1) % candidates.length);
  };

  const seekFromX = (x: number) => {
    if (trackWidth <= 0 || duration <= 0) return;
    const ratio = Math.max(0, Math.min(1, x / trackWidth));
    playerRef.current?.seekTo(ratio * duration);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        >
          <Icon name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        <View style={styles.topCenter}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {displayTitle}
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <Pressable
          onPress={() => setSourcesOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Playback sources"
          style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        >
          <Icon name="ellipsis-horizontal" size={21} color={colors.white} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingArea}>
          <View style={styles.videoFrame}>
            <View style={styles.videoLoading}>
              <ActivityIndicator color={colors.white} />
              <Text style={styles.loadingText}>Finding a source…</Text>
            </View>
          </View>
        </View>
      ) : error || !data || !source ? (
        <ErrorMessage message={error ?? 'Playback is unavailable right now.'} onRetry={reload} tone="night" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 44 }}
        >
          <View style={styles.videoFrame}>
            <PlayerSurface
              key={source}
              ref={playerRef}
              source={source}
              onPlayingChange={setPlaying}
              onStatus={setStatus}
              onTimeUpdate={(time, total, bufferedTime) => {
                setCurrentTime(time);
                if (total > 0) setDuration(total);
                setBuffered(bufferedTime);
              }}
            />

            {status === 'loading' ? (
              <View style={styles.centerLayer} pointerEvents="none">
                <View style={styles.spinner}>
                  <ActivityIndicator color={colors.white} />
                </View>
              </View>
            ) : null}

            {status === 'error' ? (
              <View style={styles.centerLayer}>
                <Text style={styles.errorTitle}>This source didn&apos;t load.</Text>
                <View style={styles.errorActions}>
                  <Pressable
                    onPress={tryNextSource}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.errorButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.errorButtonText}>{hasMoreSources ? 'Try next source' : 'Reload'}</Text>
                  </Pressable>
                  {hasMoreSources ? (
                    <Pressable
                      onPress={() => setSourcesOpen(true)}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.errorButtonGhost, pressed && styles.pressed]}
                    >
                      <Text style={styles.errorButtonText}>Sources</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : (
              <>
                <LinearGradient
                  colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']}
                  locations={[0, 0.42, 1]}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <View style={styles.centerControls}>
                  <Pressable
                    onPress={() => playerRef.current?.seekBy(-SKIP_SECONDS)}
                    accessibilityRole="button"
                    accessibilityLabel={`Rewind ${SKIP_SECONDS} seconds`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
                  >
                    <MaterialIcon name="rewind-15" size={30} color={colors.white} />
                  </Pressable>
                  <Pressable
                    onPress={() => playerRef.current?.toggle()}
                    accessibilityRole="button"
                    accessibilityLabel={playing ? 'Pause' : 'Play'}
                    style={({ pressed }) => [styles.playButton, pressed && styles.playButtonPressed]}
                  >
                    <View style={playing ? undefined : styles.playIconNudge}>
                      <Icon name={playing ? 'pause' : 'play'} size={26} color={colors.ink} />
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => playerRef.current?.seekBy(SKIP_SECONDS)}
                    accessibilityRole="button"
                    accessibilityLabel={`Forward ${SKIP_SECONDS} seconds`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
                  >
                    <MaterialIcon name="fast-forward-15" size={30} color={colors.white} />
                  </Pressable>
                </View>

                <View style={styles.progressArea}>
                  <Pressable
                    onPress={(event) => seekFromX(event.nativeEvent.locationX)}
                    onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
                    accessibilityRole="adjustable"
                    accessibilityLabel="Playback position"
                    accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(currentTime) }}
                    style={styles.trackHit}
                  >
                    <View style={styles.track}>
                      <View style={[styles.trackBuffered, { width: `${bufferedPct * 100}%` }]} />
                      <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
                      <View style={[styles.knob, { left: `${progress * 100}%` }]} />
                    </View>
                  </Pressable>
                  <View style={styles.times}>
                    <Text style={styles.timeText}>{formatClock(currentTime)}</Text>
                    <Text style={styles.timeText}>{formatRemaining(currentTime, duration)}</Text>
                  </View>
                </View>
              </>
            )}
          </View>

          <View style={styles.meta}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {displayTitle}
            </Text>
            {facts.length ? (
              <View style={styles.facts}>
                {rating ? (
                  <>
                    <Icon name="star" size={13} color={colors.star} />
                    <Text style={styles.fact}>{rating}</Text>
                  </>
                ) : null}
                {facts.map((fact, index) => (
                  <View key={`${fact}-${index}`} style={styles.factItem}>
                    <View style={styles.dot} />
                    <Text style={styles.fact}>{fact}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.chips}>
              <Pressable
                onPress={toggleSaved}
                accessibilityRole="button"
                accessibilityState={{ selected: savedState }}
                accessibilityLabel={savedState ? 'Remove from My List' : 'Add to My List'}
                style={({ pressed }) => [styles.chip, savedState && styles.chipActive, pressed && styles.pressed]}
              >
                <Icon name={savedState ? 'bookmark' : 'bookmark-outline'} size={15} color={colors.white} />
                <Text style={styles.chipText}>{savedState ? 'Saved' : 'My List'}</Text>
              </Pressable>
              <Pressable
                onPress={onShare}
                accessibilityRole="button"
                accessibilityLabel="Share this title"
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Icon name="share-outline" size={15} color={colors.white} />
                <Text style={styles.chipText}>Share</Text>
              </Pressable>
              <Pressable
                onPress={() => setSourcesOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Sources, source ${selectedIndex + 1} of ${candidates.length}`}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Icon name="layers-outline" size={15} color={colors.white} />
                <Text style={styles.chipText}>
                  Sources{candidates.length > 1 ? ` · ${selectedIndex + 1}/${candidates.length}` : ''}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.overview}>
              {details?.overview?.trim() || 'No overview is available for this title yet.'}
            </Text>
          </View>

          {data.related.length ? (
            <PosterRail title="More like this" items={data.related} tone="night" />
          ) : null}
        </ScrollView>
      )}

      <Modal
        visible={sourcesOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSourcesOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSourcesOpen(false)} accessibilityLabel="Close sources" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.sheetHead}>
            <View>
              <Text style={styles.sheetTitle}>Sources</Text>
              <Text style={styles.sheetSub}>
                {candidates.length
                  ? `${candidates.length} ${candidates.length === 1 ? 'source' : 'sources'} found`
                  : 'No sources loaded yet'}
              </Text>
            </View>
            <Pressable
              onPress={() => setSourcesOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close sources"
              style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
            >
              <Icon name="close" size={20} color={colors.white} />
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {candidates.map((entry, index) => {
              const active = index === selectedIndex;
              const label = entry.label || entry.quality || `Source ${index + 1}`;
              const detail = [entry.server, entry.quality, entry.kind].filter(Boolean).join(' · ');
              return (
                <Pressable
                  key={`${entry.url}-${index}`}
                  onPress={() => {
                    setSelectedIndex(index);
                    setSourcesOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${label}${detail ? `, ${detail}` : ''}`}
                  style={({ pressed }) => [styles.sourceRow, active && styles.sourceRowActive, pressed && styles.pressed]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sourceLabel} numberOfLines={1}>
                      {label}
                    </Text>
                    {detail ? (
                      <Text style={styles.sourceDetail} numberOfLines={1}>
                        {detail}
                      </Text>
                    ) : null}
                  </View>
                  {active ? <Icon name="checkmark-circle" size={20} color={colors.redBright} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.black,
  },
  topBar: {
    paddingHorizontal: 14,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassDark,
    borderWidth: 1,
    borderColor: colors.glassDarkBorder,
  },
  pressed: {
    opacity: 0.68,
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
  },
  topTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    letterSpacing: -0.1,
    color: colors.white,
  },
  topSubtitle: {
    marginTop: 1,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.onNightMuted,
  },
  loadingArea: {
    flex: 1,
  },
  videoFrame: {
    marginTop: 12,
    marginHorizontal: 16,
    aspectRatio: 16 / 9,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: colors.nightLine,
  },
  videoLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.onNightMuted,
  },
  centerLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 18,
  },
  spinner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  errorTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.white,
    textAlign: 'center',
  },
  errorActions: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
  },
  errorButton: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
  errorButtonGhost: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassDark,
    borderWidth: 1,
    borderColor: colors.glassDarkBorder,
  },
  errorButtonText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white,
  },
  centerControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
    pointerEvents: 'box-none',
  },
  skipButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  playButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  playButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  playIconNudge: {
    marginLeft: 3,
  },
  progressArea: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 6,
  },
  trackHit: {
    height: 26,
    justifyContent: 'center',
  },
  track: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  trackBuffered: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.36)',
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 2,
    backgroundColor: colors.red,
  },
  knob: {
    position: 'absolute',
    top: -4,
    width: 11,
    height: 11,
    marginLeft: -5.5,
    borderRadius: 5.5,
    backgroundColor: colors.white,
  },
  times: {
    marginTop: -2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.onNightSoft,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    marginTop: 18,
    paddingHorizontal: spacing.xl,
  },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: colors.redBright,
  },
  title: {
    marginTop: 5,
    fontFamily: fonts.serif,
    fontSize: 35,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: colors.white,
  },
  facts: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  factItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fact: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.onNightMuted,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  chips: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.glassDark,
    borderWidth: 1,
    borderColor: colors.glassDarkBorder,
  },
  chipActive: {
    backgroundColor: colors.red,
    borderColor: colors.red,
  },
  chipText: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.white,
  },
  overview: {
    marginTop: 16,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.onNightSoft,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  sheet: {
    paddingTop: 18,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: colors.night,
    borderTopWidth: 1,
    borderColor: colors.nightLine,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 28,
    color: colors.white,
  },
  sheetSub: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.onNightMuted,
  },
  sourceRow: {
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.nightRaised,
    borderWidth: 1,
    borderColor: colors.nightLine,
  },
  sourceRowActive: {
    borderColor: colors.redBright,
  },
  sourceLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.white,
  },
  sourceDetail: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.onNightMuted,
  },
});
