import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function PlayIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <path d="M7.2 4.6a1 1 0 0 1 1.52-.85l11.1 6.9a1.1 1.1 0 0 1 0 1.87l-11.1 6.9a1 1 0 0 1-1.52-.85V4.6Z" />
    </svg>
  );
}

export function PlayMarkIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <path d="M8.8 4.8 18.4 12 8.8 19.2V4.8Z" />
    </svg>
  );
}

export function PauseIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <rect x="6" y="4.5" width="4.2" height="15" rx="1.2" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" />
    </svg>
  );
}

export function ReplayIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4 12a8 8 0 1 0 2.7-6" />
      <path d="M4 4v5h5" />
    </Svg>
  );
}

export function SearchIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.2 4.2" />
    </Svg>
  );
}

export function ArrowRightIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4.5 12h15" />
      <path d="m13.5 6 6 6-6 6" />
    </Svg>
  );
}

export function ArrowLeftIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M19.5 12h-15" />
      <path d="m10.5 18-6-6 6-6" />
    </Svg>
  );
}

export function ChevronLeftIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </Svg>
  );
}

export function PlusIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function CheckIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="m5 12.5 4.4 4.3L19 6.8" />
    </Svg>
  );
}

export function StarIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <path d="m12 2.8 2.82 5.72 6.31.92-4.57 4.45 1.08 6.29L12 17.21 6.36 20.18l1.08-6.29L2.87 9.44l6.31-.92L12 2.8Z" />
    </svg>
  );
}

export function CloseIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function MenuIcon({ size = 22, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Svg>
  );
}

export function VolumeIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z" />
      <path d="M15.5 9a4.4 4.4 0 0 1 0 6M18 6.6a7.8 7.8 0 0 1 0 10.8" />
    </Svg>
  );
}

export function MuteIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </Svg>
  );
}

export function FullscreenIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </Svg>
  );
}

export function FullscreenExitIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
    </Svg>
  );
}

export function CaptionsIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10.2 10.3a2.2 2.2 0 1 0 0 3.4M17 10.3a2.2 2.2 0 1 0 0 3.4" />
    </Svg>
  );
}

export function RewindIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M5 9.5V5h4.5" />
      <path d="M5.4 9.3A7.5 7.5 0 1 1 4.8 14" />
      <path d="M11.3 9.5v5M11.3 9.5h-1.6M11.3 14.5h-1.6" />
    </Svg>
  );
}

export function ForwardIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M19 9.5V5h-4.5" />
      <path d="M18.6 9.3A7.5 7.5 0 1 0 19.2 14" />
      <path d="M12.7 9.5v5M12.7 9.5h-1.6M12.7 14.5h-1.6" />
    </Svg>
  );
}

export function RetryIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4.5 12a7.5 7.5 0 0 1 13-5.1L20 9.5" />
      <path d="M20 4.5v5h-5" />
      <path d="M19.5 12a7.5 7.5 0 0 1-13 5.1L4 14.5" />
      <path d="M4 19.5v-5h5" />
    </Svg>
  );
}

export function FilmIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21" />
    </Svg>
  );
}

export function ShareIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </Svg>
  );
}

export function TrashIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12h9.4l.8-12M10 11v4.5M14 11v4.5" />
    </Svg>
  );
}

export function InfoIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.2" />
    </Svg>
  );
}

export function HomeIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="m3.5 10.8 8.5-7 8.5 7" />
      <path d="M5.5 9.4V20h4.2v-5.5h4.6V20h4.2V9.4" />
    </Svg>
  );
}

export function GridIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </Svg>
  );
}

export function TvIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <rect x="3" y="6" width="18" height="12" rx="2.6" />
      <path d="M8.5 21h7M12 18v3" />
    </Svg>
  );
}

export function BookmarkIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M6.5 4.5h11v15l-5.5-3.8-5.5 3.8v-15Z" />
    </Svg>
  );
}

export function DownloadIcon({ size = 20, ...props }: IconProps) {
  return (
    <Svg size={size} {...props}>
      <path d="M12 4v11" />
      <path d="m8 11 4 4 4-4" />
      <path d="M5 19.5h14" />
    </Svg>
  );
}
