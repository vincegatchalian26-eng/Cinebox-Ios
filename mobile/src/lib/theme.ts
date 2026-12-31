export const colors = {
  paper: '#FFFFFF',
  paperRaised: '#FFFFFF',
  ink: '#141414',
  inkSoft: '#2B2B2B',
  muted: '#595959',
  faint: '#6B6B6B',
  line: 'rgba(20,20,20,0.10)',
  lineStrong: 'rgba(20,20,20,0.22)',
  red: '#E01B2E',
  redDeep: '#A10E1E',
  redBright: '#FF7A84',
  redTile: '#E01B2E',
  white: '#FFFFFF',
  black: '#070707',
  night: '#151212',
  nightRaised: '#211D1D',
  nightLine: 'rgba(255,255,255,0.12)',
  nightMuted: '#B9ADAD',
  onNightMuted: 'rgba(255,255,255,0.64)',
  onNightSoft: 'rgba(255,255,255,0.86)',
  glass: 'rgba(255,255,255,0.88)',
  glassBorder: 'rgba(255,255,255,0.78)',
  glassDark: 'rgba(255,255,255,0.08)',
  glassDarkBorder: 'rgba(255,255,255,0.14)',
  scrim: 'rgba(20,20,20,0.46)',
  pageBackdrop: '#F1F1F1',
  overlay: 'rgba(0,0,0,0.55)',
  star: '#E01B2E',
  starDark: '#A10E1E',
  skeleton: 'rgba(20,20,20,0.07)',
  skeletonNight: 'rgba(255,255,255,0.08)',
  segmentTrack: '#F2F2F2',
  chipPaper: 'rgba(255,255,255,0.72)',
  chipBorder: 'rgba(20,20,20,0.14)',
} as const;

export type Tone = 'paper' | 'night';

export const roles = {
  paper: {
    surface: colors.paper,
    surfaceRaised: colors.paperRaised,
    surfaceInset: colors.segmentTrack,
    fg: colors.ink,
    fgSoft: colors.inkSoft,
    fgMuted: colors.muted,
    fgSubtle: colors.faint,
    border: colors.line,
    borderStrong: colors.lineStrong,
    accent: colors.red,
    accentPressed: colors.redDeep,
    onAccent: colors.white,
    link: colors.redDeep,
    danger: colors.redDeep,
  },
  night: {
    surface: colors.night,
    surfaceRaised: colors.nightRaised,
    surfaceInset: colors.nightRaised,
    fg: colors.white,
    fgSoft: colors.onNightSoft,
    fgMuted: colors.nightMuted,
    fgSubtle: colors.onNightMuted,
    border: colors.nightLine,
    borderStrong: 'rgba(255,255,255,0.28)',
    accent: colors.red,
    accentPressed: colors.redDeep,
    onAccent: colors.white,
    link: colors.redBright,
    danger: colors.redBright,
  },
} as const;

export const focusRing = {
  paper: '0 0 0 2px #FFFFFF, 0 0 0 4px rgba(224,27,46,0.55)',
  night: '0 0 0 2px #151212, 0 0 0 4px rgba(255,122,132,0.65)',
} as const;

export const fonts = {
  serif: 'Archivo-800',
  serifItalic: 'Archivo-800',
  regular: 'Archivo-400',
  medium: 'Archivo-500',
  semibold: 'Archivo-600',
  bold: 'Archivo-700',
  italic: 'Archivo-400',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 14,
  xl: 14,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: '#141414',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  bar: {
    shadowColor: '#141414',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
} as const;

export const layout = {
  gutter: 20,
  maxWidth: 480,
} as const;
