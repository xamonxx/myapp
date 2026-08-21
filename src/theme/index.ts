import { Color } from 'expo-router';
import { Platform, type TextStyle } from 'react-native';

export const colors = {
  background: Platform.select({ ios: Color.ios.systemGroupedBackground, android: Color.android.dynamic.surface, default: '#F5F5F7' })!,
  surface: Platform.select({ ios: Color.ios.secondarySystemGroupedBackground, android: Color.android.dynamic.surfaceContainer, default: '#FBFBFC' })!,
  surfaceElevated: Platform.select({ ios: Color.ios.tertiarySystemGroupedBackground, android: Color.android.dynamic.surfaceContainerHigh, default: '#FFFFFF' })!,
  label: Platform.select({ ios: Color.ios.label, android: Color.android.dynamic.onSurface, default: '#111114' })!,
  secondaryLabel: Platform.select({ ios: Color.ios.secondaryLabel, android: Color.android.dynamic.onSurfaceVariant, default: '#6A6A70' })!,
  tertiaryLabel: Platform.select({ ios: Color.ios.tertiaryLabel, android: Color.android.dynamic.outline, default: '#939398' })!,
  separator: Platform.select({ ios: Color.ios.separator, android: Color.android.dynamic.outlineVariant, default: 'rgba(17,17,20,0.09)' })!,
  accent: Platform.select({ ios: Color.ios.systemTeal, android: Color.android.dynamic.primary, default: '#397582' })!,
  accentSoft: 'rgba(57,117,130,0.13)',
  onAccent: '#FFFFFF',
  income: '#258E70',
  incomeSoft: 'rgba(37,142,112,0.13)',
  expense: '#C75A55',
  expenseSoft: 'rgba(199,90,85,0.13)',
  warning: '#B87824',
  warningSoft: 'rgba(184,120,36,0.14)',
  dangerSoft: 'rgba(199,90,85,0.13)',
  savings: '#397C9C',
  savingsSoft: 'rgba(57,124,156,0.13)',
  darkSurface: '#0E1113',
  darkElevated: '#181C1F',
  darkLabel: '#F5F5F7',
  darkSecondary: '#A9B0B3',
  glassLight: 'rgba(252,252,253,0.76)',
  glassDark: 'rgba(24,27,30,0.78)',
  edgeLight: 'rgba(255,255,255,0.48)',
} as const;

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40, huge: 48, giant: 64 } as const;
export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, full: 999 } as const;
export const shadows = { surface: '0 1px 3px rgba(21,35,39,0.045)', floating: '0 8px 24px rgba(21,35,39,0.13)', overlay: '0 14px 36px rgba(10,18,21,0.18)' } as const;
export const material = { surface: { base: colors.surface, elevated: colors.surfaceElevated }, glass: { regularOpacity: 0.76, strongOpacity: 0.9, clearOpacity: 0.62, blur: 68 } } as const;
export const motion = { instant: 100, fast: 140, standard: 220, expressive: 320 } as const;
export const iconSize = { metadata: 16, control: 20, navigation: 24, action: 28 } as const;

export const type = {
  financialHero: { fontSize: 40, lineHeight: 46, letterSpacing: -1.2, fontWeight: '500', color: colors.label, fontVariant: ['tabular-nums'] },
  largeTitle: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: '700', color: colors.label },
  title: { fontSize: 24, lineHeight: 30, letterSpacing: -0.3, fontWeight: '600', color: colors.label },
  section: { fontSize: 19, lineHeight: 24, letterSpacing: -0.2, fontWeight: '600', color: colors.label },
  headline: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: colors.label },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400', color: colors.label },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: '400', color: colors.secondaryLabel },
  caption: { fontSize: 12, lineHeight: 17, letterSpacing: 0.1, fontWeight: '500', color: colors.secondaryLabel },
  micro: { fontSize: 11, lineHeight: 15, letterSpacing: 0.35, fontWeight: '600', color: colors.tertiaryLabel },
  money: { fontSize: 26, lineHeight: 32, letterSpacing: -0.45, fontWeight: '600', color: colors.label, fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyle>;
