import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CashflowChart } from '@/components/cashflow-chart';
import { CategoryBreakdown, SpendingSignals } from '@/components/category-breakdown';
import { DataLoadError } from '@/components/data-load-error';
import { FinancialAmount } from '@/components/financial-amount';
import { FinancialHealthRing, HealthDeltaChip, healthTone } from '@/components/financial-health-ring';
import { InsightCard } from '@/components/insight-card';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { ProgressBar } from '@/components/progress-bar';
import { ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SectionHeading } from '@/components/section-heading';
import { SegmentedControl } from '@/components/segmented-control';
import type { CashflowPoint, CashflowRange, FinancialInsights } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatMonthLabel } from '@/utils/date';
import { dailyAverage, evaluateHealth, expenseTrend, healthDelta, projectedExpense } from '@/utils/insights';

const RANGES: { value: CashflowRange; label: string }[] = [
  { value: '1B', label: '1B' },
  { value: '3B', label: '3B' },
  { value: '6B', label: '6B' },
  { value: '1T', label: '1T' },
];

function StatRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 46 }}>
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="subhead" style={{ color: colors.textPrimary }}>{label}</AppText>
        {hint ? <AppText variant="micro">{hint}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

export default function AnalysisScreen() {
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [insights, setInsights] = useState<FinancialInsights | null>(null);
  const [range, setRange] = useState<CashflowRange>('6B');
  const [series, setSeries] = useState<CashflowPoint[]>([]);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    setLoadError(false);
    repository.getInsights().then(setInsights).catch(() => setLoadError(true));
  }, [repository]);
  useEffect(load, [load, revision]);

  useEffect(() => {
    let active = true;
    repository.getCashflowSeries(range)
      .then((rows) => { if (active) setSeries(rows); })
      .catch(() => { if (active) setSeries([]); });
    return () => { active = false; };
  }, [range, repository]);

  if (loadError) return <ScreenScaffold><DataLoadError onRetry={load} /></ScreenScaffold>;
  if (!insights) return <LoadingSkeleton />;

  const verdict = evaluateHealth(insights);
  const delta = healthDelta(insights);
  const tone = healthTone(verdict.status);
  const trend = expenseTrend(insights);

  const savingRate = insights.income > 0 ? (insights.income - insights.expense) / insights.income : null;
  const debtRatio = insights.income > 0 ? insights.debtBurden / insights.income : null;
  const maxFlow = Math.max(insights.income, insights.expense, 1);

  return (
    <ScreenScaffold>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingTop: spacing.md, paddingBottom: plainScrollPadding, gap: metrics.sectionGap }]}
      >
        {/* Kesehatan keuangan */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Kesehatan keuangan" />
          <Card variant="highlight" style={{ alignItems: 'center', gap: spacing.sm }}>
            <FinancialHealthRing score={verdict.score} status={verdict.headline} color={tone} size={128} />
            <AppText variant="section" style={{ textAlign: 'center' }}>{verdict.headline}</AppText>
            <AppText variant="subhead" style={{ textAlign: 'center' }}>{verdict.detail}</AppText>
            <HealthDeltaChip delta={delta} />
            {insights.previous && delta === null && verdict.score !== null ? (
              <AppText variant="micro" style={{ textAlign: 'center' }}>
                Belum bisa dibandingkan dengan bulan lalu karena datanya tidak setara.
              </AppText>
            ) : null}
          </Card>
          <InsightCard insights={insights} />
        </View>

        {/* Arus kas */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Arus kas" />
          <Card style={{ gap: spacing.md }}>
            <SegmentedControl items={RANGES} value={range} onChange={setRange} label="Rentang arus kas" />
            <CashflowChart data={series} />
          </Card>
        </View>

        {/* Pemasukan vs pengeluaran */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title={`Pemasukan vs pengeluaran · ${formatMonthLabel(insights.month)}`} />
          <Card style={{ gap: spacing.md }}>
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="subhead">Pemasukan</AppText>
                <FinancialAmount value={insights.income} variant="headline" style={{ color: colors.positive }} />
              </View>
              <ProgressBar progress={insights.income / maxFlow} color={colors.positive} height={8} label="Pemasukan" />
            </View>
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="subhead">Pengeluaran</AppText>
                <FinancialAmount value={insights.expense} variant="headline" style={{ color: colors.negative }} />
              </View>
              <ProgressBar progress={insights.expense / maxFlow} color={colors.negative} height={8} label="Pengeluaran" />
            </View>
            {trend !== null && insights.previous ? (
              <AppText variant="caption">
                {trend > 0 ? 'Naik' : 'Turun'} {Math.round(Math.abs(trend) * 100)}% dibanding {formatMonthLabel(insights.previous.month)}.
              </AppText>
            ) : (
              <AppText variant="caption">Belum ada bulan pembanding.</AppText>
            )}
          </Card>
        </View>

        {/* Rasio dan beban */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Rasio" />
          <Card>
            <StatRow label="Sisa yang disimpan" hint="Pemasukan dikurangi seluruh uang keluar">
              {savingRate === null
                ? <AppText variant="subhead" style={{ color: colors.textTertiary }}>Belum ada data</AppText>
                : <AppText variant="headline" style={{ color: savingRate >= 0 ? colors.positive : colors.negative }}>{Math.round(savingRate * 100)}%</AppText>}
            </StatRow>
            <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
            <StatRow label="Beban utang" hint="Sisa kewajiban dibanding pemasukan bulanan">
              {debtRatio === null
                ? <AppText variant="subhead" style={{ color: colors.textTertiary }}>Belum ada data</AppText>
                : <AppText variant="headline" style={{ color: debtRatio > 1 ? colors.negative : colors.warning }}>{Math.round(debtRatio * 100)}%</AppText>}
            </StatRow>
            <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
            <StatRow label="Rata-rata harian" hint={`Dari ${insights.daysElapsed} hari berjalan`}>
              <FinancialAmount value={dailyAverage(insights)} variant="headline" />
            </StatRow>
            <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
            <StatRow label="Proyeksi akhir bulan" hint="Bila laju sekarang bertahan">
              <FinancialAmount value={projectedExpense(insights)} variant="headline" />
            </StatRow>
          </Card>
        </View>

        {/* Distribusi pengeluaran */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Distribusi pengeluaran" />
          <CategoryBreakdown insights={insights} />
        </View>

        {/* Sinyal lain */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Sinyal" />
          <SpendingSignals insights={insights} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.xs }}>
          <View style={{ width: 28, height: 28, borderRadius: radius.sm, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="information-outline" size={16} color={colors.textTertiary} />
          </View>
          <AppText variant="micro" style={{ flex: 1 }}>
            Seluruh angka di halaman ini dihitung dari catatanmu sendiri di perangkat ini. Komponen yang datanya belum ada tidak dianggap nol, melainkan dikeluarkan dari perhitungan.
          </AppText>
        </View>
      </ScrollView>
    </ScreenScaffold>
  );
}
