import { useMemo } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { CashflowPoint } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { radius, spacing, useResolvedTheme } from '@/theme';
import { adaptiveLabelStep, compactRupiah, getChartTheme } from '@/theme/chart-theme';
import { useMetrics } from '@/theme/responsive';
import { formatMonthShort } from '@/utils/date';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { EChartBox } from './charts/echart-box';

function axisLabel(bucket: string) {
  if (bucket.length === 7) return formatMonthShort(bucket);
  return `${bucket.slice(8, 10)}/${bucket.slice(5, 7)}`;
}

/**
 * Grafik arus kas ringkas untuk Ringkasan (Dashboard), ditenagai Apache ECharts
 * dengan palet terpusat `getChartTheme(dark)` dan anti-overlap label adaptif.
 */
export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  const { dark, colors } = useResolvedTheme();
  const reducedMotion = useReducedMotion();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const metrics = useMetrics();
  const ct = useMemo(() => getChartTheme(dark, reducedMotion), [dark, reducedMotion]);

  const hasData = data.some((item) => item.income > 0 || item.expense > 0);
  const peak = Math.max(0, ...data.flatMap((item) => [item.income, item.expense]));

  const option = useMemo(() => {
    const labels = data.map((d) => axisLabel(d.bucket));
    const useBars = data.length <= 14;
    const step = adaptiveLabelStep(labels.length);

    return {
      ...ct.base,
      aria: { enabled: true },
      legend: { show: false },
      grid: { left: 48, right: 12, top: 14, bottom: 24 },
      tooltip: {
        ...ct.tooltip,
        trigger: 'axis',
        axisPointer: { type: useBars ? 'shadow' : 'line' },
        valueFormatter: (v: number) => (hideAmounts ? '••••' : compactRupiah(v)),
      },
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
      yAxis: {
        type: 'value',
        ...ct.axis,
        axisLine: { show: false },
        axisLabel: { ...ct.axis.axisLabel, formatter: (v: number) => (hideAmounts ? '••' : compactRupiah(v)) },
      },
      series: useBars
        ? [
            {
              name: 'Masuk',
              type: 'bar',
              barMaxWidth: 12,
              data: data.map((d) => d.income),
              itemStyle: { color: ct.positive, borderRadius: [3, 3, 0, 0] },
            },
            {
              name: 'Keluar',
              type: 'bar',
              barMaxWidth: 12,
              data: data.map((d) => d.expense),
              itemStyle: { color: ct.negative, borderRadius: [3, 3, 0, 0] },
            },
          ]
        : [
            {
              name: 'Masuk',
              type: 'line',
              smooth: true,
              showSymbol: false,
              data: data.map((d) => d.income),
              itemStyle: { color: ct.positive },
              lineStyle: { width: 2, color: ct.positive },
              areaStyle: { opacity: 0.14, color: ct.positive },
            },
            {
              name: 'Keluar',
              type: 'line',
              smooth: true,
              showSymbol: false,
              data: data.map((d) => d.expense),
              itemStyle: { color: ct.negative },
              lineStyle: { width: 2, color: ct.negative },
              areaStyle: { opacity: 0.12, color: ct.negative },
            },
          ],
    };
  }, [ct, data, hideAmounts]);

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <AppText variant="micro" style={{ flex: 1 }}>
          Puncak {hasData ? (hideAmounts ? '••••' : compactRupiah(peak)) : '—'}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.positive }} />
          <AppText variant="micro">Masuk</AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.negative }} />
          <AppText variant="micro">Keluar</AppText>
        </View>
      </View>

      {hasData ? (
        <EChartBox
          option={option}
          height={metrics.chartHeight}
          accessibilityLabel={`Grafik arus kas ${data.length} periode`}
        />
      ) : (
        <View
          style={{
            height: 136,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.borderStrong,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <AppIcon name="chart-bar" size={18} color={colors.textTertiary} />
          <AppText variant="caption" style={{ textAlign: 'center' }}>Belum ada arus kas pada rentang ini</AppText>
          <AppText variant="micro" style={{ textAlign: 'center' }}>Grafik muncul setelah transaksi pertama</AppText>
        </View>
      )}
    </View>
  );
}
