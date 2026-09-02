import type { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Satu tempat untuk memilih ikon.
 *
 * Sebelumnya nama glyph tersebar di belasan file, jadi maknanya ikut melenceng
 * satu per satu: tab Utang memakai `swap-horizontal` (yang dibaca "transfer"),
 * tab Pengaturan memakai `tune-variant` (yang dibaca "filter"), dan rekening
 * e-wallet memakai `cellphone` (yang dibaca "ponsel"). Dikumpulkan di sini,
 * setiap pilihan bisa diperiksa berdampingan.
 */
export type Glyph = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Pasangan outline/filled. Tab aktif memakai varian filled sehingga statusnya
 * punya penanda kedua di luar warna — syarat DESIGN.md §10.
 */
export type DualIcon = { outline: Glyph; filled: Glyph };

export const tabIcons: Record<string, DualIcon> = {
  dashboard: { outline: 'view-dashboard-outline', filled: 'view-dashboard' },
  transactions: { outline: 'receipt-text-outline', filled: 'receipt-text' },
  debts: { outline: 'hand-coin-outline', filled: 'hand-coin' },
  savings: { outline: 'piggy-bank-outline', filled: 'piggy-bank' },
  settings: { outline: 'cog-outline', filled: 'cog' },
};

export const fallbackTabIcon: DualIcon = { outline: 'circle-outline', filled: 'circle' };

/** Arah arus uang. Satu keluarga panah dipakai di baris, kartu, dan detail. */
export const flowIcons = {
  in: 'arrow-bottom-left',
  out: 'arrow-top-right',
  transfer: 'bank-transfer',
} as const satisfies Record<string, Glyph>;

export const uiIcons = {
  calendar: 'calendar-outline',
  calendarMonth: 'calendar-month-outline',
  chevronDown: 'chevron-down',
  chevronUp: 'chevron-up',
  chevronLeft: 'chevron-left',
  chevronRight: 'chevron-right',
  close: 'close',
  clearField: 'close-circle',
  copy: 'content-copy',
  search: 'magnify',
  plus: 'plus',
  wallet: 'wallet-outline',
  visible: 'eye-outline',
  hidden: 'eye-off-outline',
} as const satisfies Record<string, Glyph>;

/** Ikon rekening per jenis, dipakai saat institusi tidak punya logo resmi. */
export const accountIcons = {
  CASH: 'cash-multiple',
  EWALLET: 'wallet-bifold-outline',
  BANK: 'bank-outline',
  OTHER: 'wallet-outline',
} as const satisfies Record<string, Glyph>;
