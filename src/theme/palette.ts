/**
 * Palet eksplisit untuk terang dan gelap.
 *
 * Sebelumnya warna permukaan diambil dari `Color.android.dynamic.*`. Di Android
 * itu bukan PlatformColor: fungsinya memanggil modul native lalu mengembalikan
 * satu string hex berdasarkan tema **pada saat properti dibaca**. Karena tema
 * dibaca di module scope, warnanya membeku pada mode saat aplikasi pertama
 * dimuat dan tidak pernah ikut berubah ketika pengguna mengganti tema sistem.
 *
 * Menetapkan palet sendiri menyelesaikan itu sekaligus memberi kendali penuh
 * atas hierarki canvas → surface → elevated → glass → selected, dan membuat
 * identitas Arus sama persis di iOS maupun Android.
 */

export type Palette = {
  canvas: string;
  surfacePrimary: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  surfaceSelected: string;

  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  borderSubtle: string;

  accentPrimary: string;
  accentStrong: string;
  accentSoft: string;
  onAccent: string;

  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;

  /** Material glass: isian, isian pekat, garis tepi, dan highlight atas. */
  glassFillClear: string;
  glassFill: string;
  glassFillStrong: string;
  glassBorder: string;
  edgeLight: string;
  /** Scrim tipis di atas lapisan blur, agar teks tetap terbaca. */
  glassScrimClear: string;
  glassScrim: string;
  /** Lapisan adaptif khusus navigasi agar tint blur Android tidak memutih. */
  navigationGlassFill: string;

  /** Layar terkunci selalu gelap, apa pun tema sistemnya. */
  darkSurface: string;
  darkLabel: string;
};

export const lightPalette: Palette = {
  canvas: '#F4F6F4',
  surfacePrimary: '#FFFFFF',
  surfaceSecondary: '#ECEFEC',
  surfaceElevated: '#FFFFFF',
  surfaceSelected: 'rgba(23,121,95,0.12)',

  textPrimary: '#14181A',
  textSecondary: '#5B6562',
  textTertiary: '#68726F',
  borderSubtle: 'rgba(20,24,26,0.09)',

  accentPrimary: '#17795F',
  accentStrong: '#0F5B47',
  accentSoft: 'rgba(23,121,95,0.12)',
  onAccent: '#FFFFFF',

  positive: '#1E7D5F',
  positiveSoft: 'rgba(30,125,95,0.12)',
  negative: '#B54843',
  negativeSoft: 'rgba(192,82,77,0.12)',
  warning: '#955D12',
  warningSoft: 'rgba(160,101,21,0.13)',
  info: '#34718F',
  infoSoft: 'rgba(52,113,143,0.12)',

  glassFillClear: 'rgba(255,255,255,0.36)',
  glassFill: 'rgba(255,255,255,0.72)',
  glassFillStrong: 'rgba(255,255,255,0.88)',
  glassBorder: 'rgba(20,24,26,0.07)',
  edgeLight: 'rgba(255,255,255,0.9)',
  glassScrimClear: 'rgba(255,255,255,0.10)',
  glassScrim: 'rgba(255,255,255,0.34)',
  navigationGlassFill: 'rgba(244,246,244,0.58)',

  darkSurface: '#0E1113',
  darkLabel: '#F2F4F3',
};

export const darkPalette: Palette = {
  canvas: '#0D1014',
  surfacePrimary: '#12171C',
  surfaceSecondary: '#171D22',
  surfaceElevated: '#1C2329',
  surfaceSelected: 'rgba(49,199,161,0.18)',

  textPrimary: '#F4F6F8',
  textSecondary: '#A8B0B8',
  textTertiary: '#747D86',
  borderSubtle: 'rgba(255,255,255,0.10)',

  accentPrimary: '#31C7A1',
  accentStrong: '#42DAB5',
  accentSoft: 'rgba(49,199,161,0.16)',
  onAccent: '#04231B',

  positive: '#36C99B',
  positiveSoft: 'rgba(54,201,155,0.14)',
  negative: '#EF6B6B',
  negativeSoft: 'rgba(239,107,107,0.14)',
  warning: '#E6A34B',
  warningSoft: 'rgba(230,163,75,0.15)',
  info: '#55A9D8',
  infoSoft: 'rgba(85,169,216,0.14)',

  glassFillClear: 'rgba(24,30,33,0.42)',
  glassFill: 'rgba(28,34,37,0.72)',
  glassFillStrong: 'rgba(26,32,35,0.9)',
  glassBorder: 'rgba(255,255,255,0.11)',
  edgeLight: 'rgba(255,255,255,0.08)',
  glassScrimClear: 'rgba(10,14,16,0.14)',
  glassScrim: 'rgba(16,21,23,0.38)',
  navigationGlassFill: 'rgba(14,18,20,0.70)',

  darkSurface: '#0E1113',
  darkLabel: '#F2F4F3',
};
