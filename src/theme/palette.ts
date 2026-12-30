/**
 * Palet sistem ui.shadcn.com (Zinc Neutral Dark & Crisp Light) untuk Arus.
 *
 * Menggunakan kontras monokrom zinc (#09090B → #0F0F12 → #18181B → #27272A)
 * dengan aksen utama monokrom kontras tinggi (#FAFAFA / #18181B),
 * hairline border 1px netral, serta warna semantik finansial yang tajam.
 */

export type ThemeMode = 'dark' | 'light' | 'system';

export type Palette = {
  canvas: string;
  surfacePrimary: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  surfacePressed: string;
  surfaceSelected: string;

  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  borderSubtle: string;
  borderStrong: string;
  focusRing: string;

  accentPrimary: string;
  accentStrong: string;
  accentSoft: string;
  onAccent: string;
  ctaGradientStart: string;
  ctaGradientEnd: string;

  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;

  /** Permukaan translucent netral, garis tepi 1px, dan top-edge highlight. */
  glassFillClear: string;
  glassFill: string;
  glassFillStrong: string;
  glassBorder: string;
  edgeLight: string;
  glassScrimClear: string;
  glassScrim: string;
  navigationGlassFill: string;
  glassGradientStart: string;
  glassGradientMid: string;
  glassGradientEnd: string;

  /** Layar terkunci selalu gelap, apa pun tema aktifnya. */
  darkSurface: string;
  darkLabel: string;
};

export const lightPalette: Palette = {
  canvas: '#FAFAFA',
  surfacePrimary: '#FFFFFF',
  surfaceSecondary: '#F4F4F5',
  surfaceElevated: '#FFFFFF',
  surfacePressed: '#E4E4E7',
  surfaceSelected: 'rgba(24, 24, 27, 0.06)',

  textPrimary: '#09090B',
  textSecondary: '#52525B',
  textTertiary: '#71717A',
  borderSubtle: '#E4E4E7',
  borderStrong: '#D4D4D8',
  focusRing: 'rgba(24, 24, 27, 0.24)',

  accentPrimary: '#18181B',
  accentStrong: '#09090B',
  accentSoft: 'rgba(24, 24, 27, 0.06)',
  onAccent: '#FAFAFA',
  ctaGradientStart: '#18181B',
  ctaGradientEnd: '#18181B',

  positive: '#0284C7',
  positiveSoft: 'rgba(2, 132, 199, 0.10)',
  negative: '#DC2626',
  negativeSoft: 'rgba(220, 38, 38, 0.10)',
  warning: '#D97706',
  warningSoft: 'rgba(217, 119, 6, 0.10)',
  info: '#2563EB',
  infoSoft: 'rgba(37, 99, 235, 0.10)',

  glassFillClear: 'rgba(255, 255, 255, 0.72)',
  glassFill: 'rgba(255, 255, 255, 0.88)',
  glassFillStrong: 'rgba(255, 255, 255, 0.96)',
  glassBorder: '#E4E4E7',
  edgeLight: 'rgba(255, 255, 255, 0.92)',
  glassScrimClear: 'rgba(250, 250, 250, 0.18)',
  glassScrim: 'rgba(250, 250, 250, 0.56)',
  navigationGlassFill: 'rgba(255, 255, 255, 0.90)',
  glassGradientStart: 'rgba(9, 9, 11, 0.09)',
  glassGradientMid: 'rgba(9, 9, 11, 0.06)',
  glassGradientEnd: 'rgba(9, 9, 11, 0.05)',

  darkSurface: '#09090B',
  darkLabel: '#FAFAFA',
};

export const darkPalette: Palette = {
  canvas: '#09090B',
  surfacePrimary: '#0F0F12',
  surfaceSecondary: '#18181B',
  surfaceElevated: '#1C1C21',
  surfacePressed: '#27272A',
  surfaceSelected: 'rgba(250, 250, 250, 0.09)',

  textPrimary: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textTertiary: '#71717A',
  borderSubtle: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  focusRing: 'rgba(250, 250, 250, 0.30)',

  accentPrimary: '#FAFAFA',
  accentStrong: '#FFFFFF',
  accentSoft: 'rgba(250, 250, 250, 0.08)',
  onAccent: '#09090B',
  ctaGradientStart: '#FAFAFA',
  ctaGradientEnd: '#FAFAFA',

  positive: '#38BDF8',
  positiveSoft: 'rgba(56, 189, 248, 0.13)',
  negative: '#F87171',
  negativeSoft: 'rgba(248, 113, 113, 0.14)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.14)',
  info: '#60A5FA',
  infoSoft: 'rgba(96, 165, 250, 0.14)',

  glassFillClear: 'rgba(15, 15, 18, 0.64)',
  glassFill: 'rgba(15, 15, 18, 0.86)',
  glassFillStrong: 'rgba(15, 15, 18, 0.94)',
  glassBorder: 'rgba(255, 255, 255, 0.10)',
  edgeLight: 'rgba(255, 255, 255, 0.08)',
  glassScrimClear: 'rgba(9, 9, 11, 0.20)',
  glassScrim: 'rgba(9, 9, 11, 0.56)',
  navigationGlassFill: 'rgba(9, 9, 11, 0.88)',
  glassGradientStart: 'rgba(255, 255, 255, 0.13)',
  glassGradientMid: 'rgba(255, 255, 255, 0.08)',
  glassGradientEnd: 'rgba(255, 255, 255, 0.05)',

  darkSurface: '#09090B',
  darkLabel: '#FAFAFA',
};
