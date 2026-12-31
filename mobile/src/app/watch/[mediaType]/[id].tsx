import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as ExpoScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, MaterialIcon } from '../../../components/icon';
import { LoadingMark } from '../../../components/loading-mark';
import { PlayerSurface } from '../../../components/player-surface';
import type { PlayerHandle, PlayerStatus } from '../../../components/player-types';
import { PosterRail } from '../../../components/poster-rail';
import { ErrorMessage } from '../../../components/ui';
import {
  assetUrl,
  getDetails,
  getSeason,
  getSimilar,
  getStream,
  mediaUrl,
} from '../../../lib/api';
import {
  formatClock,
  formatRating,
  formatRemaining,
  formatRuntime,
  formatYear,
  mediaLabel,
} from '../../../lib/format';
import { displayCertification } from '../../../lib/rating';
import { useSaved } from '../../../lib/saved';
import { qualityScore, rankCandidates } from '../../../lib/stream';
import { cueAt, loadSubtitleCues, type SubtitleCue } from '../../../lib/subtitles';
import {
  SUBTITLE_BGS,
  SUBTITLE_SIZES,
  subtitleCueStyle,
  useSubtitleStyle,
  type SubtitleBg,
  type SubtitleSize,
} from '../../../lib/subtitle-style';
import { colors, fonts, radii, spacing } from '../../../lib/theme';
import type { StreamCandidate, SubtitleTrack, TitleSummary } from '../../../lib/types';
import { useAsync } from '../../../lib/use-async';

const SKIP_SECONDS = 15;
const AUTO_FALLBACK_DELAY_MS = 700;

function qualityHeight(candidate: StreamCandidate): number {
  return qualityScore(candidate.quality ?? candidate.label);
}

function qualityDetail(height: number): string {
  if (height >= 2160) return '4K · needs a fast connection';
  if (height >= 1440) return '2K · needs a fast connection';
  if (height >= 1080) return 'Full HD · needs a fast connection';
  if (height >= 720) return 'HD · lighter on data';
  return 'SD · lightest on data';
}

const SYNC_OPTIONS = [
  { label: '-1s', value: -1 },
  { label: '-0.5s', value: -0.5 },
  { label: '0s', value: 0 },
  { label: '+0.5s', value: 0.5 },
  { label: '+1s', value: 1 },
];

const SUBTITLE_SOURCES: Record<string, string> = {
  opensubs: 'OpenSubs',
  shegu: 'Shegu',
  subdl: 'SubDL',
  wing: 'Wing',
};

function subtitleDetail(track: SubtitleTrack): string {
  const source = track.source ? (SUBTITLE_SOURCES[track.source] ?? track.source) : null;
  const release = track.display
    ? track.display.replace(/\.[a-z]{2,3}$/i, '').replace(/[._]+/g, ' ').trim()
    : null;
  const detail = [source, release].filter(Boolean).join(' · ');
  return (detail.length > 52 ? `${detail.slice(0, 52).trimEnd()}…` : detail) || track.language.toUpperCase();
}

export default function WatchScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const videoWidth = Math.max(0, Math.round(windowWidth) - 24);
  const sheetMaxHeight = Math.round(windowHeight * 0.82);
  const params = useLocalSearchParams<{
    mediaType?: string;
    id?: string;
    title?: string;
    season?: string;
    episode?: string;
    episodeTitle?: string;
  }>();
  const mediaType = params.mediaType === 'tv' ? ('tv' as const) : ('movie' as const);
  const id = params.id ?? '';
  const season = params.season ? Number(params.season) : undefined;
  const episode = params.episode ? Number(params.episode) : undefined;
  const saved = useSaved();

  const { data, error, loading, reload } = useAsync(async () => {
    const [details, stream] = await Promise.all([
      getDetails(mediaType, id),
      getStream(mediaType, id, season, episode),
    ]);
    const candidates = stream.candidates ?? [];
    if (!candidates.length) throw new Error(stream.error || 'No playable source was found for this title.');
    return {
      details,
      candidates,
      subtitles: stream.subtitles ?? [],
    };
  }, [mediaType, id, season, episode]);

  const [related, setRelated] = useState<TitleSummary[]>([]);
  useEffect(() => {
    let alive = true;
    setRelated([]);
    getSimilar(mediaType, id)
      .then((items) => {
        if (alive) setRelated(items);
      })
      .catch(() => {
        if (alive) setRelated([]);
      });
    return () => {
      alive = false;
    };
  }, [mediaType, id]);

  const [attempt, setAttempt] = useState(0);
  const [subtitlesOpen, setSubtitlesOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [preferredHeight, setPreferredHeight] = useState<number | null>(null);
  const [subtitleId, setSubtitleId] = useState<string | null>(null);
  const [syncOffset, setSyncOffset] = useState(0);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [subtitleError, setSubtitleError] = useState<string | null>(null);
  const subtitleStyle = useSubtitleStyle();
  const { size: subtitleSize, bg: subtitleBg, setSize: setSubtitleSize, setBg: setSubtitleBg } = subtitleStyle;
  const cueStyle = subtitleCueStyle(subtitleSize, subtitleBg);
  const playerRef = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [nextEpisode, setNextEpisode] = useState<{ season: number; episode: number; name?: string } | null>(
    null,
  );

  useEffect(() => {
    setAttempt(0);
    setSubtitleId(null);
    setSyncOffset(0);
    setSubtitlesOpen(false);
    setQualityOpen(false);
    setControlsVisible(true);
  }, [mediaType, id, season, episode]);

  const ranked = useMemo(() => rankCandidates(data?.candidates ?? []), [data]);
  const qualityOptions = useMemo(() => {
    const heights = new Set<number>();
    for (const item of ranked) {
      const height = qualityHeight(item);
      if (height > 1) heights.add(height);
    }
    return Array.from(heights).sort((a, b) => b - a);
  }, [ranked]);
  const ordered = useMemo(() => {
    if (preferredHeight == null) return ranked;
    const preferred = ranked.filter((item) => qualityHeight(item) === preferredHeight);
    const others = ranked.filter((item) => qualityHeight(item) !== preferredHeight);
    return [...preferred, ...others];
  }, [ranked, preferredHeight]);
  const candidate = ordered[attempt] ?? null;
  const source = candidate ? mediaUrl(candidate.url) : null;
  const hasFallback = attempt + 1 < ordered.length;

  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setStatus('loading');
    setPlaying(false);
  }, [source]);

  useEffect(() => {
    if (status !== 'error' || !hasFallback) return;
    const timer = setTimeout(() => setAttempt((index) => index + 1), AUTO_FALLBACK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status, hasFallback]);

  const details = data?.details ?? null;
  const subtitleTracks = data?.subtitles ?? [];
  const selectedTrack = subtitleTracks.find((track) => track.id === subtitleId) ?? null;

  useEffect(() => {
    if (!selectedTrack) {
      setCues([]);
      setSubtitleError(null);
      return;
    }
    const controller = new AbortController();
    setCues([]);
    setSubtitleError(null);
    loadSubtitleCues(selectedTrack.url, controller.signal)
      .then((nextCues) => {
        if (!controller.signal.aborted) setCues(nextCues);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setCues([]);
        setSubtitleError('These subtitles could not be loaded.');
      });
    return () => controller.abort();
  }, [selectedTrack?.url]);

  useEffect(() => {
    setNextEpisode(null);
    if (mediaType !== 'tv' || !details || season == null || episode == null) return;
    let cancelled = false;
    const findNext = async () => {
      const current = await getSeason('tv', details.id, season).catch(() => []);
      if (cancelled) return;
      const upcoming = current.filter((entry) => entry.id > episode).sort((a, b) => a.id - b.id)[0];
      if (upcoming) {
        setNextEpisode({ season, episode: upcoming.id, name: upcoming.name });
        return;
      }
      const laterSeasons = (details.seasons ?? [])
        .filter((entry) => entry.number > season)
        .sort((a, b) => a.number - b.number);
      for (const nextSeason of laterSeasons) {
        const nextEpisodes = await getSeason('tv', details.id, nextSeason.number).catch(() => []);
        if (cancelled) return;
        const first = [...nextEpisodes].sort((a, b) => a.id - b.id)[0];
        if (first) {
          setNextEpisode({ season: nextSeason.number, episode: first.id, name: first.name });
          return;
        }
      }
    };
    findNext();
    return () => {
      cancelled = true;
    };
  }, [mediaType, details, season, episode]);

  const goToNextEpisode = () => {
    if (!nextEpisode) return;
    router.replace({
      pathname: '/watch/[mediaType]/[id]',
      params: {
        mediaType: 'tv',
        id: String(id),
        title: details?.title ?? '',
        season: String(nextEpisode.season),
        episode: String(nextEpisode.episode),
        ...(nextEpisode.name ? { episodeTitle: nextEpisode.name } : {}),
      },
    });
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const orientation = typeof screen !== 'undefined'
        ? (screen.orientation as unknown as { lock?: (value: string) => Promise<void>; unlock?: () => void } | undefined)
        : undefined;
      try {
        if (fullscreen) orientation?.lock?.('landscape')?.catch?.(() => undefined);
        else orientation?.unlock?.();
      } catch {
        // Orientation lock is unsupported in this browser; the page fullscreen still rotates with the device.
      }
      return;
    }
    // Defer the native lock off the touch-handling cycle: rotating while the tap is still
    // being processed can abort the app on iOS.
    const timer = setTimeout(() => {
      ExpoScreenOrientation.lockAsync(
        fullscreen
          ? ExpoScreenOrientation.OrientationLock.LANDSCAPE
          : ExpoScreenOrientation.OrientationLock.PORTRAIT_UP,
      ).catch(() => undefined);
    }, 120);
    return () => clearTimeout(timer);
  }, [fullscreen]);

  useEffect(() => () => {
    if (Platform.OS !== 'web') {
      ExpoScreenOrientation.lockAsync(ExpoScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!fullscreen || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setFullscreen(false);
      return true;
    });
    return () => sub.remove();
  }, [fullscreen]);

  useEffect(() => {
    if (Platform.OS !== 'android' || (!subtitlesOpen && !qualityOpen)) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSubtitlesOpen(false);
      setQualityOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [subtitlesOpen, qualityOpen]);

  const toggleFullscreen = () => {
    if (fullscreen) {
      if (Platform.OS === 'web' && document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      }
      setFullscreen(false);
      return;
    }
    if (Platform.OS === 'web') {
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => void;
      };
      try {
        if (typeof root.requestFullscreen === 'function') {
          root.requestFullscreen().catch(() => undefined);
        } else {
          root.webkitRequestFullscreen?.();
        }
      } catch {
        // Browser refused page fullscreen; the in-app fill still applies.
      }
    }
    setControlsVisible(true);
    setFullscreen(true);
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const backdrop = assetUrl(details?.backdrop) ?? assetUrl(details?.poster) ?? null;
  const displayTitle = details?.title || params.title || (mediaType === 'tv' ? 'Episode' : 'Film');
  const isTv = mediaType === 'tv';
  const runtime = formatRuntime(details?.runtimeMinutes);
  const rating = formatRating(details?.rating);
  const year = formatYear(details?.year);
  const cert = details ? displayCertification(details.certification, details.genres, mediaType) : null;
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
  const activeCue = selectedTrack ? cueAt(cues, currentTime - syncOffset) : null;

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

  const seekFromX = (x: number) => {
    if (trackWidth <= 0 || duration <= 0) return;
    const ratio = Math.max(0, Math.min(1, x / trackWidth));
    playerRef.current?.seekTo(ratio * duration);
  };

  const subtitlesLabel = selectedTrack ? `Subtitles, ${selectedTrack.label}` : 'Subtitles, off';
  const qualityLabel = preferredHeight ? `Quality, ${preferredHeight}p` : 'Quality, auto';

  return (
    <View style={[styles.screen, fullscreen && styles.screenFullscreen]}>
      <StatusBar hidden={fullscreen} style="dark" />
      {!fullscreen ? (
        <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
          >
            <Icon name="chevron-back" size={22} color={colors.ink} />
          </Pressable>
          <View style={styles.topCenter}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {displayTitle}
            </Text>
            <Text style={styles.topSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <View style={styles.topSpacer} />
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingArea}>
          <View style={fullscreen ? styles.videoFrameFullscreen : [styles.videoFrame, { width: videoWidth }]}>
            <View style={styles.videoLoading}>
              <LoadingMark tone="dark" />
            </View>
          </View>
        </View>
      ) : error || !data || !source ? (
        <ErrorMessage message={error ?? 'Playback is unavailable right now.'} onRetry={reload} tone="paper" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEnabled={!fullscreen}
          style={fullscreen ? styles.fullscreenScroll : undefined}
          contentContainerStyle={
            fullscreen ? styles.fullscreenContent : { paddingBottom: insets.bottom + 44 }
          }
        >
          <View style={fullscreen ? styles.videoFrameFullscreen : [styles.videoFrame, { width: videoWidth }]}>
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

            {status !== 'ready' && backdrop ? (
              <Image
                source={{ uri: backdrop }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={status === 'loading' ? 24 : 0}
                transition={200}
                accessibilityLabel={`${displayTitle} artwork`}
                pointerEvents="none"
              />
            ) : null}

            {status === 'loading' ? (
              <>
                <View style={styles.scrim} pointerEvents="none" />
                <View style={styles.centerLayer} pointerEvents="none">
                  <LoadingMark tone="dark" />
                </View>
              </>
            ) : null}

            {status === 'error' ? (
              <>
                <View style={styles.scrim} pointerEvents="none" />
                <View style={styles.centerLayer}>
                  <Text style={styles.errorTitle}>
                    {hasFallback ? 'Switching to another stream…' : 'Playback is unavailable right now.'}
                  </Text>
                  {!hasFallback ? (
                    <View style={styles.errorActions}>
                      <Pressable
                        onPress={reload}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.errorButton, pressed && styles.pressed]}
                      >
                        <Text style={styles.errorButtonText}>Reload</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </>
            ) : status !== 'ready' ? null : (
              <>
                <Pressable
                  onPress={() => setControlsVisible((visible) => !visible)}
                  accessibilityRole="button"
                  accessibilityLabel={controlsVisible ? 'Hide player controls' : 'Show player controls'}
                  style={StyleSheet.absoluteFill}
                />
                {controlsVisible ? (
                  <>
                    <LinearGradient
                      colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']}
                      locations={[0, 0.42, 1]}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />
                    <View style={styles.centerControls} pointerEvents="box-none">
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

                    <View style={styles.progressArea} pointerEvents="box-none">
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
                      <View style={styles.bottomRow} pointerEvents="box-none">
                        <Text style={styles.timeText}>{formatClock(currentTime)}</Text>
                        <View style={styles.bottomRight}>
                          <Text style={styles.timeText}>{formatRemaining(currentTime, duration)}</Text>
                          <Pressable
                            onPress={() => setQualityOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel={qualityLabel}
                            hitSlop={4}
                            style={({ pressed }) => [
                              styles.playerIconButton,
                              preferredHeight != null && styles.playerIconButtonActive,
                              pressed && styles.pressed,
                            ]}
                          >
                            <MaterialIcon name="high-definition" size={20} color={colors.white} />
                          </Pressable>
                          <Pressable
                            onPress={() => setSubtitlesOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel={subtitlesLabel}
                            hitSlop={4}
                            style={({ pressed }) => [
                              styles.playerIconButton,
                              selectedTrack && styles.playerIconButtonActive,
                              pressed && styles.pressed,
                            ]}
                          >
                            <MaterialIcon
                              name={selectedTrack ? 'closed-caption' : 'closed-caption-outline'}
                              size={20}
                              color={colors.white}
                            />
                          </Pressable>
                          {Platform.OS === 'android' ? (
                            <Pressable
                              onPress={() => playerRef.current?.startPictureInPicture?.()}
                              accessibilityRole="button"
                              accessibilityLabel="Watch in picture in picture"
                              hitSlop={4}
                              style={({ pressed }) => [styles.playerIconButton, pressed && styles.pressed]}
                            >
                              <MaterialIcon name="picture-in-picture-bottom-right-outline" size={20} color={colors.white} />
                            </Pressable>
                          ) : null}
                          <Pressable
                            onPress={toggleFullscreen}
                            accessibilityRole="button"
                            accessibilityLabel={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                            hitSlop={4}
                            style={({ pressed }) => [styles.playerIconButton, pressed && styles.pressed]}
                          >
                            <MaterialIcon
                              name={fullscreen ? 'fullscreen-exit' : 'fullscreen'}
                              size={20}
                              color={colors.white}
                            />
                          </Pressable>
                        </View>
                      </View>
                    </View>

                    {nextEpisode ? (
                      <Pressable
                        onPress={goToNextEpisode}
                        accessibilityRole="button"
                        accessibilityLabel={`Next episode, season ${nextEpisode.season} episode ${nextEpisode.episode}`}
                        hitSlop={6}
                        style={({ pressed }) => [styles.nextEpisodeButton, pressed && styles.pressed]}
                      >
                        <MaterialIcon name="skip-next" size={18} color={colors.white} />
                        <Text style={styles.nextEpisodeText}>Next episode</Text>
                      </Pressable>
                    ) : null}
                  </>
                ) : null}
              </>
            )}

            {activeCue ? (
              <View style={styles.cueLayer} pointerEvents="none">
                <Text style={[styles.cueText, cueStyle]}>{activeCue.text}</Text>
              </View>
            ) : null}
          </View>

          {!fullscreen ? (
            <>
              <View style={styles.meta}>
                <Text style={styles.eyebrow}>{eyebrow}</Text>
                <Text style={styles.title} accessibilityRole="header">
                  {displayTitle}
                </Text>
                {facts.length ? (
                  <View style={styles.facts}>
                    {rating ? (
                      <>
                        <Icon name="star" size={13} color={colors.starDark} />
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
                    <Icon name={savedState ? 'bookmark' : 'bookmark-outline'} size={15} color={savedState ? colors.white : colors.ink} />
                    <Text style={[styles.chipText, savedState && styles.chipTextActive]}>{savedState ? 'Saved' : 'My List'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={onShare}
                    accessibilityRole="button"
                    accessibilityLabel="Share this title"
                    style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                  >
                    <Icon name="share-outline" size={15} color={colors.ink} />
                    <Text style={styles.chipText}>Share</Text>
                  </Pressable>
                </View>

                <Text style={styles.overview}>
                  {details?.overview?.trim() || 'No overview is available for this title yet.'}
                </Text>
              </View>

              {related.length ? (
                <PosterRail title="More like this" items={related} tone="paper" />
              ) : null}
            </>
          ) : null}
        </ScrollView>
      )}

      <Modal
        visible={subtitlesOpen}
        onRequestClose={() => setSubtitlesOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSubtitlesOpen(false)}
          accessibilityLabel="Close subtitles"
        >
          <Pressable
            style={[styles.sheet, { paddingBottom: insets.bottom + 20, maxHeight: sheetMaxHeight }]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHead}>
              <View>
                <Text style={styles.sheetTitle}>Subtitles</Text>
                <Text style={styles.sheetSub}>
                  {subtitleTracks.length
                    ? 'Pick a track for this title'
                    : 'No subtitle tracks are available for this title'}
                </Text>
              </View>
              <Pressable
                onPress={() => setSubtitlesOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close subtitles"
                style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
              >
                <Icon name="close" size={20} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} nestedScrollEnabled bounces={false}>
              <Pressable
                onPress={() => {
                  setSubtitleId(null);
                  setSubtitlesOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: !selectedTrack }}
                accessibilityLabel="Subtitles off"
                style={({ pressed }) => [
                  styles.trackRow,
                  !selectedTrack && styles.trackRowActive,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.trackRowText}>
                  <Text style={styles.trackLabel}>Off</Text>
                  <Text style={styles.trackDetail}>Hide subtitles</Text>
                </View>
                {!selectedTrack ? (
                  <Icon name="checkmark-circle" size={20} color={colors.red} />
                ) : null}
              </Pressable>

              {subtitleTracks.map((track) => {
                const active = track.id === subtitleId;
                return (
                  <Pressable
                    key={track.id}
                    onPress={() => {
                      setSubtitleId(track.id);
                      setSubtitlesOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Subtitles ${track.label}`}
                    style={({ pressed }) => [
                      styles.trackRow,
                      active && styles.trackRowActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.trackRowText}>
                      <Text style={styles.trackLabel}>{track.label}</Text>
                      <Text style={styles.trackDetail} numberOfLines={1}>
                        {subtitleDetail(track)}
                      </Text>
                    </View>
                    {active ? <Icon name="checkmark-circle" size={20} color={colors.red} /> : null}
                  </Pressable>
                );
              })}

              {subtitleError ? <Text style={styles.subtitleError}>{subtitleError}</Text> : null}

              <View style={styles.sectionLabelWrap}>
                <Text style={styles.sectionLabel}>Size</Text>              <View style={styles.chipRow}>
                  {SUBTITLE_SIZES.map((option) => {
                    const active = subtitleSize === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => setSubtitleSize(option.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Subtitle size ${option.label}`}
                        style={({ pressed }) => [
                          styles.styleChip,
                          active && styles.styleChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.styleChipText, { fontSize: Math.min(option.fontSize, 17) }, active && styles.styleChipTextActive]}>
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.sectionLabelWrap}>
                <Text style={styles.sectionLabel}>Background</Text>
                <View style={styles.chipRow}>
                  {SUBTITLE_BGS.map((option) => {
                    const active = subtitleBg === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => setSubtitleBg(option.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Subtitle background ${option.label}`}
                        style={({ pressed }) => [
                          styles.styleChip,
                          styles.styleChipWide,
                          active && styles.styleChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.stylePreview}>
                          {option.color ? <View style={[styles.stylePreviewLayer, { backgroundColor: option.color }]} /> : null}
                          <Text style={styles.stylePreviewText}>Aa</Text>
                        </View>
                        <Text style={[styles.styleChipText, active && styles.styleChipTextActive]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.sectionLabelWrap}>
                <Text style={styles.sectionLabel}>Sync</Text>
                <View style={styles.chipRow}>
                  {SYNC_OPTIONS.map((option) => {
                    const active = syncOffset === option.value;
                    return (
                      <Pressable
                        key={option.label}
                        onPress={() => setSyncOffset(option.value)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Subtitle sync ${option.label}`}
                        style={({ pressed }) => [
                          styles.styleChip,
                          active && styles.styleChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.styleChipText, active && styles.styleChipTextActive]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={qualityOpen}
        onRequestClose={() => setQualityOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setQualityOpen(false)}
          accessibilityLabel="Close quality"
        >
          <Pressable
            style={[styles.sheet, { paddingBottom: insets.bottom + 20, maxHeight: sheetMaxHeight }]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHead}>
              <View>
                <Text style={styles.sheetTitle}>Quality</Text>
                <Text style={styles.sheetSub}>
                  {qualityOptions.length > 1
                    ? 'Pick a lower quality if your connection is slow'
                    : 'Playing the best available quality'}
                </Text>
              </View>
              <Pressable
                onPress={() => setQualityOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close quality"
                style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
              >
                <Icon name="close" size={20} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} nestedScrollEnabled bounces={false}>
              <Pressable
                onPress={() => {
                  setPreferredHeight(null);
                  setAttempt(0);
                  setQualityOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: preferredHeight == null }}
                accessibilityLabel="Quality auto"
                style={({ pressed }) => [
                  styles.trackRow,
                  preferredHeight == null && styles.trackRowActive,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.trackRowText}>
                  <Text style={styles.trackLabel}>Auto</Text>
                  <Text style={styles.trackDetail}>Best available quality</Text>
                </View>
                {preferredHeight == null ? (
                  <Icon name="checkmark-circle" size={20} color={colors.red} />
                ) : null}
              </Pressable>

              {qualityOptions.map((height) => {
                const active = preferredHeight === height;
                return (
                  <Pressable
                    key={height}
                    onPress={() => {
                      setPreferredHeight(height);
                      setAttempt(0);
                      setQualityOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Quality ${height}p`}
                    style={({ pressed }) => [
                      styles.trackRow,
                      active && styles.trackRowActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.trackRowText}>
                      <Text style={styles.trackLabel}>{height}p</Text>
                      <Text style={styles.trackDetail}>{qualityDetail(height)}</Text>
                    </View>
                    {active ? <Icon name="checkmark-circle" size={20} color={colors.red} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// In-layout sheet host. A native Modal presented while the screen is orientation-locked
// can abort the app on iOS, so the sheets render as part of the layout instead.
type SheetModalProps = {
  visible: boolean;
  transparent?: boolean;
  animationType?: string;
  supportedOrientations?: string[];
  onRequestClose?: () => void;
  children?: ReactNode;
};

function Modal({ visible, children }: SheetModalProps) {
  if (!visible) return null;
  return (
    <View style={styles.overlayFill} pointerEvents="box-none">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },
  overlayFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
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
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  pressed: {
    opacity: 0.68,
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
  },
  topSpacer: {
    width: 44,
    height: 44,
  },
  topTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  topSubtitle: {
    marginTop: 1,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.muted,
  },
  loadingArea: {
    flex: 1,
  },
  screenFullscreen: {
    backgroundColor: '#000000',
  },
  fullscreenScroll: {
    flex: 1,
  },
  fullscreenContent: {
    flexGrow: 1,
  },
  videoFrame: {
    marginTop: 6,
    alignSelf: 'center',
    aspectRatio: 16 / 9,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  videoFrameFullscreen: {
    flex: 1,
    backgroundColor: '#000000',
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
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  centerLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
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
    bottom: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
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
    left: 14,
    right: 10,
    bottom: 4,
  },
  trackHit: {
    height: 24,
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
  bottomRow: {
    marginTop: -2,
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.34)',
  },
  playerIconButtonActive: {
    backgroundColor: colors.red,
  },
  nextEpisodeButton: {
    position: 'absolute',
    right: 10,
    bottom: 58,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.glassDark,
    borderWidth: 1,
    borderColor: colors.glassDarkBorder,
  },
  nextEpisodeText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.white,
  },
  timeText: {
    marginRight: 4,
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.onNightSoft,
    fontVariant: ['tabular-nums'],
  },
  cueLayer: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 46,
    alignItems: 'center',
  },
  cueText: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: 'hidden',
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.white,
    textAlign: 'center',
  },
  meta: {
    marginTop: 18,
    paddingHorizontal: spacing.xl,
  },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: colors.red,
  },
  title: {
    marginTop: 6,
    fontFamily: fonts.serif,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: colors.ink,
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
    color: colors.muted,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.lineStrong,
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
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: {
    backgroundColor: colors.red,
    borderColor: colors.red,
  },
  chipText: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.white,
  },
  overview: {
    marginTop: 16,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.inkSoft,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  sheet: {
    paddingTop: 18,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  sheetScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: colors.ink,
  },
  sheetSub: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.muted,
  },
  trackRow: {
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  trackRowActive: {
    borderColor: colors.red,
  },
  trackRowText: {
    flex: 1,
  },
  trackLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink,
  },
  trackDetail: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    color: colors.muted,
  },
  subtitleError: {
    marginTop: 4,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.red,
  },
  sectionLabelWrap: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
  },
  sectionLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: colors.muted,
  },
  chipRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleChip: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paperRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleChipWide: {
    minWidth: 84,
    flexDirection: 'row',
    gap: 8,
  },
  styleChipActive: {
    borderColor: colors.red,
    backgroundColor: 'rgba(217,31,44,0.08)',
  },
  styleChipText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
  },
  styleChipTextActive: {
    color: colors.redDeep,
  },
  stylePreview: {
    minWidth: 30,
    height: 22,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6B6B70',
    overflow: 'hidden',
  },
  stylePreviewLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  stylePreviewText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white,
  },
});
