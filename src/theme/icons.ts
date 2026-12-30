/**
 * Satu sumber nama ikon semantik untuk seluruh aplikasi Arus.
 * Semua dirender oleh `AppIcon` menggunakan `lucide-react-native` (SVG tajam
 * dengan ketebalan garis seragam di iOS, Android, dan Web).
 */
export type AppIconName =
  // Navigasi & Tab
  | 'dashboard'
  | 'transactions'
  | 'debts'
  | 'savings'
  | 'assistant'
  | 'settings'
  // Arus uang & tren
  | 'flow-in'
  | 'flow-out'
  | 'flow-transfer'
  | 'trending-up'
  | 'trending-down'
  | 'arrow-up-right'
  | 'arrow-down-left'
  | 'arrow-down-right'
  // Kontrol UI
  | 'calendar'
  | 'calendar-range'
  | 'calendar-clock'
  | 'chevron-down'
  | 'chevron-up'
  | 'chevron-left'
  | 'chevron-right'
  | 'close'
  | 'clear-field'
  | 'copy'
  | 'search'
  | 'plus'
  | 'plus-circle'
  | 'minus'
  | 'wallet'
  | 'visible'
  | 'hidden'
  | 'check'
  | 'check-circle'
  | 'circle'
  | 'alert-circle'
  | 'alert-triangle'
  | 'info'
  | 'equal'
  | 'lock'
  | 'shield'
  | 'trash'
  | 'archive'
  | 'more-vertical'
  | 'more-horizontal'
  | 'paperclip'
  | 'mic'
  | 'send'
  | 'stop'
  | 'image'
  | 'camera'
  | 'upload'
  | 'download'
  | 'export'
  | 'import'
  | 'chart-bar'
  | 'chart-pie'
  | 'table'
  | 'target'
  | 'bank'
  | 'cash'
  | 'ewallet'
  | 'card'
  | 'history'
  | 'refresh'
  | 'clipboard-check'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'activity'
  | 'file-search'
  | 'file-text'
  | 'arrow-down'
  | 'bot'
  | 'loader-circle'
  | 'corner-down-left'
  | 'bell'
  | 'bell-ring'
  | 'bell-off'
  | 'check-check'
  | 'clock'
  | 'sliders-horizontal'
  // Kategori
  | 'food'
  | 'coffee'
  | 'shopping-cart'
  | 'shopping-bag'
  | 'car'
  | 'fuel'
  | 'home'
  | 'zap'
  | 'droplets'
  | 'smartphone'
  | 'wifi'
  | 'heart-pulse'
  | 'graduation-cap'
  | 'shirt'
  | 'dumbbell'
  | 'film'
  | 'gift'
  | 'paw'
  | 'baby'
  | 'wrench'
  | 'plane'
  | 'briefcase'
  | 'tag'
  | 'circle-dot';

/** Tetap mengekspor `Glyph` sebagai alias agar tipe lama tetap kompatibel. */
export type Glyph = AppIconName | (string & {});

export const tabIcons: Record<string, AppIconName> = {
  dashboard: 'dashboard',
  transactions: 'transactions',
  debts: 'debts',
  savings: 'savings',
  assistant: 'assistant',
  settings: 'settings',
};

export const fallbackTabIcon: AppIconName = 'circle-dot';

export const flowIcons = {
  in: 'flow-in',
  out: 'flow-out',
  transfer: 'flow-transfer',
} as const satisfies Record<string, AppIconName>;

export const uiIcons = {
  calendar: 'calendar',
  calendarMonth: 'calendar-range',
  chevronDown: 'chevron-down',
  chevronUp: 'chevron-up',
  chevronLeft: 'chevron-left',
  chevronRight: 'chevron-right',
  close: 'close',
  clearField: 'clear-field',
  copy: 'copy',
  search: 'search',
  plus: 'plus',
  wallet: 'wallet',
  visible: 'visible',
  hidden: 'hidden',
} as const satisfies Record<string, AppIconName>;

export const accountIcons = {
  CASH: 'cash',
  EWALLET: 'ewallet',
  BANK: 'bank',
  OTHER: 'wallet',
} as const satisfies Record<string, AppIconName>;

/** Daftar ikon kategori modern untuk pemilih di CategorySheet. */
export const CATEGORY_ICON_CHOICES: AppIconName[] = [
  'food',
  'coffee',
  'shopping-cart',
  'shopping-bag',
  'car',
  'fuel',
  'home',
  'zap',
  'droplets',
  'smartphone',
  'wifi',
  'heart-pulse',
  'graduation-cap',
  'shirt',
  'dumbbell',
  'film',
  'gift',
  'paw',
  'baby',
  'wrench',
  'plane',
  'cash',
  'briefcase',
  'trending-up',
];
