import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEffect, useRef, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

interface EpisodePreviewProps {
  source?: string;
  poster?: string;
  active: boolean;
}

const CLIP_SECONDS = 12;
const FALLBACK_START = 20;

type VideoPlayerInstance = NonNullable<ComponentProps<typeof VideoView>['player']>;

export function EpisodePreview({ source, poster, active }: EpisodePreviewProps) {
  const clipStart = useRef(FALLBACK_START);
  const clipEnd = useRef(FALLBACK_START + CLIP_SECONDS);

  const player = useVideoPlayer(active && source ? source : null, (instance) => {
    instance.muted = true;
    instance.loop = false;
  }) as unknown as VideoPlayerInstance;

  const jumpToHighlight = () => {
    const duration = Number.isFinite(player.duration) && player.duration > 0 ? player.duration : 0;
    clipStart.current = duration
      ? Math.min(Math.max(duration * 0.3, 8), Math.max(duration - CLIP_SECONDS - 2, 0))
      : FALLBACK_START;
    clipEnd.current = clipStart.current + CLIP_SECONDS;
    try {
      player.currentTime = clipStart.current;
    } catch {
      // Ignore transient seek errors while the stream buffers.
    }
    player.play();
  };

  useEffect(() => {
    if (active && source && player.status === 'readyToPlay') jumpToHighlight();
    if (!active) player.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, source, player]);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (active && source && status === 'readyToPlay') jumpToHighlight();
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (active && currentTime > clipEnd.current) {
      try {
        player.currentTime = clipStart.current;
      } catch {
        // Ignore transient seek errors while the stream buffers.
      }
    }
  });

  if (!active || !source) {
    return (
      <View style={styles.frame}>
        {poster ? (
          <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Episode preview still" />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.frame}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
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
