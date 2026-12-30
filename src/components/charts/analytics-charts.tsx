import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { PressableScale } from '@/components/pressable-scale';
import type { Account, CashflowPoint, CategorySpend, DailySpendingPoint, FinancialInsights } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { adaptiveLabelStep, compactRupiah, getChartTheme, safePercent, shortLabel } from '@/theme/chart-theme';
import { formatMonthShort } from '@/utils/date';
import { ChartCard, type ChartTableColumn, type ChartTableRow, type ChartViewMode } from './chart-card';

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function axisBucketLabel(bucket: string) {
  if (bucket.length === 7) return formatMonthShort(bucket);
  return `${bucket.slice(8, 10)}/${bucket.slice(5, 7)}`;
}

function ModePill<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useResolvedTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: 2,
        borderRadius: radius.xs,
        backgroundColor: colors.surfaceSecondary,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
      }}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <PressableScale
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            scaleTo={0.95}
            hitSlop={4}
            onPress={() => onChange(item.value)}
            style={{
              height: 24,
              paddingHorizontal: 8,
              borderRadius: radius.xs - 2,
              justifyContent: 'center',
              backgroundColor: active ? colors.surfaceSelected : 'transparent',
            }}
          >
            <AppText
              variant="micro"
              style={{
                color: active ? colors.accentPrimary : colors.textSecondary,
                fontFamily: active ? font.semibold : font.medium,
              }}
            >
              {item.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

/**
 * 1. Dual Y-Axis Arus Kas (Paired Bar Masuk & Keluar + Garis Net Kumulatif + markLine rata-rata)
 */
export function CashflowAnalyticsChart({
  data,
  syncMode,
  height = 232,
  headerRight,
}: {
  data: CashflowPoint[];
  syncMode?: ChartViewMode;
  height?: number;
  headerRight?: React.ReactNode;
}) {
  const { dark } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);

  const hasData = data.some((d) => d.income > 0 || d.expense > 0);
  const { option, columns, rows, summary } = useMemo(() => {
    const labels = data.map((d) => axisBucketLabel(d.bucket));
    const incomes = data.map((d) => d.income);
    const expenses = data.map((d) => d.expense);
    let runningNet = 0;
    const cumulativeNet = data.map((d) => {
      runningNet += d.income - d.expense;
      return runningNet;
    });

    const activeExpenseBuckets = expenses.filter((v) => v > 0);
    const avgExpense =
      activeExpenseBuckets.length > 0
        ? Math.round(activeExpenseBuckets.reduce((a, b) => a + b, 0) / activeExpenseBuckets.length)
        : 0;
    const totalIn = incomes.reduce((a, b) => a + b, 0);
    const totalOut = expenses.reduce((a, b) => a + b, 0);
    const step = adaptiveLabelStep(labels.length);

    const opt = {
      ...ct.base,
      aria: { enabled: true },
      grid: { left: 12, right: 12, top: 38, bottom: 16, containLabel: true },
      tooltip: {
        ...ct.tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)),
      },
      legend: { ...ct.base.legend, top: 0, left: 'center' },
      xAxis: {
        type: 'category',
        data: labels,
        ...ct.axis,
        splitLine: { show: false },
        axisLabel: {
          ...ct.axis.axisLabel,
          interval: (idx: number) => idx % step === 0 || idx === labels.length - 1,
        },
      },
      yAxis: [
        {
          type: 'value',
          ...ct.axis,
          axisLine: { show: false },
          axisLabel: { ...ct.axis.axisLabel, formatter: (v: number) => (hideAmounts ? '••' : compactRupiah(v)) },
        },
        {
          type: 'value',
          alignTicks: true,
          ...ct.axis,
          axisLine: { show: false },
          splitLine: { show: false },
          axisLabel: { ...ct.axis.axisLabel, formatter: (v: number) => (hideAmounts ? '••' : compactRupiah(v)) },
        },
      ],
      series: [
        {
          name: 'Masuk',
          type: 'bar',
          barMaxWidth: 14,
          data: incomes,
          itemStyle: { color: ct.positive, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'Keluar',
          type: 'bar',
          barMaxWidth: 14,
          data: expenses,
          itemStyle: { color: ct.negative, borderRadius: [4, 4, 0, 0] },
          markLine:
            avgExpense > 0
              ? {
                  silent: true,
                  symbol: 'none',
                  lineStyle: { type: 'dashed', color: ct.inkTertiary, width: 1.2 },
                  label: { show: false },
                  data: [{ yAxis: avgExpense }],
                }
              : undefined,
        },
        {
          name: 'Net Kumulatif',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 5,
          data: cumulativeNet,
          itemStyle: { color: ct.primary },
          lineStyle: { width: 2, color: ct.primary },
        },
      ],
    };

    const cols: ChartTableColumn[] = [
      { key: 'periode', label: 'Periode' },
      { key: 'masuk', label: 'Masuk', align: 'right' },
      { key: 'keluar', label: 'Keluar', align: 'right' },
      { key: 'net', label: 'Net', align: 'right' },
    ];
    const tbl: ChartTableRow[] = [...data].reverse().map((d) => ({
      periode: axisBucketLabel(d.bucket),
      masuk: hideAmounts ? '••••' : compactRupiah(d.income),
      keluar: hideAmounts ? '••••' : compactRupiah(d.expense),
      net: hideAmounts ? '••••' : `${d.income - d.expense >= 0 ? '+' : ''}${compactRupiah(d.income - d.expense)}`,
    }));

    return {
      option: opt,
      columns: cols,
      rows: tbl,
      summary: hideAmounts
        ? 'Nominal disembunyikan'
        : `Masuk ${compactRupiah(totalIn)} · Keluar ${compactRupiah(totalOut)}${avgExpense > 0 ? ` · Rata-rata keluar ${compactRupiah(avgExpense)}` : ''}`,
    };
  }, [ct, data, hideAmounts]);

  return (
    <ChartCard
      title="Arus kas & tren bersih"
      subtitle={summary}
      option={option}
      height={height}
      empty={!hasData}
      syncMode={syncMode}
      headerRight={headerRight}
      columns={columns}
      rows={rows}
      exportName="arus-kas"
      accessibilityLabel="Grafik arus kas pemasukan, pengeluaran, dan arus bersih kumulatif"
    />
  );
}

/**
 * 2. Konsentrasi Pengeluaran 80/20 (Pareto Combo Bar + % Kumulatif Line) + Mode Switch ke Portfolio Treemap
 */
export function SpendingParetoTreemapChart({
  categories,
  syncMode,
  height = 236,
}: {
  categories: CategorySpend[];
  syncMode?: ChartViewMode;
  height?: number;
}) {
  const { dark } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);
  const [chartType, setChartType] = useState<'pareto' | 'treemap'>('pareto');

  const ranked = useMemo(
    () => [...categories].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount),
    [categories],
  );
  const total = useMemo(() => ranked.reduce((sum, c) => sum + c.amount, 0), [ranked]);

  const { option, columns, rows } = useMemo(() => {
    let running = 0;
    const items = ranked.map((c) => {
      running += c.amount;
      const pct = total > 0 ? (c.amount / total) * 100 : 0;
      const cumPct = total > 0 ? (running / total) * 100 : 0;
      return { ...c, pct, cumPct };
    });

    const cols: ChartTableColumn[] = [
      { key: 'kategori', label: 'Kategori' },
      { key: 'nominal', label: 'Nominal', align: 'right' },
      { key: 'porsi', label: 'Porsi', align: 'right' },
      { key: 'kumulatif', label: 'Kum.', align: 'right' },
    ];
    const tbl: ChartTableRow[] = items.map((item) => ({
      kategori: item.name,
      nominal: hideAmounts ? '••••' : compactRupiah(item.amount),
      porsi: `${Math.round(item.pct)}%`,
      kumulatif: `${Math.round(item.cumPct)}%`,
    }));

    if (chartType === 'treemap') {
      return {
        columns: cols,
        rows: tbl,
        option: {
          ...ct.base,
          aria: { enabled: true },
          legend: { show: false },
          tooltip: {
            ...ct.tooltip,
            valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)),
          },
          series: [
            {
              type: 'treemap',
              roam: false,
              nodeClick: false,
              breadcrumb: { show: false },
              left: 0,
              right: 0,
              top: 4,
              bottom: 4,
              label: {
                show: true,
                color: ct.onFill,
                fontSize: 11,
                lineHeight: 15,
                formatter: (p: { name?: string; data?: { metricText?: string } }) =>
                  `${shortLabel(p.name ?? '', 12)}\n${p.data?.metricText ?? ''}`,
              },
              itemStyle: { borderColor: ct.cellBorder, borderWidth: 2, borderRadius: 6 },
              data: items.map((item, idx) => ({
                name: item.name,
                value: item.amount,
                metricText: hideAmounts ? `${Math.round(item.pct)}%` : compactRupiah(item.amount),
                itemStyle: { color: ct.treemapPalette[idx % ct.treemapPalette.length] },
              })),
            },
          ],
        },
      };
    }

    const step = adaptiveLabelStep(items.length);
    return {
      columns: cols,
      rows: tbl,
      option: {
        ...ct.base,
        aria: { enabled: true },
        legend: { ...ct.base.legend, top: 0, left: 'center' },
        grid: { left: 52, right: 44, top: 38, bottom: items.length > 5 ? 52 : 30 },
        tooltip: {
          ...ct.tooltip,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
        },
        xAxis: {
          type: 'category',
          data: items.map((p) => shortLabel(p.name, 10)),
          ...ct.axis,
          splitLine: { show: false },
          axisLabel: {
            ...ct.axis.axisLabel,
            interval: items.length <= 6 ? 0 : (idx: number) => idx % step === 0,
            rotate: items.length > 5 ? 24 : 0,
            fontSize: 10,
          },
        },
        yAxis: [
          {
            type: 'value',
            ...ct.axis,
            axisLine: { show: false },
            axisLabel: { ...ct.axis.axisLabel, formatter: (v: number) => (hideAmounts ? '••' : compactRupiah(v)) },
          },
          {
            type: 'value',
            min: 0,
            max: 100,
            alignTicks: true,
            ...ct.axis,
            axisLine: { show: false },
            splitLine: { show: false },
            axisLabel: { ...ct.axis.axisLabel, formatter: '{value}%' },
          },
        ],
        series: [
          {
            name: 'Pengeluaran',
            type: 'bar',
            barMaxWidth: 22,
            data: items.map((p) => p.amount),
            tooltip: { valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)) },
            itemStyle: { color: ct.omzetBar, borderRadius: [5, 5, 0, 0] },
          },
          {
            name: '% Kumulatif',
            type: 'line',
            yAxisIndex: 1,
            symbolSize: 6,
            lineStyle: { width: 2, color: ct.warning },
            itemStyle: { color: ct.warning },
            tooltip: { valueFormatter: (v: number) => `${v}%` },
            data: items.map((p) => Number(p.cumPct.toFixed(1))),
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: { color: ct.negative, type: 'dashed', width: 1.3 },
              label: { formatter: '80%', color: ct.negative, fontSize: 10, position: 'insideEndTop' },
              data: [{ yAxis: 80 }],
            },
          },
        ],
      },
    };
  }, [chartType, ct, hideAmounts, ranked, total]);

  return (
    <ChartCard
      title="Konsentrasi pengeluaran"
      subtitle={ranked.length ? `Aturan 80/20 · ${ranked.length} kategori aktif` : 'Menunggu transaksi keluar'}
      option={option}
      height={height}
      empty={!ranked.length}
      syncMode={syncMode}
      headerRight={
        <ModePill
          items={[
            { value: 'pareto', label: 'Pareto' },
            { value: 'treemap', label: 'Treemap' },
          ]}
          value={chartType}
          onChange={setChartType}
        />
      }
      columns={columns}
      rows={rows}
      exportName={`arus-${chartType}`}
      accessibilityLabel="Grafik Pareto 80/20 dan Treemap konsentrasi pengeluaran"
    />
  );
}

/**
 * 3. Komposisi Distribusi (Donut Callout borderRadius: 4 + Mode Switch Belanja | Rekening)
 */
export function DistributionDonutChart({
  categories,
  accounts,
  syncMode,
  height = 220,
}: {
  categories: CategorySpend[];
  accounts: Account[];
  syncMode?: ChartViewMode;
  height?: number;
}) {
  const { dark, colors } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);
  const [source, setSource] = useState<'expense' | 'accounts'>('expense');

  const { slices, total, columns, rows } = useMemo(() => {
    if (source === 'accounts') {
      const grouped = [
        { name: 'Bank', value: accounts.filter((a) => a.type === 'BANK' && a.balance > 0).reduce((s, a) => s + a.balance, 0), color: ct.primaryFill },
        { name: 'E-wallet', value: accounts.filter((a) => a.type === 'EWALLET' && a.balance > 0).reduce((s, a) => s + a.balance, 0), color: ct.secondaryFill },
        { name: 'Tunai', value: accounts.filter((a) => a.type === 'CASH' && a.balance > 0).reduce((s, a) => s + a.balance, 0), color: ct.warningFill },
        { name: 'Lainnya', value: accounts.filter((a) => a.type === 'OTHER' && a.balance > 0).reduce((s, a) => s + a.balance, 0), color: ct.neutralBar },
      ].filter((s) => s.value > 0);
      const sum = grouped.reduce((acc, s) => acc + s.value, 0);
      return {
        slices: grouped,
        total: sum,
        columns: [
          { key: 'label', label: 'Jenis aset' },
          { key: 'nominal', label: 'Saldo', align: 'right' as const },
          { key: 'porsi', label: 'Porsi', align: 'right' as const },
        ],
        rows: grouped.map((g) => ({
          label: g.name,
          nominal: hideAmounts ? '••••' : compactRupiah(g.value),
          porsi: safePercent(g.value, sum),
        })),
      };
    }

    const sorted = [...categories].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);
    const top5 = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((sum, c) => sum + c.amount, 0);
    const dataSlices = [
      ...top5.map((c, idx) => ({ name: c.name, value: c.amount, color: ct.treemapPalette[idx % ct.treemapPalette.length] })),
      ...(rest > 0 ? [{ name: 'Lainnya', value: rest, color: ct.neutralBar }] : []),
    ];
    const sum = dataSlices.reduce((acc, s) => acc + s.value, 0);
    return {
      slices: dataSlices,
      total: sum,
      columns: [
        { key: 'label', label: 'Kategori' },
        { key: 'nominal', label: 'Nominal', align: 'right' as const },
        { key: 'porsi', label: 'Porsi', align: 'right' as const },
      ],
      rows: dataSlices.map((g) => ({
        label: g.name,
        nominal: hideAmounts ? '••••' : compactRupiah(g.value),
        porsi: safePercent(g.value, sum),
      })),
    };
  }, [accounts, categories, ct, hideAmounts, source]);

  const option = useMemo(
    () => ({
      ...ct.base,
      aria: { enabled: true },
      legend: { show: false },
      tooltip: {
        ...ct.tooltip,
        trigger: 'item',
        valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)),
      },
      series: [
        {
          name: source === 'accounts' ? 'Alokasi Rekening' : 'Komposisi Belanja',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderWidth: 2, borderColor: ct.cellBorder, borderRadius: 4 },
          label: {
            show: true,
            color: ct.ink,
            fontSize: 10.5,
            formatter: '{b}\n{d}%',
          },
          data: slices.map((s) => ({
            name: shortLabel(s.name, 12),
            value: s.value,
            itemStyle: { color: s.color },
          })),
        },
      ],
    }),
    [ct, hideAmounts, slices, source],
  );

  const footer = slices.length ? (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
      {slices.slice(0, 3).map((slice) => (
        <View
          key={slice.name}
          style={{
            flex: 1,
            minWidth: 92,
            paddingHorizontal: spacing.xs,
            paddingVertical: 5,
            borderRadius: radius.xs,
            backgroundColor: colors.surfaceSecondary,
            gap: 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: slice.color }} />
            <AppText variant="micro" numberOfLines={1} style={{ flex: 1 }}>{slice.name}</AppText>
          </View>
          <AppText variant="caption" numberOfLines={1} style={{ color: colors.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}>
            {safePercent(slice.value, total)}
          </AppText>
        </View>
      ))}
    </View>
  ) : null;

  return (
    <ChartCard
      title="Komposisi distribusi"
      subtitle={total > 0 ? (hideAmounts ? 'Total disembunyikan' : `Total ${compactRupiah(total)}`) : 'Belum ada data'}
      option={option}
      height={height}
      empty={!slices.length}
      syncMode={syncMode}
      headerRight={
        <ModePill
          items={[
            { value: 'expense', label: 'Belanja' },
            { value: 'accounts', label: 'Rekening' },
          ]}
          value={source}
          onChange={setSource}
        />
      }
      footer={footer}
      columns={columns}
      rows={rows}
      exportName={`arus-donut-${source}`}
      accessibilityLabel="Grafik donut komposisi pengeluaran dan alokasi saldo rekening"
    />
  );
}

/**
 * 4. Peringkat Kategori & Benchmark Rata-rata (Horizontal Bar inverse: true + vertical markLine anti-overlap)
 */
export function CategoryRankingBarChart({
  insights,
  syncMode,
  height = 224,
}: {
  insights: FinancialInsights;
  syncMode?: ChartViewMode;
  height?: number;
}) {
  const { dark } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);

  const ranked = useMemo(
    () => [...insights.categories].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 7),
    [insights.categories],
  );

  const { option, columns, rows } = useMemo(() => {
    const avg = ranked.length > 0 ? Math.round(ranked.reduce((s, r) => s + r.amount, 0) / ranked.length) : 0;

    return {
      option: {
        ...ct.base,
        aria: { enabled: true },
        legend: { show: false },
        grid: { left: 102, right: 20, top: 28, bottom: 22 },
        tooltip: {
          ...ct.tooltip,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)),
        },
        xAxis: {
          type: 'value',
          ...ct.axis,
          axisLine: { show: false },
          axisLabel: { ...ct.axis.axisLabel, formatter: (v: number) => (hideAmounts ? '••' : compactRupiah(v)) },
        },
        yAxis: {
          type: 'category',
          inverse: true,
          data: ranked.map((r) => shortLabel(r.name, 13)),
          ...ct.axisCategory,
        },
        series: [
          {
            name: 'Pengeluaran',
            type: 'bar',
            barMaxWidth: 16,
            data: ranked.map((r) => ({
              value: r.amount,
              itemStyle: {
                color: r.previousAmount > 0 && r.amount > r.previousAmount * 1.15 ? ct.warning : ct.primary,
                borderRadius: [0, 4, 4, 0],
              },
            })),
            markLine:
              avg > 0
                ? {
                    silent: true,
                    symbol: 'none',
                    lineStyle: { type: 'dashed', color: ct.inkTertiary, width: 1.2 },
                    label: {
                      formatter: hideAmounts ? 'Rata-rata' : `Rata-rata ${compactRupiah(avg)}`,
                      position: 'start',
                      rotate: 0,
                      distance: 4,
                      color: ct.inkSecondary,
                      fontSize: 10,
                    },
                    data: [{ xAxis: avg }],
                  }
                : undefined,
          },
        ],
      },
      columns: [
        { key: 'kategori', label: 'Kategori' },
        { key: 'bulanIni', label: 'Bulan ini', align: 'right' as const },
        { key: 'delta', label: 'vs Lalu', align: 'right' as const },
      ],
      rows: ranked.map((r) => {
        const diff = r.previousAmount > 0 ? Math.round(((r.amount - r.previousAmount) / r.previousAmount) * 100) : null;
        return {
          kategori: r.name,
          bulanIni: hideAmounts ? '••••' : compactRupiah(r.amount),
          delta: diff === null ? 'Baru' : `${diff > 0 ? '+' : ''}${diff}%`,
        };
      }),
    };
  }, [ct, hideAmounts, ranked]);

  return (
    <ChartCard
      title="Peringkat kategori teratas"
      subtitle="Amber menandai kategori yang naik >15% dari bulan lalu"
      option={option}
      height={height}
      empty={!ranked.length}
      syncMode={syncMode}
      columns={columns}
      rows={rows}
      exportName="arus-peringkat-kategori"
      accessibilityLabel="Grafik batang horizontal peringkat pengeluaran kategori"
    />
  );
}

/**
 * 5. Heatmap Intensitas Pengeluaran Harian (Column-Normalized visualMap + heatmapRange)
 */
export function DailySpendingHeatmapChart({
  cells,
  syncMode,
  height = 200,
}: {
  cells: DailySpendingPoint[];
  syncMode?: ChartViewMode;
  height?: number;
}) {
  const { dark } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);

  const maxAmount = useMemo(() => Math.max(0, ...cells.map((c) => c.amount)), [cells]);
  const hasData = maxAmount > 0;

  const { option, columns, rows } = useMemo(() => {
    const maxWeek = Math.max(0, ...cells.map((c) => c.weekIndex));
    const weekLabels = Array.from({ length: maxWeek + 1 }, (_, i) => `M${i + 1}`).reverse();
    const matrix = cells.map((cell) => {
      const normalized = maxAmount > 0 ? Math.round((cell.amount / maxAmount) * 100) : 0;
      const reversedWeek = maxWeek - cell.weekIndex;
      return {
        value: [cell.weekday, reversedWeek, normalized],
        day: cell.dayOfMonth,
        amount: cell.amount,
        count: cell.count,
      };
    });

    return {
      option: {
        ...ct.base,
        aria: { enabled: true },
        legend: { show: false },
        grid: { left: 32, right: 10, top: 8, bottom: 26 },
        tooltip: {
          ...ct.tooltip,
          position: 'top',
          formatter: (params: { data?: { day?: number; amount?: number; count?: number } }) => {
            const d = params.data;
            if (!d) return '';
            const nominal = hideAmounts ? '••••' : compactRupiah(d.amount ?? 0);
            return `Tgl ${d.day}: ${nominal} (${d.count ?? 0} trx)`;
          },
        },
        xAxis: {
          type: 'category',
          data: WEEKDAY_LABELS,
          ...ct.axis,
          axisLine: { show: false },
          splitLine: { show: false },
        },
        yAxis: {
          type: 'category',
          data: weekLabels,
          ...ct.axis,
          axisLine: { show: false },
          splitLine: { show: false },
        },
        visualMap: {
          show: false,
          min: 0,
          max: 100,
          inRange: { color: ct.heatmapRange },
        },
        series: [
          {
            type: 'heatmap',
            data: matrix,
            label: {
              show: true,
              fontSize: 10,
              color: ct.heatmapLabel,
              formatter: (p: { data?: { day?: number } }) => String(p.data?.day ?? ''),
            },
            itemStyle: { borderColor: ct.cellBorder, borderWidth: 3, borderRadius: 5 },
          },
        ],
      },
      columns: [
        { key: 'tanggal', label: 'Tanggal' },
        { key: 'trx', label: 'Trx', align: 'right' as const },
        { key: 'nominal', label: 'Keluar', align: 'right' as const },
      ],
      rows: cells
        .filter((c) => c.amount > 0)
        .sort((a, b) => b.amount - a.amount)
        .map((c) => ({
          tanggal: `${WEEKDAY_LABELS[c.weekday]}, ${c.dayOfMonth}`,
          trx: `${c.count}×`,
          nominal: hideAmounts ? '••••' : compactRupiah(c.amount),
        })),
    };
  }, [cells, ct, hideAmounts, maxAmount]);

  return (
    <ChartCard
      title="Intensitas belanja harian"
      subtitle="Semakin terang sel, semakin tinggi pengeluaran di hari tersebut"
      option={option}
      height={height}
      empty={!hasData}
      syncMode={syncMode}
      columns={columns}
      rows={rows}
      exportName="arus-heatmap-harian"
      accessibilityLabel="Heatmap intensitas pengeluaran harian dalam satu bulan"
    />
  );
}
