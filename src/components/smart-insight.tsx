import { View } from 'react-native';

import type { MonthlyInsights } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { font, radius, spacing, useResolvedTheme, type Palette } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { formatCompactMoney } from '@/utils/currency';
import { discretionaryTotal, expenseTrend, fastestRising, projectedExpense, topCategory } from '@/utils/insights';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { Card } from './card';
import { PressableScale } from './pressable-scale';

type Insight = { icon: Glyph; tone: string; title: string; detail: string };

function pickInsight(insights: MonthlyInsights, palette: Palette, hideAmounts: boolean): Insight | null {
  const rising = fastestRising(insights);
  const projection = projectedExpense(insights);

  if (rising && rising.growth >= 0.15) {
    const difference = rising.category.amount - rising.category.previousAmount;
    return {
      icon: 'trending-up',
      tone: palette.warning,
      title: `Pengeluaran ${rising.category.name} naik ${Math.round(rising.growth * 100)}%`,
      detail: hideAmounts
        ? 'Lebih tinggi dibanding bulan lalu. Buka analisis untuk rincian.'
        : projection > 0
          ? `Lebih tinggi ${formatCompactMoney(difference)} dari bulan lalu. Proyeksi bulan ini ${formatCompactMoney(projection)}.`
          : `Lebih tinggi ${formatCompactMoney(difference)} dari bulan lalu.`,
    };
  }

  const trend = expenseTrend(insights);
  if (trend !== null && trend <= -0.1) {
    return {
      icon: 'trending-down',
      tone: palette.positive,
      title: `Pengeluaran turun ${Math.round(Math.abs(trend) * 100)}% dari bulan lalu`,
      detail: hideAmounts
        ? 'Ritme pengeluaran bulan ini lebih hemat dibanding bulan lalu.'
        : `Kalau ritme ini bertahan, bulan ini berhenti di sekitar ${formatCompactMoney(projection)}.`,
    };
  }

  const top = topCategory(insights);
  const discretionary = discretionaryTotal(insights);
  if (top && discretionary > 0 && top.amount / discretionary >= 0.5) {
    return {
      icon: 'chart-pie',
      tone: palette.info,
      title: `${Math.round((top.amount / discretionary) * 100)}% belanjamu ada di ${top.name}`,
      detail: 'Pengeluaran yang terpusat di satu kategori membuat anggaran lebih sensitif saat kategori itu naik.',
    };
  }

  if (projection > 0 && insights.daysElapsed >= 5) {
    return {
      icon: 'calendar-clock',
      tone: palette.info,
      title: hideAmounts
        ? `Proyeksi akhir bulan dihitung dari ${insights.daysElapsed} hari berjalan`
        : `Perkiraan pengeluaran akhir bulan ${formatCompactMoney(projection)}`,
      detail: `Dihitung dari laju ${insights.daysElapsed} hari terakhir.`,
    };
  }

  return null;
}

export function SmartInsight({ insights, onPress }: { insights: MonthlyInsights; onPress: () => void }) {
  const { palette } = useResolvedTheme();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const insight = pickInsight(insights, palette, hideAmounts);
  if (!insight) return null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${insight.title}. ${insight.detail} Buka analisis.`}
      dimTo={0.84}
      onPress={onPress}
    >
      <Card compact style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: radius.sm,
              borderCurve: 'continuous',
              backgroundColor: `${insight.tone}1F`,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppIcon name={insight.icon} size={16} color={insight.tone} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <AppText variant="headline" numberOfLines={2}>{insight.title}</AppText>
            <AppText variant="caption" numberOfLines={2}>{insight.detail}</AppText>
          </View>
          <AppIcon name="chevron-right" size={16} color={palette.accentPrimary} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 42 }}>
          <AppText variant="micro" style={{ color: palette.accentPrimary, fontFamily: font.semibold }}>
            Buka analisis lengkap
          </AppText>
        </View>
      </Card>
    </PressableScale>
  );
}
