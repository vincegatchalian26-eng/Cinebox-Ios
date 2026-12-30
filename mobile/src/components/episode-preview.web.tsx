import { Image } from 'expo-image';
import Hls from 'hls.js';
import { createElement, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

interface EpisodePreviewProps {
  source?: string;
  poster?: string;
  active: boolean;
}

const CLIP_SECONDS = 12;
const FALLBACK_START = 20;

const videoStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  backgroundColor: '#000000',
} as const;

export function EpisodePreview({ source, poster, active }: EpisodePreviewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!active || !source || !video) return;
    let hls: Hls | null = null;
    let clipStart = FALLBACK_START;
    let clipEnd = FALLBACK_START + CLIP_SECONDS;

    const jumpToHighlight = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      clipStart = duration
        ? Math.min(Math.max(duration * 0.3, 8), Math.max(duration - CLIP_SECONDS - 2, 0))
        : FALLBACK_START;
      clipEnd = clipStart + CLIP_SECONDS;
      try {
        video.currentTime = clipStart;
      } catch {
        // Seeking before the media is seekable is harmless; playback starts from the beginning.
      }
      video.play().catch(() => undefined);
    };

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hls.loadSource(source);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, jumpToHighlight);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source;
      video.addEventListener('loadedmetadata', jumpToHighlight, { once: true });
    }

    const onTimeUpdate = () => {
      if (video.currentTime > clipEnd) {
        try {
          video.currentTime = clipStart;
        } catch {
          // Ignore transient seek errors while the stream buffers.
        }
      }
    };
    video.addEventListener('timeupdate', onTimeUpdate);

    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', jumpToHighlight);
      video.pause();
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [active, source]);

  return (
    <View style={styles.frame}>
      {poster ? (
        <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Episode preview still" />
      ) : null}
      {active && source
        ? createElement('video', {
            ref: videoRef,
            muted: true,
            playsInline: true,
            preload: 'auto',
            style: videoStyle,
            'aria-label': 'Episode preview playing',
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#111111',
  },
});
