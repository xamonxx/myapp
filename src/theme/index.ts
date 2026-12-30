import { Appearance, useColorScheme, type TextStyle } from 'react-native';

import { useAppStore } from '@/stores/app-store';
import { darkPalette, lightPalette, type Palette, type ThemeMode } from './palette';

export type { Palette, ThemeMode };

function resolveScheme(mode: ThemeMode, systemScheme = Appearance.getColorScheme()): 'dark' | 'light' {
  if (mode === 'dark' || mode === 'light') return mode;
  return systemScheme === 'light' ? 'light' : 'dark';
}

let currentThemeMode: ThemeMode = 'dark';
let activePalette: Palette = darkPalette;

export function applyThemeMode(mode: ThemeMode) {
  currentThemeMode = mode;
  activePalette = resolveScheme(mode) === 'dark' ? darkPalette : lightPalette;
}

Appearance.addChangeListener(({ colorScheme }) => {
  if (currentThemeMode === 'system') {
    activePalette = resolveScheme('system', colorScheme) === 'dark' ? darkPalette : lightPalette;
  }
});

/** Nama lama dipertahankan sebagai alias agar layar & test lama tetap berjalan. */
const aliases = {
  background: 'canvas',
  surface: 'surfacePrimary',
  label: 'textPrimary',
  secondaryLabel: 'textSecondary',
  tertiaryLabel: 'textTertiary',
  separator: 'borderSubtle',
  accent: 'accentPrimary',
  income: 'positive',
  incomeSoft: 'positiveSoft',
  expense: 'negative',
  expenseSoft: 'negativeSoft',
  dangerSoft: 'negativeSoft',
  savings: 'info',
  savingsSoft: 'infoSoft',
} as const satisfies Record<string, keyof Palette>;

type LegacyColors = { [K in keyof typeof aliases]: string };
export type ThemeColors = Palette & LegacyColors;

function buildResolvedColors(palette: Palette): ThemeColors {
  const resolved = { ...palette } as Record<string, string>;
  for (const [alias, target] of Object.entries(aliases)) {
    resolved[alias] = palette[target];
  }
  return resolved as ThemeColors;
}

const lightColors = buildResolvedColors(lightPalette);
const darkColors = buildResolvedColors(darkPalette);

export const colors = new Proxy({} as ThemeColors, {
  get(_target, key: string) {
    const alias = (aliases as Record<string, keyof Palette>)[key];
    return activePalette[alias ?? (key as keyof Palette)];
  },
}) as ThemeColors;

/** Untuk komponen yang perlu tahu mode aktif (termasuk non-hook helpers). */
export const isDarkMode = () => activePalette === darkPalette;

/** Hook reaktif agar komponen langsung merender ulang saat pengguna mengubah tema. */
export function useResolvedTheme() {
  const systemScheme = useColorScheme();
  const themeMode = useAppStore((state) => state.themeMode);
  const scheme = resolveScheme(themeMode, systemScheme);
  const dark = scheme === 'dark';
  activePalette = dark ? darkPalette : lightPalette;
  currentThemeMode = themeMode;
  return {
    dark,
    scheme,
    themeMode,
    palette: activePalette,
    colors: dark ? darkColors : lightColors,
  };
}

export const spacing = { xxs: 4, xs: 6, sm: 10, md: 14, lg: 18, xl: 22, xxl: 28, xxxl: 36, huge: 44 } as const;
export const radius = { xs: 6, sm: 8, md: 10, lg: 14, xl: 18, xxl: 22, full: 999 } as const;

/** Elevasi directional bertint obsidian netral ala shadcn/ui. */
export const shadows = {
  surface: '0 2px 10px rgba(0, 0, 0, 0.22)',
  raised: '0 6px 20px rgba(0, 0, 0, 0.30)',
  floating: '0 10px 28px rgba(0, 0, 0, 0.38)',
  overlay: '0 18px 48px rgba(0, 0, 0, 0.50)',
} as const;

export const material = { glass: { blur: 48, borderWidth: 1 } } as const;

/** Radius anak yang sejajar optik terhadap lengkung induknya. */
export const innerRadius = (outer: number, padding: number) =>
  Math.max(radius.xs, outer - padding - material.glass.borderWidth);

export const iconSize = { metadata: 14, control: 18, navigation: 20, action: 22 } as const;

export const font = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

export type TextTone = 'primary' | 'secondary' | 'tertiary';

/**
 * Skala tipografi compact & optical tracking (Geist + tabular-nums).
 * Warna dipasang saat render oleh `AppText` agar selalu sinkron dengan tema aktif.
 */
export const type = {
  financialHero: { fontFamily: font.bold, fontSize: 34, lineHeight: 40, letterSpacing: -1.1, fontVariant: ['tabular-nums'] },
  largeTitle: { fontFamily: font.bold, fontSize: 26, lineHeight: 31, letterSpacing: -0.65 },
  title: { fontFamily: font.semibold, fontSize: 20, lineHeight: 25, letterSpacing: -0.35 },
  section: { fontFamily: font.semibold, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  headline: { fontFamily: font.semibold, fontSize: 14.5, lineHeight: 19.5, letterSpacing: -0.1 },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  subhead: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  micro: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14.5, letterSpacing: 0.35 },
  money: { fontFamily: font.semibold, fontSize: 22, lineHeight: 27, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyle>;

export const textTone: Record<keyof typeof type, TextTone> = {
  financialHero: 'primary',
  largeTitle: 'primary',
  title: 'primary',
  section: 'primary',
  headline: 'primary',
  body: 'primary',
  subhead: 'secondary',
  caption: 'secondary',
  micro: 'tertiary',
  money: 'primary',
};
