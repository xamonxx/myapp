import { useState } from 'react';
import { View } from 'react-native';

import type { CategorySpend, FinancialInsights, MonthlyInsights } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { formatCompactMoney } from '@/utils/currency';
import { formatDate } from '@/utils/date';
import { dailyAverage, discretionaryTotal, fastestRising, projectedExpense } from '@/utils/insights';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { Card } from './card';
import { AnimatedChevron, CollapsibleContent } from './collapsible';
import { FinancialAmount } from './financial-amount';
import { PressableScale } from './pressable-scale';
import { ProgressBar } from './progress-bar';

const VISIBLE_ROWS = 5;

function trendOf(item: CategorySpend) {
  if (item.previousAmount <= 0) return null;
  return (item.amount - item.previousAmount) / item.previousAmount;
}

function CategoryRow({ item, total }: { item: CategorySpend; total: number }) {
  const { palette } = useResolvedTheme();
  const share = total > 0 ? item.amount / total : 0;
  const trend = trendOf(item);

  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.xs,
            borderCurve: 'continuous',
            backgroundColor: `${item.color}22`,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppIcon name={item.icon} size={15} color={item.color} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <AppText variant="headline" numberOfLines={1} style={{ fontSize: 13.5 }}>
            {item.name}
          </AppText>
          {trend !== null && Math.abs(trend) >= 0.02 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <AppIcon
                name={trend > 0 ? 'arrow-up-right' : 'arrow-down-right'}
                size={12}
                color={trend > 0 ? palette.negative : palette.positive}
              />
              <AppText variant="micro" style={{ color: trend > 0 ? palette.negative : palette.positive }}>
                {Math.round(Math.abs(trend) * 100)}% vs bulan lalu
              </AppText>
            </View>
          ) : (
            <AppText variant="micro">{item.discretionary ? 'Belanja pilihan' : 'Kewajiban'}</AppText>
          )}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 1 }}>
          <FinancialAmount value={item.amount} variant="headline" style={{ fontSize: 13.5 }} />
          <AppText variant="micro">{Math.round(share * 100)}%</AppText>
        </View>
      </View>
      <ProgressBar progress={share} color={item.color} label={`${item.name}, ${Math.round(share * 100)} persen`} height={4} />
    </View>
  );
}

export function CategoryBreakdown({ insights }: { insights: FinancialInsights }) {
  const { palette } = useResolvedTheme();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const [expanded, setExpanded] = useState(false);
  const ranked = [...insights.categories].sort((a, b) => b.amount - a.amount).filter((item) => item.amount > 0);
  const total = ranked.reduce((sum, item) => sum + item.amount, 0);

  if (!ranked.length) {
    return (
      <Card compact style={{ gap: spacing.xs }}>
        <AppText variant="headline">Ke mana uangmu pergi</AppText>
        <AppText variant="caption">Belum ada pengeluaran bulan ini. Peringkat kategori muncul setelah kamu mencatat.</AppText>
      </Card>
    );
  }

  const primaryRows = ranked.slice(0, VISIBLE_ROWS);
  const remainder = ranked.slice(VISIBLE_ROWS);
  const remainderTotal = remainder.reduce((sum, item) => sum + item.amount, 0);

  return (
    <Card compact style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="headline">Rincian kategori</AppText>
          <AppText variant="micro">{ranked.length} kategori bulan ini</AppText>
        </View>
        <FinancialAmount value={total} variant="headline" />
      </View>

      <View style={{ gap: spacing.sm }}>
        {primaryRows.map((item) => (
          <CategoryRow key={item.key} item={item} total={total} />
        ))}
      </View>

      {remainder.length ? (
        <View>
          <CollapsibleContent open={expanded}>
            <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
              {remainder.map((item) => (
                <CategoryRow key={item.key} item={item} total={total} />
              ))}
            </View>
          </CollapsibleContent>

          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            scaleTo={0.98}
            onPress={() => setExpanded((current) => !current)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32, borderRadius: radius.xs }}
          >
            <AppText variant="caption" style={{ flex: 1, color: palette.accentPrimary, fontFamily: font.semibold }}>
              {expanded ? 'Tampilkan lebih sedikit' : `Lainnya · ${remainder.length} kategori`}
            </AppText>
            {!expanded ? (
              <AppText variant="caption" style={{ color: palette.textSecondary }}>
                {hideAmounts ? '••••' : formatCompactMoney(remainderTotal)}
              </AppText>
            ) : null}
            <AnimatedChevron open={expanded} size={16} color={palette.accentPrimary} />
          </PressableScale>
        </View>
      ) : null}
    </Card>
  );
}

function SignalRow({ icon, label, value, hint }: { icon: Glyph; label: string; value: string; hint?: string }) {
  const { palette } = useResolvedTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40 }}>
      <AppIcon name={icon} size={16} color={palette.textSecondary} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="caption" style={{ color: palette.textPrimary }}>
          {label}
        </AppText>
        {hint ? <AppText variant="micro" numberOfLines={1}>{hint}</AppText> : null}
      </View>
      <AppText variant="headline" style={{ fontSize: 13.5, fontVariant: ['tabular-nums'] }}>
        {value}
      </AppText>
    </View>
  );
}

export function SpendingSignals({ insights }: { insights: FinancialInsights }) {
  const { palette } = useResolvedTheme();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const [open, setOpen] = useState(false);
  const projection = projectedExpense(insights);
  const average = dailyAverage(insights);
  const rising = fastestRising(insights);
  const discretionary = discretionaryTotal(insights);
  const mask = (amount: number) => (hideAmounts ? '••••' : formatCompactMoney(amount));

  if (!insights.expense) return null;

  return (
    <Card compact style={{ gap: 0 }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        scaleTo={0.99}
        onPress={() => setOpen((current) => !current)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 38, borderRadius: radius.xs }}
      >
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="headline">Sinyal pengeluaran</AppText>
          <AppText variant="micro">
            {hideAmounts ? 'Perkiraan akhir bulan disembunyikan' : `Perkiraan akhir bulan ${formatCompactMoney(projection)}`}
          </AppText>
        </View>
        <AnimatedChevron open={open} size={17} color={palette.accentPrimary} />
      </PressableScale>

      <CollapsibleContent open={open}>
        <View style={{ marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: palette.borderSubtle }}>
          <SignalRow
            icon="calendar-clock"
            label="Proyeksi akhir bulan"
            hint={`Laju ${insights.daysElapsed} hari terakhir`}
            value={mask(projection)}
          />
          <SignalRow icon="trending-up" label="Rata-rata harian" value={mask(average)} />
          {insights.largestTransaction ? (
            <SignalRow
              icon="arrow-up-right"
              label="Pengeluaran terbesar"
              hint={`${insights.largestTransaction.name} · ${formatDate(insights.largestTransaction.date)}`}
              value={mask(insights.largestTransaction.amount)}
            />
          ) : null}
          {rising ? (
            <SignalRow
              icon="activity"
              label="Naik paling cepat"
              hint={rising.category.name}
              value={`+${Math.round(rising.growth * 100)}%`}
            />
          ) : null}
          {discretionary > 0 ? (
            <SignalRow icon="wallet" label="Belanja pilihan" hint="Di luar cicilan utang" value={mask(discretionary)} />
          ) : null}
        </View>
      </CollapsibleContent>
    </Card>
  );
}

export function TopSpending({ insights, onPress }: { insights: MonthlyInsights; onPress: () => void }) {
  const { palette } = useResolvedTheme();
  const ranked = [...insights.categories].sort((a, b) => b.amount - a.amount).filter((item) => item.amount > 0);
  const total = ranked.reduce((sum, item) => sum + item.amount, 0);

  if (!ranked.length) {
    return (
      <Card compact style={{ gap: spacing.xs }}>
        <AppText variant="headline">Ke mana uangmu pergi</AppText>
        <AppText variant="caption">Belum ada pengeluaran bulan ini.</AppText>
      </Card>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Lihat rincian pengeluaran di Analisis"
      dimTo={0.84}
      onPress={onPress}
    >
      <Card compact style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <AppText variant="headline" style={{ flex: 1 }}>
            Ke mana uangmu pergi
          </AppText>
          <AppText variant="caption" style={{ color: palette.accentPrimary, fontFamily: font.semibold }}>
            Rincian
          </AppText>
          <AppIcon name="chevron-right" size={15} color={palette.accentPrimary} />
        </View>
        <View style={{ gap: spacing.sm }}>
          {ranked.slice(0, 3).map((item) => (
            <CategoryRow key={item.key} item={item} total={total} />
          ))}
        </View>
      </Card>
    </PressableScale>
  );
}
