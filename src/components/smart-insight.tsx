import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import type { MonthlyInsights } from '@/database/types';
import { colors, font, radius, spacing } from '@/theme';
import { formatCompactMoney } from '@/utils/currency';
import { discretionaryTotal, expenseTrend, fastestRising, projectedExpense, topCategory } from '@/utils/insights';
import { AppText } from './app-text';
import { Card } from './card';
import { PressableScale } from './pressable-scale';

type Insight = { icon: keyof typeof MaterialCommunityIcons.glyphMap; tone: string; title: string; detail: string };

/**
 * Satu insight paling penting untuk Ringkasan. Seluruhnya diturunkan dari
 * engine yang sudah ada — tidak ada saran yang dikarang di lapisan tampilan.
 * Mengembalikan null kalau memang belum ada yang layak dikatakan.
 */
function pickInsight(insights: MonthlyInsights): Insight | null {
  const rising = fastestRising(insights);
  const projection = projectedExpense(insights);

  if (rising && rising.growth >= 0.15) {
    const difference = rising.category.amount - rising.category.previousAmount;
    return {
      icon: 'trending-up',
      tone: colors.warning,
      title: `Pengeluaran ${rising.category.name} naik ${Math.round(rising.growth * 100)}%`,
      detail: projection > 0
        ? `Lebih tinggi ${formatCompactMoney(difference)} dari bulan lalu. Bila polanya berlanjut, pengeluaran bulan ini menyentuh ${formatCompactMoney(projection)}.`
        : `Lebih tinggi ${formatCompactMoney(difference)} dari bulan lalu.`,
    };
  }

  const trend = expenseTrend(insights);
  if (trend !== null && trend <= -0.1) {
    return {
      icon: 'trending-down',
      tone: colors.positive,
      title: `Pengeluaran turun ${Math.round(Math.abs(trend) * 100)}% dari bulan lalu`,
      detail: `Kalau ritme ini bertahan, bulan ini berhenti di sekitar ${formatCompactMoney(projection)}.`,
    };
  }

  const top = topCategory(insights);
  const discretionary = discretionaryTotal(insights);
  if (top && discretionary > 0 && top.amount / discretionary >= 0.5) {
    return {
      icon: 'chart-donut',
      tone: colors.info,
      title: `${Math.round((top.amount / discretionary) * 100)}% belanjamu ada di ${top.name}`,
      detail: 'Pengeluaran yang terpusat di satu kategori membuat anggaran mudah goyah saat kategori itu naik.',
    };
  }

  if (projection > 0 && insights.daysElapsed >= 5) {
    return {
      icon: 'calendar-end',
      tone: colors.info,
      title: `Perkiraan pengeluaran akhir bulan ${formatCompactMoney(projection)}`,
      detail: `Dihitung dari laju ${insights.daysElapsed} hari terakhir.`,
    };
  }

  return null;
}

export function SmartInsight({ insights, onPress }: { insights: MonthlyInsights; onPress: () => void }) {
  const insight = pickInsight(insights);
  if (!insight) return null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${insight.title}. ${insight.detail} Buka analisis.`}
      dimTo={0.82}
      onPress={onPress}
    >
      <Card variant="highlight" style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ width: 34, height: 34, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: `${insight.tone}1F`, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name={insight.icon} size={19} color={insight.tone} />
          </View>
          <AppText variant="headline" style={{ flex: 1 }}>{insight.title}</AppText>
        </View>
        <AppText variant="subhead">{insight.detail}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <AppText variant="subhead" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Lihat analisis</AppText>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.accentPrimary} />
        </View>
      </Card>
    </PressableScale>
  );
}
