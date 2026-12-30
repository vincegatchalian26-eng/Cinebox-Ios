import Hls from 'hls.js';
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import type { PlayerHandle, PlayerSurfaceProps } from './player-types';

const VIDEO_STYLE = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  backgroundColor: '#000000',
} as const;

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

export const PlayerSurface = forwardRef<PlayerHandle, PlayerSurfaceProps>(function PlayerSurface(
  { source, onPlayingChange, onTimeUpdate, onStatus },
  ref,
) {
  const videoRef = useRef<FullscreenVideo | null>(null);
  const callbacks = useRef({ onPlayingChange, onTimeUpdate, onStatus });
  callbacks.current = { onPlayingChange, onTimeUpdate, onStatus };

  useImperativeHandle(ref, () => ({
    toggle: () => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        video.play().catch(() => callbacks.current.onPlayingChange(false));
      } else {
        video.pause();
      }
    },
    seekBy: (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      const target = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + seconds));
      video.currentTime = Number.isFinite(target) ? target : 0;
    },
    seekTo: (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, seconds);
    },
    enterFullscreen: () => {
      const video = videoRef.current;
      if (!video) return;
      if (typeof video.requestFullscreen === 'function') {
        video.requestFullscreen().catch(() => undefined);
      } else if (typeof video.webkitEnterFullscreen === 'function') {
        video.webkitEnterFullscreen();
      }
    },
  }));

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;
    callbacks.current.onStatus('loading');

    const syncControls = () => {
      const active = document.fullscreenElement === video;
      video.controls = active;
      if (!active) video.removeAttribute('controls');
    };
    document.addEventListener('fullscreenchange', syncControls);

    const begin = () => {
      video.play().catch(() => callbacks.current.onPlayingChange(false));
    };

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hls.loadSource(source);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, begin);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) callbacks.current.onStatus('error');
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source;
      begin();
    } else {
      callbacks.current.onStatus('error');
    }

    return () => {
      document.removeEventListener('fullscreenchange', syncControls);
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [source]);

  return createElement('video', {
    ref: videoRef,
    playsInline: true,
    style: VIDEO_STYLE,
    onLoadedMetadata: () => callbacks.current.onStatus('ready'),
    onCanPlay: () => callbacks.current.onStatus('ready'),
    onPlaying: () => callbacks.current.onPlayingChange(true),
    onPause: () => callbacks.current.onPlayingChange(false),
    onWaiting: () => callbacks.current.onStatus('loading'),
    onTimeUpdate: (event: { currentTarget: HTMLVideoElement }) => {
      const video = event.currentTarget;
      const buffered = video.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0;
      callbacks.current.onTimeUpdate(video.currentTime, video.duration || 0, buffered);
    },
    onError: () => callbacks.current.onStatus('error'),
    onEnded: () => callbacks.current.onPlayingChange(false),
  });
});
