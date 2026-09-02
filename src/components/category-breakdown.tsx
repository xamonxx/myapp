import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { View } from 'react-native';

import type { CategorySpend, FinancialInsights, MonthlyInsights } from '@/database/types';
import { colors, font, radius, spacing } from '@/theme';
import { formatCompactMoney } from '@/utils/currency';
import { formatDate } from '@/utils/date';
import { dailyAverage, discretionaryTotal, fastestRising, projectedExpense } from '@/utils/insights';
import { AppText } from './app-text';
import { Card } from './card';
import { FinancialAmount } from './financial-amount';
import { PressableScale } from './pressable-scale';
import { ProgressBar } from './progress-bar';

const VISIBLE_ROWS = 5;
function trendOf(item: CategorySpend) {
  if (item.previousAmount <= 0) return null;
  return (item.amount - item.previousAmount) / item.previousAmount;
}

function CategoryRow({ item, total }: { item: CategorySpend; total: number }) {
  const share = total > 0 ? item.amount / total : 0;
  const trend = trendOf(item);

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ width: 30, height: 30, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: `${item.color}22`, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name={item.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={16} color={item.color} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="headline" numberOfLines={1} style={{ fontSize: 15 }}>{item.name}</AppText>
          {trend !== null && Math.abs(trend) >= 0.02 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <MaterialCommunityIcons name={trend > 0 ? 'arrow-top-right' : 'arrow-bottom-right'} size={12} color={trend > 0 ? colors.expense : colors.income} />
              <AppText variant="micro" style={{ color: trend > 0 ? colors.expense : colors.income }}>
                {Math.round(Math.abs(trend) * 100)}% vs bulan lalu
              </AppText>
            </View>
          ) : (
            <AppText variant="micro">{item.discretionary ? 'Belanja pilihan' : 'Kewajiban, bukan belanja'}</AppText>
          )}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 1 }}>
          <FinancialAmount value={item.amount} variant="headline" style={{ fontSize: 15 }} />
          <AppText variant="micro">{Math.round(share * 100)}%</AppText>
        </View>
      </View>
      <ProgressBar progress={share} color={item.color} label={`${item.name}, ${Math.round(share * 100)} persen`} height={5} />
    </View>
  );
}

export function CategoryBreakdown({ insights }: { insights: FinancialInsights }) {
  const [expanded, setExpanded] = useState(false);
  const ranked = [...insights.categories].sort((a, b) => b.amount - a.amount).filter((item) => item.amount > 0);
  const total = ranked.reduce((sum, item) => sum + item.amount, 0);

  if (!ranked.length) {
    return (
      <Card style={{ gap: spacing.xs }}>
        <AppText variant="headline">Ke mana uangmu pergi</AppText>
        <AppText variant="subhead">Belum ada pengeluaran bulan ini. Peringkat kategori muncul setelah kamu mencatat.</AppText>
      </Card>
    );
  }

  const visible = expanded ? ranked : ranked.slice(0, VISIBLE_ROWS);
  const remainder = ranked.slice(VISIBLE_ROWS);
  const remainderTotal = remainder.reduce((sum, item) => sum + item.amount, 0);

  return (
    <View>
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline">Ke mana uangmu pergi</AppText>
            <AppText variant="micro">{ranked.length} kategori bulan ini</AppText>
          </View>
          <FinancialAmount value={total} variant="headline" />
        </View>

        <View style={{ gap: spacing.md }}>
          {visible.map((item) => <CategoryRow key={item.key} item={item} total={total} />)}
        </View>

        {remainder.length ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            scaleTo={0.98}
            onPress={() => setExpanded((current) => !current)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 36 }}
          >
            <AppText variant="subhead" style={{ flex: 1, color: colors.accent, fontFamily: font.semibold }}>
              {expanded ? 'Tampilkan lebih sedikit' : `Lainnya · ${remainder.length} kategori`}
            </AppText>
            {!expanded ? <AppText variant="subhead" style={{ color: colors.secondaryLabel }}>{formatCompactMoney(remainderTotal)}</AppText> : null}
            <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
          </PressableScale>
        ) : null}
      </Card>
    </View>
  );
}

function SignalRow({ icon, label, value, hint }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: string; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}>
      <MaterialCommunityIcons name={icon} size={18} color={colors.secondaryLabel} />
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="subhead" style={{ color: colors.label }}>{label}</AppText>
        {hint ? <AppText variant="micro">{hint}</AppText> : null}
      </View>
      <AppText variant="headline" style={{ fontSize: 15 }}>{value}</AppText>
    </View>
  );
}

export function SpendingSignals({ insights }: { insights: FinancialInsights }) {
  const [open, setOpen] = useState(false);
  const projection = projectedExpense(insights);
  const average = dailyAverage(insights);
  const rising = fastestRising(insights);
  const discretionary = discretionaryTotal(insights);

  if (!insights.expense) return null;

  return (
    <View>
      <Card style={{ gap: spacing.xs }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          scaleTo={0.99}
          onPress={() => setOpen((current) => !current)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40 }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline">Sinyal</AppText>
            <AppText variant="micro">Perkiraan akhir bulan {formatCompactMoney(projection)}</AppText>
          </View>
          <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accent} />
        </PressableScale>

        {open ? (
          <View style={{ paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.separator }}>
            <SignalRow icon="calendar-end" label="Proyeksi akhir bulan" hint={`Bila laju ${insights.daysElapsed} hari terakhir bertahan`} value={formatCompactMoney(projection)} />
            <SignalRow icon="chart-line" label="Rata-rata harian" value={formatCompactMoney(average)} />
            {insights.largestTransaction ? (
              <SignalRow
                icon="arrow-up-bold-circle-outline"
                label="Pengeluaran terbesar"
                hint={`${insights.largestTransaction.name} · ${formatDate(insights.largestTransaction.date)}`}
                value={formatCompactMoney(insights.largestTransaction.amount)}
              />
            ) : null}
            {rising ? (
              <SignalRow
                icon="trending-up"
                label="Naik paling cepat"
                hint={rising.category.name}
                value={`+${Math.round(rising.growth * 100)}%`}
              />
            ) : null}
            {discretionary > 0 ? (
              <SignalRow icon="wallet-outline" label="Belanja pilihan" hint="Di luar cicilan utang" value={formatCompactMoney(discretionary)} />
            ) : null}
          </View>
        ) : null}
      </Card>
    </View>
  );
}

/**
 * Versi ringkas untuk Ringkasan: tiga kategori teratas dengan mini bar.
 * Rinciannya ada di layar Analisis, jadi di sini cukup menjawab "ke mana uang
 * paling banyak pergi" dalam sekali lihat.
 */
export function TopSpending({ insights, onPress }: { insights: MonthlyInsights; onPress: () => void }) {
  const ranked = [...insights.categories].sort((a, b) => b.amount - a.amount).filter((item) => item.amount > 0);
  const total = ranked.reduce((sum, item) => sum + item.amount, 0);

  if (!ranked.length) {
    return (
      <Card style={{ gap: spacing.xs }}>
        <AppText variant="headline">Ke mana uangmu pergi</AppText>
        <AppText variant="subhead">Belum ada pengeluaran bulan ini.</AppText>
      </Card>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Lihat rincian pengeluaran di Analisis"
      dimTo={0.82}
      onPress={onPress}
    >
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <AppText variant="headline" style={{ flex: 1 }}>Ke mana uangmu pergi</AppText>
          <AppText variant="subhead" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Rincian</AppText>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.accentPrimary} />
        </View>
        <View style={{ gap: spacing.md }}>
          {ranked.slice(0, 3).map((item) => <CategoryRow key={item.key} item={item} total={total} />)}
        </View>
      </Card>
    </PressableScale>
  );
}
