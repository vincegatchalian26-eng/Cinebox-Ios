export type PlayerStatus = 'loading' | 'ready' | 'error';

export interface PlayerHandle {
  toggle: () => void;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  enterFullscreen: () => void;
  startPictureInPicture?: () => void;
}

export interface PlayerSurfaceProps {
  source: string;
  onPlayingChange: (playing: boolean) => void;
  onTimeUpdate: (currentTime: number, duration: number, buffered: number) => void;
  onStatus: (status: PlayerStatus) => void;
}
