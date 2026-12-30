export const colors = {
  paper: '#F6F1E8',
  paperRaised: '#FBF8F3',
  ink: '#171310',
  inkSoft: '#3F3832',
  muted: '#6E6459',
  faint: '#8C8175',
  line: 'rgba(23,19,16,0.10)',
  lineStrong: 'rgba(23,19,16,0.16)',
  red: '#D91F2C',
  redDeep: '#B71B2A',
  redBright: '#FF7A84',
  redTile: '#E11D2E',
  white: '#FFFFFF',
  black: '#070707',
  night: '#151212',
  nightRaised: '#211D1D',
  nightLine: 'rgba(255,255,255,0.12)',
  nightMuted: '#B9ADAD',
  onNightMuted: 'rgba(255,255,255,0.64)',
  onNightSoft: 'rgba(255,255,255,0.86)',
  glass: 'rgba(251,248,243,0.8)',
  glassBorder: 'rgba(255,255,255,0.78)',
  glassDark: 'rgba(255,255,255,0.08)',
  glassDarkBorder: 'rgba(255,255,255,0.14)',
  scrim: 'rgba(20,15,12,0.46)',
  pageBackdrop: '#E9E3D8',
  overlay: 'rgba(0,0,0,0.55)',
  star: '#FFCF7A',
  starDark: '#A96A12',
  skeleton: 'rgba(23,19,16,0.07)',
  skeletonNight: 'rgba(255,255,255,0.08)',
  segmentTrack: '#EDE7DB',
  chipPaper: 'rgba(255,255,255,0.72)',
  chipBorder: 'rgba(23,19,16,0.14)',
} as const;

export const fonts = {
  serif: 'InstrumentSerif',
  serifItalic: 'InstrumentSerif-Italic',
  regular: 'InterTight-400',
  medium: 'InterTight-500',
  semibold: 'InterTight-600',
  bold: 'InterTight-700',
  italic: 'InterTight-Italic-400',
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
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: '#1F140E',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  bar: {
    shadowColor: '#1F140E',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
} as const;

export const layout = {
  gutter: 20,
  maxWidth: 480,
} as const;
