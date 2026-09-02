import { Appearance, type TextStyle } from 'react-native';

import { darkPalette, lightPalette, type Palette } from './palette';

// Palet aktif disimpan di satu tempat dan diperbarui saat tema sistem berubah.
// `colors` sengaja berupa proxy tipis supaya setiap pembacaan properti mengambil
// nilai terkini: gaya inline dibuat ulang pada tiap render, jadi warnanya ikut
// berubah tanpa satu pun layar perlu berlangganan sendiri.
let activePalette: Palette = Appearance.getColorScheme() === 'dark' ? darkPalette : lightPalette;

Appearance.addChangeListener(({ colorScheme }) => {
  activePalette = colorScheme === 'dark' ? darkPalette : lightPalette;
});

/** Nama lama dipertahankan sebagai alias agar layar lama tetap jalan. */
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

export const colors = new Proxy({} as Palette & LegacyColors, {
  get(_target, key: string) {
    const alias = (aliases as Record<string, keyof Palette>)[key];
    return activePalette[alias ?? (key as keyof Palette)];
  },
}) as Palette & LegacyColors;

/** Untuk komponen yang perlu tahu mode aktif, misalnya memilih tint blur. */
export const isDarkMode = () => activePalette === darkPalette;

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40, huge: 48 } as const;
export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, full: 999 } as const;

/** Elevasi lembut. Kartu tidak memakai border; kedalamannya dari sini. */
export const shadows = {
  surface: '0 6px 20px rgba(8,30,26,0.06)',
  raised: '0 10px 28px rgba(8,30,26,0.10)',
  floating: '0 14px 34px rgba(4,25,21,0.18)',
  overlay: '0 20px 52px rgba(4,18,16,0.26)',
} as const;

export const material = { glass: { blur: 60, borderWidth: 1 } } as const;

/**
 * Radius anak yang benar-benar sejajar dengan induknya. Lengkung dalam harus
 * lebih kecil sebesar jarak paddingnya; kalau tidak, kedua lengkung terlihat
 * saling meleset meski selisihnya kecil.
 */
export const innerRadius = (outer: number, padding: number) => Math.max(radius.xs, outer - padding - material.glass.borderWidth);
export const iconSize = { metadata: 16, control: 20, navigation: 24, action: 28 } as const;

export const font = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

/**
 * Skala tipografi tanpa warna. Warna tidak boleh dibekukan di sini karena objek
 * ini dibuat satu kali; `AppText` yang memasangnya saat render lewat `tone`.
 */
export type TextTone = 'primary' | 'secondary' | 'tertiary';

export const type = {
  financialHero: { fontFamily: font.bold, fontSize: 42, lineHeight: 48, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  largeTitle: { fontFamily: font.bold, fontSize: 34, lineHeight: 39, letterSpacing: -1.05 },
  title: { fontFamily: font.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  section: { fontFamily: font.semibold, fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  headline: { fontFamily: font.semibold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  subhead: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 17, letterSpacing: 0.1 },
  micro: { fontFamily: font.semibold, fontSize: 11, lineHeight: 15, letterSpacing: 0.35 },
  money: { fontFamily: font.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.45, fontVariant: ['tabular-nums'] },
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
