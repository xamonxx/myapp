import { darkPalette, lightPalette } from './palette';
import { formatCompactMoney } from '@/utils/currency';

/**
 * Kontrak palet terpusat Apache ECharts bergaya Vercel Geist (Dual-Theme).
 * Menjamin nol hex mentah di JSX komponen halaman dan nol warna hijau.
 */
export function getChartTheme(isDark: boolean, reducedMotion = false) {
  const p = isDark ? darkPalette : lightPalette;

  const ink = p.textPrimary;
  const inkSecondary = p.textSecondary;
  const inkTertiary = p.textTertiary;
  const splitLineColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(9, 9, 11, 0.07)';
  const axisLineColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(9, 9, 11, 0.14)';

  return {
    isDark,
    ink,
    inkSecondary,
    inkTertiary,
    primary: p.info,
    secondary: isDark ? '#A78BFA' : '#6366F1',
    positive: p.positive,
    warning: p.warning,
    negative: p.negative,
    onFill: '#FFFFFF',
    cellBorder: p.surfacePrimary,

    /** Bar finansial monokrom berstandar shadcn Zinc (alabaster di Dark, carbon di Light). */
    omzetBar: isDark ? '#FAFAFA' : '#18181B',
    neutralBar: isDark ? '#52525B' : '#A1A1AA',

    /** Fill kontras tinggi selaras tema shadcn (Blue / Indigo / Sky / Amber / Red). */
    primaryFill: isDark ? '#3B82F6' : '#2563EB',
    secondaryFill: isDark ? '#6366F1' : '#4F46E5',
    positiveFill: isDark ? '#38BDF8' : '#0284C7',
    warningFill: isDark ? '#FBBF24' : '#D97706',
    negativeFill: isDark ? '#F87171' : '#DC2626',

    /** 9 warna portofolio kontras tinggi selaras shadcn Zinc. */
    treemapPalette: isDark
      ? ['#3B82F6', '#6366F1', '#38BDF8', '#A78BFA', '#F87171', '#FBBF24', '#60A5FA', '#C084FC', '#71717A']
      : ['#2563EB', '#4F46E5', '#0284C7', '#7C3AED', '#DC2626', '#D97706', '#3B82F6', '#9333EA', '#52525B'],

    /** 4-tahap intensitas harian selaras palet zinc & sky-blue. */
    heatmapRange: isDark
      ? ['#18181B', '#1E3A5F', '#1D4ED8', '#60A5FA']
      : ['#F4F4F5', '#BFDBFE', '#60A5FA', '#2563EB'],
    heatmapLabel: isDark ? '#FAFAFA' : '#09090B',

    axis: {
      axisLine: { lineStyle: { color: axisLineColor } },
      axisTick: { show: false },
      axisLabel: { color: inkSecondary, fontSize: 10.5, fontFamily: 'Geist_500Medium, system-ui, sans-serif' },
      splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' as const } },
      nameTextStyle: { color: inkTertiary, fontSize: 10, fontFamily: 'Geist_500Medium, system-ui, sans-serif' },
    },

    axisCategory: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: ink, fontSize: 11, fontFamily: 'Geist_500Medium, system-ui, sans-serif' },
      splitLine: { show: false },
    },

    tooltip: {
      confine: true,
      backgroundColor: isDark ? 'rgba(12, 12, 16, 0.95)' : 'rgba(255, 255, 255, 0.96)',
      borderColor: p.glassBorder,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: ink,
        fontSize: 11.5,
        fontFamily: 'Geist_500Medium, system-ui, sans-serif',
      },
    },

    base: {
      backgroundColor: 'transparent',
      animation: !reducedMotion,
      animationDuration: reducedMotion ? 0 : 420,
      animationEasing: 'cubicOut' as const,
      textStyle: {
        color: ink,
        fontFamily: 'Geist_400Regular, system-ui, sans-serif',
      },
      legend: {
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 12,
        textStyle: { color: inkSecondary, fontSize: 11 },
      },
    },
  };
}

export type ChartTheme = ReturnType<typeof getChartTheme>;

export function safePercent(numerator: number, denominator: number): string {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return '—';
  return `${Math.round((numerator / denominator) * 100)}%`;
}

export function compactRupiah(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return formatCompactMoney(value);
}

export function shortLabel(text: string, max = 14): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(1, max - 1))}…`;
}

export function adaptiveLabelStep(length: number): number {
  return Math.max(1, Math.ceil(length / 8));
}
