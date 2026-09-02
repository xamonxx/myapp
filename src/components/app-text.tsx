import { Text, useColorScheme, type TextProps } from 'react-native';

import { colors, textTone, type } from '@/theme';

const TONE_COLOR = {
  primary: () => colors.textPrimary,
  secondary: () => colors.textSecondary,
  tertiary: () => colors.textTertiary,
} as const;

// `selectable` sengaja tidak dinyalakan secara default: tekan-tahan untuk
// menyeleksi teks merebut gesture dari baris yang bisa ditekan. Layar yang
// memang perlu menyalin teks, seperti pesan error, mengaktifkannya sendiri.
export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: keyof typeof type }) {
  // Berlangganan tema di sini agar teks ikut berubah warna begitu pengguna
  // mengganti mode sistem, tanpa perlu menunggu induknya dirender ulang.
  useColorScheme();
  return <Text style={[type[variant], { color: TONE_COLOR[textTone[variant]]() }, style]} {...props} />;
}
