import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CategoryBreakdown, SpendingSignals } from '@/components/category-breakdown';
import {
  CashflowAnalyticsChart,
  CategoryRankingBarChart,
  DailySpendingHeatmapChart,
  DistributionDonutChart,
  SpendingParetoTreemapChart,
} from '@/components/charts/analytics-charts';
import type { ChartViewMode } from '@/components/charts/chart-card';
import { DataLoadError } from '@/components/data-load-error';
import { FinancialAmount } from '@/components/financial-amount';
import { FinancialHealthRing, HealthDeltaChip, healthTone } from '@/components/financial-health-ring';
import { InsightCard } from '@/components/insight-card';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { ProgressBar } from '@/components/progress-bar';
import { ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SectionHeading } from '@/components/section-heading';
import { SegmentedControl } from '@/components/segmented-control';
import type { Account, CashflowPoint, CashflowRange, DailySpendingPoint, FinancialInsights } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatMonthLabel } from '@/utils/date';
import { dailyAverage, evaluateHealth, expenseTrend, healthDelta, projectedExpense } from '@/utils/insights';

const RANGES: { value: CashflowRange; label: string }[] = [
  { value: '1B', label: '1B' },
  { value: '3B', label: '3B' },
  { value: '6B', label: '6B' },
  { value: '1T', label: '1T' },
];

const GLOBAL_MODES: { value: ChartViewMode; label: string }[] = [
  { value: 'chart', label: 'Semua Grafik' },
  { value: 'table', label: 'Semua Tabel' },
];

function StatRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const { colors } = useResolvedTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="caption" style={{ color: colors.textPrimary }}>{label}</AppText>
        {hint ? <AppText variant="micro" numberOfLines={1}>{hint}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

export default function AnalysisScreen() {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);

  const [insights, setInsights] = useState<FinancialInsights | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [heatmap, setHeatmap] = useState<DailySpendingPoint[]>([]);
  const [range, setRange] = useState<CashflowRange>('6B');
  const [series, setSeries] = useState<CashflowPoint[]>([]);
  const [syncMode, setSyncMode] = useState<ChartViewMode>('chart');
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setLoadError(false);
    Promise.all([
      repository.getInsights(),
      repository.listAccounts(),
      repository.getDailySpendingHeatmap(),
    ])
      .then(([insightRows, accountRows, heatmapRows]) => {
        if (!active) return;
        setInsights(insightRows);
        setAccounts(accountRows);
        setHeatmap(heatmapRows);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => { active = false; };
  }, [repository]);
  useEffect(() => load(), [load, revision]);

  useEffect(() => {
    let active = true;
    repository.getCashflowSeries(range)
      .then((rows) => { if (active) setSeries(rows); })
      .catch(() => { if (active) setSeries([]); });
    return () => { active = false; };
  }, [range, repository, revision]);

  if (loadError) {
    return (
      <ScreenScaffold topBlur={false} bottomBlur={false}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <DataLoadError onRetry={load} />
        </View>
      </ScreenScaffold>
    );
  }
  if (!insights) return <LoadingSkeleton />;

  const verdict = evaluateHealth(insights);
  const delta = healthDelta(insights);
  const tone = healthTone(verdict.status);
  const trend = expenseTrend(insights);
  const savingRate = insights.income > 0 ? (insights.income - insights.expense) / insights.income : null;
  const debtRatio = insights.income > 0 ? insights.debtBurden / insights.income : null;
  const maxFlow = Math.max(insights.income, insights.expense, 1);

  const healthHero = (
    <Card variant="highlight" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <FinancialHealthRing score={verdict.score} status={verdict.headline} color={tone} size={92} thickness={8} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, color: tone }}>
          SKOR KESEHATAN · {formatMonthLabel(insights.month)}
        </AppText>
        <AppText variant="title" numberOfLines={2}>{verdict.headline}</AppText>
        <AppText variant="caption" numberOfLines={3}>{verdict.detail}</AppText>
        <HealthDeltaChip delta={delta} />
      </View>
    </Card>
  );

  const ratioCard = (
    <Card compact style={{ gap: 2 }}>
      <AppText variant="headline" style={{ marginBottom: 4 }}>Rasio & perbandingan</AppText>
      <View style={{ gap: spacing.xs, paddingBottom: spacing.xs }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText variant="caption">Pemasukan</AppText>
          <FinancialAmount value={insights.income} variant="caption" style={{ color: colors.positive }} />
        </View>
        <ProgressBar progress={insights.income / maxFlow} color={colors.positive} height={5} label="Pemasukan" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText variant="caption">Pengeluaran</AppText>
          <FinancialAmount value={insights.expense} variant="caption" style={{ color: colors.negative }} />
        </View>
        <ProgressBar progress={insights.expense / maxFlow} color={colors.negative} height={5} label="Pengeluaran" />
        <AppText variant="micro">
          {trend !== null && insights.previous
            ? `${trend > 0 ? 'Naik' : 'Turun'} ${Math.round(Math.abs(trend) * 100)}% dibanding ${formatMonthLabel(insights.previous.month)}.`
            : 'Belum ada bulan pembanding.'}
        </AppText>
      </View>
      <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
      <StatRow label="Sisa yang disimpan" hint="Pemasukan − uang keluar">
        {savingRate === null
          ? <AppText variant="caption" style={{ color: colors.textTertiary }}>Belum ada data</AppText>
          : <AppText variant="headline" style={{ color: savingRate >= 0 ? colors.positive : colors.negative }}>{Math.round(savingRate * 100)}%</AppText>}
      </StatRow>
      <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
      <StatRow label="Beban utang" hint="Sisa kewajiban / pemasukan">
        {debtRatio === null
          ? <AppText variant="caption" style={{ color: colors.textTertiary }}>Belum ada data</AppText>
          : <AppText variant="headline" style={{ color: debtRatio > 1 ? colors.negative : colors.warning }}>{Math.round(debtRatio * 100)}%</AppText>}
      </StatRow>
      <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
      <StatRow label="Rata-rata harian" hint={`${insights.daysElapsed} hari berjalan`}>
        <FinancialAmount value={dailyAverage(insights)} variant="headline" />
      </StatRow>
      <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
      <StatRow label="Proyeksi akhir bulan" hint="Bila laju sekarang bertahan">
        <FinancialAmount value={projectedExpense(insights)} variant="headline" />
      </StatRow>
    </Card>
  );

  return (
    <ScreenScaffold topBlur={false} bottomBlur={false}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingTop: spacing.sm, paddingBottom: plainScrollPadding, gap: metrics.sectionGap }]}
      >
        {/* Global Analytics Toolbar: Rentang & Semua Grafik/Tabel */}
        <View style={{ flexDirection: metrics.isWide ? 'row' : 'column', gap: spacing.xs }}>
          <View style={{ flex: metrics.isWide ? 1 : undefined }}>
            <SegmentedControl items={RANGES} value={range} onChange={setRange} label="Rentang grafik arus kas" compact />
          </View>
          <View style={{ flex: metrics.isWide ? 1 : undefined }}>
            <SegmentedControl items={GLOBAL_MODES} value={syncMode} onChange={setSyncMode} label="Mode tampilan semua grafik" compact />
          </View>
        </View>

        {/* Baris 1: Skor Kesehatan + Penjelasan */}
        {metrics.isWide ? (
          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: spacing.md }}>
            <View style={{ flex: 7, minWidth: 0 }}>{healthHero}</View>
            <View style={{ flex: 5, minWidth: 0 }}><InsightCard insights={insights} /></View>
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {healthHero}
            <InsightCard insights={insights} />
          </View>
        )}

        {/* Baris 2: Grafik Utama Arus Kas Dual Y-Axis (Lebar Penuh) */}
        <CashflowAnalyticsChart data={series} syncMode={syncMode} height={metrics.isWide ? 260 : 224} />

        {/* Baris 3: Proporsi 7:5 — Pareto 80/20 + Treemap & Donut Komposisi */}
        {metrics.isWide ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
            <View style={{ flex: 7, minWidth: 0 }}>
              <SpendingParetoTreemapChart categories={insights.categories} syncMode={syncMode} height={248} />
            </View>
            <View style={{ flex: 5, minWidth: 0 }}>
              <DistributionDonutChart categories={insights.categories} accounts={accounts} syncMode={syncMode} height={212} />
            </View>
          </View>
        ) : (
          <View style={{ gap: metrics.sectionGap }}>
            <SpendingParetoTreemapChart categories={insights.categories} syncMode={syncMode} height={232} />
            <DistributionDonutChart categories={insights.categories} accounts={accounts} syncMode={syncMode} height={216} />
          </View>
        )}

        {/* Baris 4: Proporsi 6:6 — Peringkat Kategori Horizontal + Heatmap Harian */}
        {metrics.isWide ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
            <View style={{ flex: 6, minWidth: 0 }}>
              <CategoryRankingBarChart insights={insights} syncMode={syncMode} height={236} />
            </View>
            <View style={{ flex: 6, minWidth: 0 }}>
              <DailySpendingHeatmapChart cells={heatmap} syncMode={syncMode} height={236} />
            </View>
          </View>
        ) : (
          <View style={{ gap: metrics.sectionGap }}>
            <CategoryRankingBarChart insights={insights} syncMode={syncMode} height={224} />
            <DailySpendingHeatmapChart cells={heatmap} syncMode={syncMode} height={206} />
          </View>
        )}

        {/* Baris 5: Rasio, Distribusi Detail & Sinyal */}
        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Detail angka & sinyal" />
          {metrics.isWide ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
              <View style={{ flex: 6, minWidth: 0, gap: spacing.sm }}>
                {ratioCard}
                <SpendingSignals insights={insights} />
              </View>
              <View style={{ flex: 6, minWidth: 0 }}>
                <CategoryBreakdown insights={insights} />
              </View>
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {ratioCard}
              <CategoryBreakdown insights={insights} />
              <SpendingSignals insights={insights} />
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, paddingHorizontal: 2 }}>
          <AppIcon name="info" size={14} color={colors.textTertiary} />
          <AppText variant="micro" style={{ flex: 1 }}>
            Seluruh grafik dihitung langsung dari ledger SQLite lokal di perangkatmu. Alokasi tabungan tidak dihitung sebagai pengeluaran.
          </AppText>
        </View>
      </ScrollView>
    </ScreenScaffold>
  );
}
