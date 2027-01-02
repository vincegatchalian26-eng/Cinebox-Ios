"use client";

import type Hls from "hls.js";
import { AppLink as Link } from "@/components/app-link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { removeProgress, saveProgress } from "@/lib/library";
import { useWatchParty } from "@/components/watch-party";
import { formatClock, formatRating, formatRuntime, titleHref, watchHref } from "@/lib/media";
import type { Episode, MediaType, SeasonRef, StreamInfo, SubtitleTrack } from "@/lib/types";
import {
  ArrowLeftIcon,
  CaptionsIcon,
  FullscreenExitIcon,
  FullscreenIcon,
  InfoIcon,
  MuteIcon,
  PauseIcon,
  PlayIcon,
  PlayMarkIcon,
  ReplayIcon,
  RetryIcon,
  VolumeIcon,
} from "./icons";

interface WatchRoomProps {
  mediaType: MediaType;
  id: number;
  title: string;
  poster: string;
  overview: string;
  year: string;
  rating: number;
  certification: string;
  runtimeMinutes: number | null;
  imdbId: string;
  language: string;
  seasons: SeasonRef[];
  season: number;
  episode: number;
  startAt: number;
}

type PlayerStatus = "loading" | "ready" | "error";

interface EpisodeResponse {
  episodes?: Episode[];
  error?: string;
}

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

type WebkitFrame = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type WebkitVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

function PlayerSpinner({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`player-spinner${compact ? " is-compact" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 44 44" fill="none">
        <circle cx="22" cy="22" r="18" stroke="rgba(255, 255, 255, 0.16)" strokeWidth="3" />
        <path d="M22 4a18 18 0 0 1 15.6 9" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function WatchRoom({
  mediaType,
  id,
  title,
  poster,
  overview,
  year,
  rating,
  certification,
  runtimeMinutes,
  imdbId,
  language,
  seasons,
  season,
  episode,
  startAt,
}: WatchRoomProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const nativeCleanupRef = useRef<(() => void) | null>(null);
  const startAtRef = useRef(startAt);
  const lastPersistRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const scrubTimeRef = useRef<number | null>(null);

  const [streamInfo, setStreamInfo] = useState<StreamInfo | null>(null);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [streamAttempt, setStreamAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [loadingHidden, setLoadingHidden] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const [ended, setEnded] = useState(false);
  const [pendingNext, setPendingNext] = useState<Episode | null>(null);
  const [selectedSubtitle, setSelectedSubtitle] = useState("off");

  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [episodesError, setEpisodesError] = useState<string | null>(null);
  const [episodesAttempt, setEpisodesAttempt] = useState(0);

  const isTv = mediaType === "tv";
  const seasonLabel = useMemo(() => {
    if (!isTv) return "";
    return seasons.find((item) => item.number === season)?.name || `Season ${season}`;
  }, [isTv, seasons, season]);
  const episodeName = isTv ? episodes?.find((item) => item.id === episode)?.name || "" : "";
  const episodeCode = String(episode).padStart(2, "0");
  const nowPlayingLabel = isTv
    ? `${seasonLabel} · E${episodeCode}${episodeName ? ` · ${episodeName}` : ""}`
    : year
      ? `${year} · Film`
      : "Film";

  const progressStateRef = useRef({
    mediaType,
    id,
    title,
    poster,
    season: isTv ? season : 0,
    episode: isTv ? episode : 0,
    episodeName,
    episodes: [] as Episode[],
  });
  progressStateRef.current = {
    mediaType,
    id,
    title,
    poster,
    season: isTv ? season : 0,
    episode: isTv ? episode : 0,
    episodeName,
    episodes: episodes || [],
  };

  useEffect(() => {
    startAtRef.current = startAt;
  }, [startAt, season, episode]);

  useEffect(() => {
    if (!isTv) {
      setEpisodes(null);
      setEpisodesError(null);
      return;
    }
    let cancelled = false;
    setEpisodes(null);
    setEpisodesError(null);

    (async () => {
      try {
        const response = await fetch(`/api/cinebox/season?id=${id}&season=${season}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as EpisodeResponse;
        if (!response.ok || !Array.isArray(data.episodes)) {
          throw new Error(data.error || "The episode list could not be loaded.");
        }
        if (!cancelled) setEpisodes(data.episodes);
      } catch (caught) {
        if (cancelled || (caught instanceof DOMException && caught.name === "AbortError")) return;
        setEpisodesError(caught instanceof Error ? caught.message : "The episode list could not be loaded.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isTv, id, season, episodesAttempt]);

  const persistProgress = useCallback((force = false) => {
    const video = videoRef.current;
    if (!video) return;
    const meta = progressStateRef.current;
    const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const at = video.currentTime;
    if (!total || at < 5 || at >= total - 8) return;
    const now = Date.now();
    if (!force && now - lastPersistRef.current < 4000) return;
    lastPersistRef.current = now;
    saveProgress({
      mediaType: meta.mediaType,
      id: meta.id,
      title: meta.title,
      poster: meta.poster,
      season: meta.season,
      episode: meta.episode,
      episodeName: meta.episodeName,
      currentTime: at,
      duration: total,
      updatedAt: now,
    });
  }, []);

  useEffect(() => {
    const handlePageHide = () => persistProgress(true);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      persistProgress(true);
    };
  }, [persistProgress]);

  useEffect(() => {
    let cancelled = false;
    const video = videoRef.current;

    let watchdog: number | null = null;
    const clearWatchdog = () => {
      if (watchdog !== null) {
        window.clearTimeout(watchdog);
        watchdog = null;
      }
    };

    const destroyActive = () => {
      clearWatchdog();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (nativeCleanupRef.current) {
        nativeCleanupRef.current();
        nativeCleanupRef.current = null;
      }
    };

    setStreamInfo(null);
    setCandidateIndex(0);
    setStatus("loading");
    setErrorMessage("");
    setPlaying(false);
    setWaiting(false);
    setEnded(false);
    setPendingNext(null);
    setCurrentTime(0);
    setScrubTime(null);
    scrubTimeRef.current = null;
    pendingSeekRef.current = null;
    setDuration(0);
    setSelectedSubtitle("off");
    lastPersistRef.current = 0;

    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }

    const params = new URLSearchParams({
      tmdbId: String(id),
      mediaType,
      title,
      year,
      imdbId,
      originalLanguage: language,
    });
    if (isTv) {
      params.set("season", String(season));
      params.set("episode", String(episode));
    }

    (async () => {
      try {
        const [response, hlsModule] = await Promise.all([
          fetch(`/api/cinebox/stream?${params.toString()}`, { cache: "no-store" }),
          import("hls.js"),
        ]);
        const data = (await response.json()) as StreamInfo & { error?: string };
        if (!response.ok || !Array.isArray(data.candidates) || data.candidates.length === 0) {
          throw new Error(data.error || "No playable stream was found for this title.");
        }
        if (cancelled) return;

        const HlsClass = hlsModule.default;
        const targetVideo = videoRef.current;
        if (!targetVideo) throw new Error("The player could not be started in this browser.");

        setStreamInfo(data);

        const tryCandidate = (index: number) => {
          if (cancelled) return;
          destroyActive();
          const candidate = data.candidates[index];
          if (!candidate) {
            setStatus("error");
            setPlaying(false);
            setWaiting(false);
            setErrorMessage(
              "Every playback source for this title failed to load. Try again, or choose another episode or title.",
            );
            return;
          }

          setCandidateIndex(index);
          setStatus("loading");
          setWaiting(false);
          clearWatchdog();
          watchdog = window.setTimeout(() => {
            if (!cancelled) tryCandidate(index + 1);
          }, 20000);

          const onReady = () => {
            if (cancelled) return;
            clearWatchdog();
            const seekTo = startAtRef.current;
            if (seekTo > 0) {
              const applySeek = () => {
                if (!cancelled && Number.isFinite(targetVideo.duration) && seekTo < targetVideo.duration - 5) {
                  targetVideo.currentTime = seekTo;
                }
                startAtRef.current = 0;
              };
              if (targetVideo.readyState >= 1) applySeek();
              else targetVideo.addEventListener("loadedmetadata", applySeek, { once: true });
            }
            setStatus("ready");
            setWaiting(true);
            const playAttempt = targetVideo.play();
            if (playAttempt && typeof playAttempt.catch === "function") {
              playAttempt.catch(() => {
                // Autoplay may be blocked by the browser; the stage play button takes over.
                setWaiting(false);
              });
            }
          };

          const nativeHls = targetVideo.canPlayType("application/vnd.apple.mpegurl");
          const preferNative = Boolean(nativeHls) && !HlsClass.isSupported();

          if (HlsClass.isSupported() && !preferNative) {
            const hls = new HlsClass({
              enableWorker: true,
              backBufferLength: 30,
              maxBufferLength: 30,
              manifestLoadingTimeOut: 15000,
              levelLoadingTimeOut: 15000,
              fragLoadingTimeOut: 20000,
              startFragPrefetch: true,
            });
            hlsRef.current = hls;
            let networkRetries = 0;
            let mediaRetries = 0;

            hls.on(HlsClass.Events.MANIFEST_PARSED, onReady);
            hls.on(HlsClass.Events.ERROR, (_event, eventData) => {
              if (cancelled || !eventData.fatal) return;
              if (eventData.type === HlsClass.ErrorTypes.NETWORK_ERROR && networkRetries < 1) {
                networkRetries += 1;
                hls.startLoad();
                return;
              }
              if (eventData.type === HlsClass.ErrorTypes.MEDIA_ERROR && mediaRetries < 1) {
                mediaRetries += 1;
                hls.recoverMediaError();
                return;
              }
              tryCandidate(index + 1);
            });
            hls.attachMedia(targetVideo);
            hls.loadSource(candidate.url);
          } else if (nativeHls) {
            clearWatchdog();
            const onLoaded = () => {
              if (cancelled) return;
              clearWatchdog();
              const seekTo = startAtRef.current;
              if (seekTo > 0) {
                if (Number.isFinite(targetVideo.duration) && seekTo < targetVideo.duration - 5) {
                  targetVideo.currentTime = seekTo;
                }
                startAtRef.current = 0;
              }
              setWaiting(false);
            };
            const onError = () => {
              if (!cancelled) tryCandidate(index + 1);
            };
            targetVideo.addEventListener("loadedmetadata", onLoaded, { once: true });
            targetVideo.addEventListener("error", onError, { once: true });
            nativeCleanupRef.current = () => {
              targetVideo.removeEventListener("loadedmetadata", onLoaded);
              targetVideo.removeEventListener("error", onError);
            };
            targetVideo.src = candidate.url;
            targetVideo.load();
            // iOS can defer native HLS loading until play() is called (notably in Low Power Mode),
            // so reveal the player and start playback instead of waiting for loadedmetadata.
            setStatus("ready");
            setWaiting(true);
            const playAttempt = targetVideo.play();
            if (playAttempt && typeof playAttempt.catch === "function") {
              playAttempt.catch(() => setWaiting(false));
            }
          } else {
            setStatus("error");
            setErrorMessage("This browser cannot play HLS video. Try Chrome, Edge, Firefox or Safari.");
          }
        };

        tryCandidate(0);
      } catch (caught) {
        if (cancelled || (caught instanceof DOMException && caught.name === "AbortError")) return;
        setStatus("error");
        setErrorMessage(caught instanceof Error ? caught.message : "The playback source did not answer.");
      }
    })();

    return () => {
      cancelled = true;
      destroyActive();
      const currentVideo = videoRef.current;
      if (currentVideo) {
        currentVideo.pause();
        currentVideo.removeAttribute("src");
        currentVideo.load();
      }
    };
  }, [mediaType, id, title, year, imdbId, language, season, episode, streamAttempt, isTv]);

  useEffect(() => {
    const video = videoRef.current as WebkitVideo | null;
    const doc = document as WebkitDocument;
    const syncFrameFullscreen = () =>
      setFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    const syncNativeFullscreen = () => setNativeFullscreen(Boolean(video?.webkitDisplayingFullscreen));
    const handleBeginNative = () => setNativeFullscreen(true);
    const handleEndNative = () => setNativeFullscreen(false);
    document.addEventListener("fullscreenchange", syncFrameFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFrameFullscreen);
    video?.addEventListener("webkitbeginfullscreen", handleBeginNative);
    video?.addEventListener("webkitendfullscreen", handleEndNative);
    return () => {
      document.removeEventListener("fullscreenchange", syncFrameFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFrameFullscreen);
      video?.removeEventListener("webkitbeginfullscreen", handleBeginNative);
      video?.removeEventListener("webkitendfullscreen", handleEndNative);
    };
  }, []);

  useEffect(() => {
    if (!pseudoFullscreen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setPseudoFullscreen(false);
    };
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pseudoFullscreen]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.querySelectorAll("track").forEach((track) => track.remove());
    Array.from(video.textTracks).forEach((track) => {
      track.mode = "disabled";
    });

    if (selectedSubtitle === "off" || status !== "ready") return;
    const subtitle = streamInfo?.subtitles.find((item) => item.id === selectedSubtitle);
    if (!subtitle) return;

    const element = document.createElement("track");
    element.kind = "subtitles";
    element.label = subtitle.label;
    element.srclang = subtitle.language;
    element.src = subtitle.url;
    element.default = true;

    const showTrack = () => {
      const target = Array.from(video.textTracks).find(
        (track) => track.label === subtitle.label && track.language === subtitle.language,
      );
      if (target) target.mode = "showing";
    };

    element.addEventListener("load", showTrack);
    video.appendChild(element);
    const timer = window.setTimeout(showTrack, 600);

    return () => {
      window.clearTimeout(timer);
      element.removeEventListener("load", showTrack);
      element.remove();
    };
  }, [selectedSubtitle, status, streamInfo, candidateIndex]);

  useEffect(() => {
    setLoadingHidden(false);
  }, [status]);

  const handleStageClick = () => {
    if (status === "loading") {
      setLoadingHidden((hidden) => !hidden);
      return;
    }
    togglePlay();
  };

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || status !== "ready") return;
    if (pendingNext) setPendingNext(null);
    if (video.paused) {
      if (ended || pendingNext || (Number.isFinite(video.duration) && video.currentTime >= video.duration - 0.5)) {
        video.currentTime = 0;
        setCurrentTime(0);
      }
      setEnded(false);
      setWaiting(true);
      const attempt = video.play();
      if (attempt && typeof attempt.catch === "function") attempt.catch(() => setWaiting(false));
    } else {
      video.pause();
    }
  }, [status, ended, pendingNext]);

  const seekToTime = useCallback((time: number) => {
    const video = videoRef.current;
    if (!video || status !== "ready") return;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    const next = total > 0 ? Math.min(Math.max(0, time), Math.max(0, total - 0.25)) : Math.max(0, time);
    pendingSeekRef.current = next;
    if (!video.paused) setWaiting(true);
    video.currentTime = next;
    setCurrentTime(next);
    setEnded(false);
    setPendingNext(null);
  }, [status]);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const base = pendingSeekRef.current ?? video.currentTime;
      seekToTime(base + delta);
    },
    [seekToTime],
  );

  const previewScrub = useCallback((value: number) => {
    scrubTimeRef.current = value;
    setScrubTime(value);
  }, []);

  const commitScrub = useCallback(() => {
    const value = scrubTimeRef.current;
    scrubTimeRef.current = null;
    setScrubTime(null);
    if (value !== null) seekToTime(value);
  }, [seekToTime]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const frame = frameRef.current as WebkitFrame | null;
    const video = videoRef.current as WebkitVideo | null;
    if (!frame) return;
    const doc = document as WebkitDocument;
    const enterNativeVideo = () => {
      if (!video?.webkitEnterFullscreen || video.readyState < 1) return false;
      try {
        video.webkitEnterFullscreen();
        setNativeFullscreen(true);
        return true;
      } catch {
        return false;
      }
    };
    const enterPseudoFullscreen = () => {
      if (!enterNativeVideo()) setPseudoFullscreen(true);
    };
    try {
      if (pseudoFullscreen) {
        setPseudoFullscreen(false);
        return;
      }
      if (video?.webkitDisplayingFullscreen) {
        video.webkitExitFullscreen?.();
        return;
      }
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else await doc.webkitExitFullscreen?.();
        return;
      }
      // iPhone exposes webkitRequestFullscreen on elements as a no-op, and only
      // allows fullscreen on the video element itself via webkitEnterFullscreen.
      const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
      const supportsElementFullscreen = Boolean(
        (document.fullscreenEnabled ?? doc.webkitFullscreenEnabled) &&
          (frame.requestFullscreen || frame.webkitRequestFullscreen),
      );
      if (isIPhone || !supportsElementFullscreen) {
        enterPseudoFullscreen();
        return;
      }
      if (frame.requestFullscreen) {
        await frame.requestFullscreen();
      } else if (frame.webkitRequestFullscreen) {
        await frame.webkitRequestFullscreen();
      }
    } catch {
      enterPseudoFullscreen();
    }
  }, [pseudoFullscreen]);

  const handleVideoKeyDown = (event: KeyboardEvent<HTMLVideoElement>) => {
    if (event.key === " " || event.key === "k") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      seekBy(10);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      seekBy(-10);
    } else if (event.key === "m") {
      toggleMute();
    } else if (event.key === "f") {
      toggleFullscreen();
    }
  };

  const handleEnded = () => {
    setPlaying(false);
    setWaiting(false);
    const meta = progressStateRef.current;
    if (meta.mediaType === "tv") {
      removeProgress("tv", meta.id, meta.season, meta.episode);
      const list = meta.episodes;
      const index = list.findIndex((item) => item.id === meta.episode);
      const next = index >= 0 ? list[index + 1] : undefined;
      setPendingNext(next ?? null);
    } else {
      removeProgress("movie", meta.id, 0, 0);
      setPendingNext(null);
    }
    setEnded(true);
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    pendingSeekRef.current = 0;
    video.currentTime = 0;
    setCurrentTime(0);
    setEnded(false);
    setPendingNext(null);
    setWaiting(true);
    const attempt = video.play();
    if (attempt && typeof attempt.catch === "function") attempt.catch(() => setWaiting(false));
  };

  const subtitles: SubtitleTrack[] = streamInfo?.subtitles || [];
  const displayTime = scrubTime ?? currentTime;
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  const showBigPlay = status === "ready" && !playing && !ended && !pendingNext;
  const facts = [
    rating > 0 ? `${formatRating(rating)} rating` : "",
    year,
    certification,
    isTv ? seasonLabel : formatRuntime(runtimeMinutes),
  ].filter(Boolean);

  return (
    <div className="watch-page">
      <div className="container watch-shell">
        <div className="watch-topline">
          <Link prefetch={false} href={titleHref(mediaType, id)} className="text-link">
            <ArrowLeftIcon size={17} />
            Back to title
          </Link>
          <WatchPartyBar
            mediaType={mediaType}
            id={id}
            season={season}
            episode={episode}
            playing={playing}
            currentTime={currentTime}
            videoRef={videoRef}
            status={status}
          />
        </div>

        <div className="watch-layout">
          <div className="watch-main">
            <div
              className={`player-frame${fullscreen || nativeFullscreen || pseudoFullscreen ? " is-fullscreen" : ""}${pseudoFullscreen ? " is-pseudo-fullscreen" : ""}`}
              ref={frameRef}
            >
              <div className="player-stage">
                {status === "loading" && poster ? (
                  <div
                    className="player-loading-art"
                    style={{ backgroundImage: `url("${poster}")` }}
                    aria-hidden="true"
                  />
                ) : null}
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <video
                  ref={videoRef}
                  className="player-video"
                  playsInline
                  preload="metadata"
                  poster={poster || undefined}
                  aria-label={`${title}${isTv ? `, ${nowPlayingLabel}` : ""} video player`}
                  tabIndex={0}
                  onClick={handleStageClick}
                  onKeyDown={handleVideoKeyDown}
                  onPlay={() => {
                    pendingSeekRef.current = null;
                    setPlaying(true);
                    setEnded(false);
                  }}
                  onPause={() => {
                    setPlaying(false);
                    setWaiting(false);
                    persistProgress(true);
                  }}
                  onTimeUpdate={(event) => {
                    const target = event.currentTarget;
                    const pending = pendingSeekRef.current;
                    if (pending !== null && Math.abs(target.currentTime - pending) > 1) return;
                    pendingSeekRef.current = null;
                    setCurrentTime(target.currentTime);
                    if (Number.isFinite(target.duration) && target.duration > 0) setDuration(target.duration);
                    persistProgress(false);
                  }}
                  onDurationChange={(event) => {
                    const value = event.currentTarget.duration;
                    if (Number.isFinite(value) && value > 0) setDuration(value);
                  }}
                  onWaiting={() => setWaiting(true)}
                  onStalled={(event) => {
                    if (!event.currentTarget.paused) setWaiting(true);
                  }}
                  onSeeking={(event) => {
                    if (!event.currentTarget.paused) setWaiting(true);
                  }}
                  onSeeked={(event) => {
                    const target = event.currentTarget;
                    pendingSeekRef.current = null;
                    setCurrentTime(target.currentTime);
                    if (!target.paused && target.readyState >= 3) setWaiting(false);
                  }}
                  onPlaying={() => {
                    pendingSeekRef.current = null;
                    setPlaying(true);
                    setWaiting(false);
                  }}
                  onCanPlay={() => setWaiting(false)}
                  onEnded={handleEnded}
                />

                {status === "loading" && !loadingHidden ? (
                  <div
                    className="stage-overlay stage-loading"
                    role="status"
                    aria-live="polite"
                    onClick={() => setLoadingHidden(true)}
                  >
                    <PlayerSpinner />
                    <strong>Finding a stream{isTv ? ` for ${seasonLabel} E${episodeCode}` : ""}…</strong>
                    <span>
                      {candidateIndex > 0
                        ? `Trying backup source ${candidateIndex + 1} of ${streamInfo?.candidates.length || 0}.`
                        : "Checking the CineBox playback sources."}
                    </span>
                  </div>
                ) : null}

                {status === "error" ? (
                  <div className="stage-overlay stage-error" role="alert">
                    <span className="stage-icon" aria-hidden="true">
                      <InfoIcon size={26} />
                    </span>
                    <strong>We couldn&apos;t start this stream.</strong>
                    <p>{errorMessage}</p>
                    <div className="stage-actions">
                      <button type="button" className="btn btn-accent" onClick={() => setStreamAttempt((value) => value + 1)}>
                        <RetryIcon size={18} />
                        Try again
                      </button>
                      <Link prefetch={false} href={titleHref(mediaType, id)} className="btn btn-on-dark">
                        Back to title
                      </Link>
                    </div>
                  </div>
                ) : null}

                {showBigPlay ? (
                  <button type="button" className="stage-play" onClick={togglePlay} aria-label={`Play ${title}`}>
                    <span className="stage-play-icon">
                      <PlayMarkIcon size={28} />
                    </span>
                    <span>{currentTime > 2 ? "Resume" : "Play"}</span>
                  </button>
                ) : null}

                {waiting && status === "ready" && !showBigPlay ? (
                  <span className="stage-buffer" role="status" aria-label="Buffering">
                    <PlayerSpinner compact />
                  </span>
                ) : null}

                {ended && status !== "loading" && status !== "error" ? (
                  <div className="stage-overlay stage-ended" role="status">
                    {isTv && pendingNext ? (
                      <>
                        <span className="stage-eyebrow">Episode complete · Up next</span>
                        <strong>
                          E{String(pendingNext.id).padStart(2, "0")} · {pendingNext.name}
                        </strong>
                        <p>One episode at a time. Start the next episode when you're ready.</p>
                        <div className="stage-actions">
                          <button
                            type="button"
                            className="btn btn-accent"
                            onClick={() => router.push(watchHref("tv", id, season, pendingNext.id))}
                          >
                            <PlayIcon size={17} />
                            Play next episode
                          </button>
                          <button type="button" className="btn btn-on-dark" onClick={handleReplay}>
                            <ReplayIcon size={18} />
                            Replay
                          </button>
                          <Link prefetch={false} href={titleHref(mediaType, id)} className="btn btn-on-dark">
                            Back to title
                          </Link>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="stage-eyebrow">{isTv ? seasonLabel : "The end"}</span>
                        <strong>{isTv ? "You reached the end of this season." : "That's a wrap."}</strong>
                        <p>
                          {isTv
                            ? "Choose another episode from the list to keep going."
                            : "The credits are rolling. Replay the film or head back to the gallery."}
                        </p>
                        <div className="stage-actions">
                          <button type="button" className="btn btn-accent" onClick={handleReplay}>
                            <ReplayIcon size={18} />
                            Replay
                          </button>
                          <Link prefetch={false} href={titleHref(mediaType, id)} className="btn btn-on-dark">
                            Back to title
                          </Link>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              <div className={`player-deck${status === "ready" ? " is-ready" : ""}`} aria-label="Playback controls">
                <div className="deck-buttons">
                  <button
                    type="button"
                    className="deck-play"
                    onClick={togglePlay}
                    disabled={status !== "ready"}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <PauseIcon size={22} /> : <PlayMarkIcon size={20} />}
                  </button>
                  <button
                    type="button"
                    className="icon-button deck-skip"
                    onClick={() => seekBy(-10)}
                    disabled={status !== "ready"}
                    aria-label="Back 10 seconds"
                  >
                    <span className="skip-glyph">10</span>
                    <ArrowLeftIcon size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-button deck-skip"
                    onClick={() => seekBy(10)}
                    disabled={status !== "ready"}
                    aria-label="Forward 10 seconds"
                  >
                    <span className="skip-glyph">10</span>
                    <ArrowLeftIcon size={17} className="flip-x" />
                  </button>
                </div>

                <div className="deck-timeline">
                  <input
                    className="seek-range"
                    type="range"
                    min={0}
                    max={duration > 0 ? duration : 0}
                    step={0.1}
                    value={duration > 0 ? Math.min(displayTime, duration) : 0}
                    onPointerDown={() => {
                      if (scrubTimeRef.current === null) previewScrub(currentTime);
                    }}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (scrubTimeRef.current !== null) previewScrub(next);
                      else seekToTime(next);
                    }}
                    onPointerUp={commitScrub}
                    onPointerCancel={commitScrub}
                    onLostPointerCapture={commitScrub}
                    onBlur={commitScrub}
                    disabled={status !== "ready" || duration <= 0}
                    aria-label="Seek through video"
                    aria-valuetext={`${formatClock(displayTime)} of ${formatClock(duration)}`}
                    style={{ "--seek-progress": `${progressPercent}%` } as CSSProperties}
                  />
                  <div className="deck-time" aria-hidden="true">
                    <span>{formatClock(displayTime)}</span>
                    <span>{duration > 0 ? formatClock(duration) : "--:--"}</span>
                  </div>
                </div>

                <div className="deck-extra">
                  {subtitles.length > 0 ? (
                    <label className="deck-select">
                      <CaptionsIcon size={18} />
                      <span className="sr-only">Subtitles</span>
                      <select
                        value={selectedSubtitle}
                        onChange={(event) => setSelectedSubtitle(event.target.value)}
                        aria-label="Subtitles"
                      >
                        <option value="off">Off</option>
                        {subtitles.map((subtitle) => (
                          <option key={subtitle.id} value={subtitle.id}>
                            {subtitle.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <button
                    type="button"
                    className="icon-button"
                    onClick={toggleMute}
                    disabled={status !== "ready"}
                    aria-label={muted ? "Unmute" : "Mute"}
                  >
                    {muted ? <MuteIcon size={19} /> : <VolumeIcon size={19} />}
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={toggleFullscreen}
                    disabled={status !== "ready"}
                    aria-label={fullscreen || nativeFullscreen || pseudoFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  >
                    {fullscreen || nativeFullscreen || pseudoFullscreen ? (
                      <FullscreenExitIcon size={19} />
                    ) : (
                      <FullscreenIcon size={19} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="watch-info">
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Now playing · {nowPlayingLabel}
              </p>
              <h1>{title}</h1>
              <ul className="title-facts" aria-label="Title facts">
                {facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              {overview ? <p className="watch-overview">{overview}</p> : null}
              <p className="watch-tip">Tip: click the picture or press Space to pause. Arrow keys skip ten seconds.</p>
            </div>
          </div>

          {isTv ? (
            <aside className="watch-aside" aria-labelledby="watch-episodes-title">
              <div className="watch-aside-head">
                <div>
                  <p className="eyebrow">
                    <span className="eyebrow-dot" aria-hidden="true" />
                    Episodes
                  </p>
                  <h2 id="watch-episodes-title">{seasonLabel}</h2>
                </div>
                {seasons.length > 1 ? (
                  <label className="aside-season">
                    <span className="sr-only">Switch season</span>
                    <select
                      value={season}
                      onChange={(event) => router.push(watchHref("tv", id, Number(event.target.value), 1))}
                      aria-label="Switch season"
                    >
                      {seasons.map((item) => (
                        <option key={item.number} value={item.number}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>

              <div className="watch-episode-list no-scrollbar" role="list" aria-label={`${seasonLabel} episodes`}>
                {episodesError ? (
                  <div className="aside-message" role="alert">
                    <strong>Episodes did not load.</strong>
                    <p>{episodesError}</p>
                    <button type="button" className="btn btn-outline btn-small" onClick={() => setEpisodesAttempt((value) => value + 1)}>
                      <RetryIcon size={16} />
                      Try again
                    </button>
                  </div>
                ) : null}

                {!episodesError && episodes === null ? (
                  Array.from({ length: 6 }, (_, index) => (
                    <div className="watch-episode-skeleton" key={index} aria-hidden="true">
                      <span className="skeleton" style={{ width: 34, height: 14 }} />
                      <span className="skeleton" style={{ flex: 1, height: 16 }} />
                    </div>
                  ))
                ) : null}

                {!episodesError && episodes !== null && episodes.length === 0 ? (
                  <div className="aside-message">
                    <strong>No episodes listed for {seasonLabel}.</strong>
                    <p>Try another season above.</p>
                  </div>
                ) : null}

                {!episodesError && episodes
                  ? episodes.map((item) => {
                      const active = item.id === episode;
                      return (
                        <Link prefetch={false}
                          key={item.id}
                          href={watchHref("tv", id, season, item.id)}
                          className={`watch-episode-item${active ? " is-active" : ""}`}
                          aria-current={active ? "true" : undefined}
                          role="listitem"
                        >
                          <span className="watch-ep-number">E{String(item.id).padStart(2, "0")}</span>
                          <span className="watch-ep-name">{item.name}</span>
                          {active ? (
                            <span className="watch-ep-now">
                              <span className="eq-bars" aria-hidden="true">
                                <i />
                                <i />
                                <i />
                              </span>
                              Now playing
                            </span>
                          ) : (
                            <span className="watch-ep-play" aria-hidden="true">
                              <PlayIcon size={13} />
                            </span>
                          )}
                        </Link>
                      );
                    })
                  : null}
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type WatchPartyStatus = "loading" | "ready" | "error";

function WatchPartyBar({
  mediaType,
  id,
  season,
  episode,
  playing,
  currentTime,
  videoRef,
  status,
}: {
  mediaType: string;
  id: number;
  season?: number;
  episode?: number;
  playing: boolean;
  currentTime: number;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: WatchPartyStatus;
}) {
  const [partyCode, setPartyCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const fromQuery = url.searchParams.get("party");
    if (fromQuery && /^[A-Z2-9]{6}$/i.test(fromQuery)) {
      setPartyCode(fromQuery.toUpperCase());
      setFollowing(true);
      setJoinCode(fromQuery.toUpperCase());
    }
  }, []);

  useEffect(() => {
    if (!partyCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set("party", partyCode);
    window.history.replaceState(null, "", url.toString());
  }, [partyCode]);

  const follow = useCallback((positionSeconds: number, hostPlaying: boolean) => {
    const video = videoRef.current;
    if (!video) return;
    if (Math.abs(video.currentTime - positionSeconds) > 4) {
      video.currentTime = positionSeconds;
    }
    if (hostPlaying && video.paused) void video.play().catch(() => undefined);
    if (!hostPlaying && !video.paused) video.pause();
  }, [videoRef]);

  const { partyError } = useWatchParty({
    enabled: Boolean(partyCode) && status === "ready",
    isHost: !following,
    code: partyCode ?? "",
    mediaType,
    id,
    season,
    episode,
    playing,
    currentTime,
    follow,
  });

  const create = async () => {
    try {
      const res = await fetch("/api/cinebox/party", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "create" }),
      });
      const data = (await res.json()) as { code?: string; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error || "Could not start the party.");
      setPartyCode(data.code);
      setFollowing(false);
      setNotice(`Party started. Share code ${data.code} — this device is the host.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not start the party.");
    }
  };

  const join = async () => {
    const clean = joinCode.trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(clean)) {
      setNotice("Enter the 6-character party code.");
      return;
    }
    const res = await fetch(`/api/cinebox/party?code=${encodeURIComponent(clean)}`);
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setNotice(data.error || "That party code is not active.");
      return;
    }
    setPartyCode(clean);
    setFollowing(true);
    setNotice(`Joined party ${clean}. Playback follows the host.`);
  };

  const leave = () => {
    setPartyCode(null);
    setFollowing(false);
    setNotice(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("party");
    window.history.replaceState(null, "", url.toString());
  };

  return (
    <div className="party-bar">
      {partyCode ? (
        <>
          <span className="party-bar__code" role="status">Party {partyCode}{following ? " · following host" : " · host"}</span>
          <button className="party-bar__button" onClick={leave}>Leave</button>
        </>
      ) : (
        <>
          <button className="party-bar__button" onClick={create} disabled={status !== "ready"}>Start watch party</button>
          <input
            className="party-bar__input"
            value={joinCode}
            onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
            placeholder="CODE"
            maxLength={6}
            aria-label="Party code"
          />
          <button className="party-bar__button party-bar__button--ghost" onClick={join} disabled={status !== "ready"}>Join</button>
        </>
      )}
      {notice ? <span className="party-bar__notice" role="status">{notice}</span> : null}
      {partyError ? <span className="party-bar__notice" role="alert">{partyError}</span> : null}
    </div>
  );
}
