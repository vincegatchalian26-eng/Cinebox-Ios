import { useEvent, useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import { forwardRef, useEffect, useImperativeHandle, useRef, type ComponentProps } from 'react';
import { Platform, StyleSheet } from 'react-native';

import type { PlayerHandle, PlayerStatus, PlayerSurfaceProps } from './player-types';

type VideoPlayerInstance = NonNullable<ComponentProps<typeof VideoView>['player']>;

export const PlayerSurface = forwardRef<PlayerHandle, PlayerSurfaceProps>(function PlayerSurface(
  { source, onPlayingChange, onTimeUpdate, onStatus },
  ref,
) {
  const viewRef = useRef<VideoView>(null);
  const callbacks = useRef({ onPlayingChange, onTimeUpdate, onStatus });
  callbacks.current = { onPlayingChange, onTimeUpdate, onStatus };

  const player = useVideoPlayer(source, (instance) => {
    instance.timeUpdateEventInterval = 0.25;
    instance.play();
  }) as unknown as VideoPlayerInstance;

  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  useEventListener(player, 'timeUpdate', (payload) => {
    const duration = Number.isFinite(player.duration) ? player.duration : 0;
    callbacks.current.onTimeUpdate(payload.currentTime ?? 0, duration, payload.bufferedPosition ?? 0);
  });

  useEffect(() => {
    callbacks.current.onPlayingChange(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    const mapped: PlayerStatus =
      status === 'readyToPlay' ? 'ready' : status === 'error' ? 'error' : 'loading';
    callbacks.current.onStatus(mapped);
  }, [status]);

  useImperativeHandle(
    ref,
    () => ({
      toggle: () => {
        if (player.playing) player.pause();
        else player.play();
      },
      seekBy: (seconds: number) => {
        player.seekBy(seconds);
      },
      seekTo: (seconds: number) => {
        player.currentTime = seconds;
      },
      enterFullscreen: () => {
        viewRef.current?.enterFullscreen().catch(() => undefined);
      },
      startPictureInPicture: () => {
        viewRef.current?.startPictureInPicture().catch(() => undefined);
      },
    }),
    [player],
  );

  return (
    <VideoView
      ref={viewRef}
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
      allowsPictureInPicture={Platform.OS === 'android'}
      startsPictureInPictureAutomatically={Platform.OS === 'android'}
    />
  );
});
