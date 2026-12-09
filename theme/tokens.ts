import { Platform } from 'react-native';

/**
 * Coastal Ocean & Warm Buttercream Theme Palette (matching web frontend):
 * - Ocean Canvas: #086288 / #075576 / #064B68
 * - Buttercream Surfaces: #FFF6DC (card), #FFEFC4 (well), #F2DFAC (recessed), #FFFDF5 (input)
 * - Typography Ink: #063B54 (primary), #2E5E76 (secondary), #5D8296 (muted)
 * - Secondary Ocean: #4D8DBA
 * - Signal Highlight: #F97316 (used strictly for small badges/accents, never sliders)
 */
export const palette = {
  // Primary Coastal Ocean (replaces legacy Cherry)
  cherryBloom: '#086288',
  deepCherry: '#064B68',
  cherryAccent: '#4D8DBA',
  cherryGlow: '#4D8DBA',
  softRose: '#4D8DBA',

  // Secondary Warm Buttercream Surfaces
  palePink: '#FFF6DC',
  roseMist: '#FFEFC4',
  blush: '#F2DFAC',
  softGridPink: 'rgba(6, 59, 84, 0.12)',
  warmWhite: '#FFFDF5',

  // Typography Ink
  textPrimary: '#063B54',
  textSecondary: '#2E5E76',
  textMuted: '#5D8296',
  textDisabled: '#8BA4B2',

  // Status
  success: '#187958',
  warning: '#9F5B0D',
  danger: '#B43228',
  info: '#4D8DBA',
  signalOrange: '#F97316',
  signalOrangeInk: '#1F0D02',
  signalText: '#B84208',
  buttercreamText: '#FFEFC4',

  // Semantic Aliases
  primary: '#086288',
  primaryText: '#FFEFC4',
  primaryGlow: '#4D8DBA',
  text: '#063B54',
  mutedText: '#2E5E76',
  subtleText: '#5D8296',
  disabledText: '#8BA4B2',
  background: '#086288',
  surface: '#FFF6DC',
  surfaceGlass: '#FFEFC4',
  border: 'rgba(6, 59, 84, 0.12)',
  borderSoft: 'rgba(6, 59, 84, 0.08)',
  statusDanger: '#B43228',
} as const;

export const colors = {
  light: {
    background: '#086288',
    surface: '#FFF6DC',
    surfaceGlass: '#FFEFC4',
    border: 'rgba(6, 59, 84, 0.14)',
    borderSoft: 'rgba(6, 59, 84, 0.08)',
    text: '#063B54',
    mutedText: '#2E5E76',
    subtleText: '#5D8296',
    disabledText: '#8BA4B2',
    primary: '#086288',
    primaryDark: '#064B68',
    primaryLight: '#4D8DBA',
    primaryGlow: '#4D8DBA',
    primaryText: '#FFEFC4',
    danger: '#B43228',
    success: '#187958',
    warning: '#9F5B0D',
    info: '#4D8DBA',
    blush: '#F2DFAC',
    roseMist: '#FFEFC4',
    gridPink: 'rgba(255, 239, 196, 0.22)',
  },
  dark: {
    background: '#064B68',
    surface: '#FFF6DC',
    surfaceGlass: '#FFEFC4',
    border: 'rgba(6, 59, 84, 0.14)',
    borderSoft: 'rgba(6, 59, 84, 0.08)',
    text: '#063B54',
    mutedText: '#2E5E76',
    subtleText: '#5D8296',
    disabledText: '#8BA4B2',
    primary: '#086288',
    primaryDark: '#064B68',
    primaryLight: '#4D8DBA',
    primaryGlow: '#4D8DBA',
    primaryText: '#FFEFC4',
    danger: '#B43228',
    success: '#187958',
    warning: '#9F5B0D',
    info: '#4D8DBA',
    blush: '#F2DFAC',
    roseMist: '#FFEFC4',
    gridPink: 'rgba(255, 239, 196, 0.22)',
  },
} as const;

export const spacing = {
  4: 4,
  8: 8,
  12: 12,
  16: 16,
  24: 24,
  32: 32,
  48: 48,
  64: 64,
  96: 96,
  128: 128,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  20: 20,
} as const;

export const fonts = {
  heading: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  body: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  accent: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  mascot: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  mono: "'Martian Mono', monospace",
} as const;

export const fontFamilies = fonts;

export const typography = {
  xs: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  sm: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  md: { fontFamily: fonts.body, fontSize: 18, lineHeight: 26 },
  title: {
    fontFamily: fonts.heading,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
  },
  h2: {
    fontFamily: fonts.heading,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
  },
  h1: {
    fontFamily: fonts.heading,
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '700' as const,
  },
  hero: {
    fontFamily: fonts.heading,
    fontSize: 48,
    lineHeight: 52,
    fontWeight: '700' as const,
  },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  accent: { fontFamily: fonts.accent },
  mascot: { fontFamily: fonts.mascot },
  mono: { fontFamily: fonts.mono },
} as const;

export const radius = {
  card: 20,
  button: 14,
  input: 12,
  pill: 9999,
  sm: 8,
  md: 14,
  lg: 20,
  full: 9999,
} as const;

export const glassCardStyle = {
  backgroundColor: '#FFF6DC',
  borderColor: 'rgba(6, 59, 84, 0.12)',
  borderWidth: 1,
  borderRadius: 20,
  overflow: 'hidden' as const,
  ...(Platform.OS === 'web'
    ? ({
        elevation: 4,
        boxShadow: '4px 4px 10px rgba(4, 34, 50, 0.22)',
      } as any)
    : {}),
} as const;
