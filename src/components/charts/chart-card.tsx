import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { showToast } from '@/stores/feedback-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { LAYOUT_SPRING } from '@/theme/motion';
import { EChartBox, type EChartBoxHandle } from './echart-box';

export type ChartViewMode = 'chart' | 'table';

export type ChartTableColumn = {
  key: string;
  label: string;
  align?: 'left' | 'right';
};

export type ChartTableRow = Record<string, string>;

type ChartCardProps = {
  title: string;
  subtitle?: string;
  option: Record<string, unknown>;
  height?: number;
  empty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  allowTableWhenEmpty?: boolean;
  syncMode?: ChartViewMode;
  headerRight?: ReactNode;
  footer?: ReactNode;
  columns: ChartTableColumn[];
  rows: ChartTableRow[];
  exportName?: string;
  accessibilityLabel?: string;
};

function triggerWebDownload(filename: string, contentUrl: string) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = contentUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Kartu grafik analitik bergaya Apple HIG + EChartBox:
 * - Header 1-baris ringkas dengan tombol kontekstual Grafik ↔ Tabel.
 * - Mendukung syncMode global (Semua Grafik | Semua Tabel), ekspor PNG/CSV (web),
 *   serta dashed empty state ketika periode masih nol.
 */
export function ChartCard({
  title,
  subtitle,
  option,
  height = 220,
  empty = false,
  emptyTitle = 'Belum ada data',
  emptyMessage = 'Grafik muncul otomatis setelah transaksi tercatat pada periode ini.',
  allowTableWhenEmpty = true,
  syncMode,
  headerRight,
  footer,
  columns,
  rows,
  exportName,
  accessibilityLabel,
}: ChartCardProps) {
  const { colors } = useResolvedTheme();
  const chartRef = useRef<EChartBoxHandle>(null);
  const [mode, setMode] = useState<ChartViewMode>(syncMode ?? 'chart');

  useEffect(() => {
    if (syncMode) setMode(syncMode);
  }, [syncMode]);

  const canShowTable = rows.length > 0 && (!empty || allowTableWhenEmpty);

  function exportCsv() {
    if (Platform.OS !== 'web' || !rows.length) return;
    const header = columns.map((col) => `"${col.label.replace(/"/g, '""')}"`).join(',');
    const body = rows.map((row) =>
      columns.map((col) => `"${String(row[col.key] ?? '').replace(/"/g, '""')}"`).join(','),
    );
    const csv = [header, ...body].join('\n');
    const url = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    triggerWebDownload(`${exportName ?? 'arus-chart'}.csv`, url);
    showToast('CSV berhasil diunduh.');
  }

  function exportPng() {
    if (Platform.OS !== 'web') return;
    const dataUrl = chartRef.current?.exportPng();
    if (!dataUrl) return;
    triggerWebDownload(`${exportName ?? 'arus-chart'}.png`, dataUrl);
    showToast('Gambar grafik berhasil diunduh.');
  }

  return (
    <Animated.View layout={LAYOUT_SPRING} style={{ minWidth: 0 }}>
      <Card compact style={{ gap: spacing.sm, minWidth: 0 }}>
        {/* Header ringkas responsif tanpa pemotongan judul di layar 390px */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, minHeight: 30 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <AppText variant="headline" numberOfLines={2}>{title}</AppText>
            {subtitle ? <AppText variant="micro" numberOfLines={2}>{subtitle}</AppText> : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            {headerRight}

            {canShowTable ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={mode === 'chart' ? `Lihat tabel ${title}` : `Lihat grafik ${title}`}
                scaleTo={0.94}
                hitSlop={4}
                onPress={() => setMode((prev) => (prev === 'chart' ? 'table' : 'chart'))}
                style={{
                  height: 28,
                  paddingHorizontal: 8,
                  borderRadius: radius.xs,
                  borderCurve: 'continuous',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: mode === 'table' ? colors.surfaceSelected : colors.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: mode === 'table' ? colors.accentPrimary : colors.borderSubtle,
                }}
              >
                <AppIcon
                  name={mode === 'chart' ? 'table' : 'chart-bar'}
                  size={13}
                  color={mode === 'table' ? colors.accentPrimary : colors.textSecondary}
                />
                <AppText
                  variant="micro"
                  style={{
                    color: mode === 'table' ? colors.accentPrimary : colors.textSecondary,
                    fontFamily: font.semibold,
                  }}
                >
                  {mode === 'chart' ? 'Tabel' : 'Grafik'}
                </AppText>
              </PressableScale>
            ) : null}

            {Platform.OS === 'web' && !empty ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={mode === 'chart' ? `Unduh PNG ${title}` : `Unduh CSV ${title}`}
                scaleTo={0.92}
                hitSlop={4}
                onPress={mode === 'chart' ? exportPng : exportCsv}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: radius.xs,
                  borderCurve: 'continuous',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: colors.borderSubtle,
                }}
              >
                <AppIcon name="download" size={13} color={colors.textSecondary} />
              </PressableScale>
            ) : null}
          </View>
        </View>

        {/* Isi Grafik atau Tabel */}
        {mode === 'table' && canShowTable ? (
          <View
            style={{
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: colors.borderSubtle,
              overflow: 'hidden',
              backgroundColor: colors.surfaceSecondary,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                paddingHorizontal: spacing.sm,
                paddingVertical: 7,
                backgroundColor: colors.surfaceElevated,
                borderBottomWidth: 1,
                borderBottomColor: colors.borderSubtle,
              }}
            >
              {columns.map((col) => (
                <AppText
                  key={col.key}
                  variant="micro"
                  numberOfLines={1}
                  style={{
                    flex: col.align === 'right' ? 1 : 1.4,
                    textAlign: col.align ?? 'left',
                    textTransform: 'uppercase',
                    letterSpacing: 0.4,
                  }}
                >
                  {col.label}
                </AppText>
              ))}
            </View>
            {rows.slice(0, 12).map((row, rowIndex) => (
              <View
                key={`row-${rowIndex}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 7,
                  borderTopWidth: rowIndex ? 1 : 0,
                  borderTopColor: colors.borderSubtle,
                }}
              >
                {columns.map((col) => (
                  <AppText
                    key={col.key}
                    variant="caption"
                    numberOfLines={1}
                    style={{
                      flex: col.align === 'right' ? 1 : 1.4,
                      textAlign: col.align ?? 'left',
                      color: col.align === 'right' ? colors.textPrimary : colors.textSecondary,
                      fontFamily: col.align === 'right' ? font.semibold : font.medium,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {row[col.key] ?? '—'}
                  </AppText>
                ))}
              </View>
            ))}
            {rows.length > 12 ? (
              <View
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 6,
                  borderTopWidth: 1,
                  borderTopColor: colors.borderSubtle,
                  backgroundColor: colors.surfaceElevated,
                }}
              >
                <AppText variant="micro" style={{ color: colors.textTertiary }}>
                  Menampilkan 12 dari {rows.length} baris. Unduh CSV untuk melihat semua.
                </AppText>
              </View>
            ) : null}
          </View>
        ) : empty ? (
          <View
            style={{
              minHeight: Math.min(height, 148),
              borderRadius: radius.sm,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.borderStrong,
              backgroundColor: colors.surfaceSecondary,
              alignItems: 'center',
              justifyContent: 'center',
              padding: spacing.md,
              gap: 4,
            }}
          >
            <AppIcon name="chart-bar" size={20} color={colors.textTertiary} />
            <AppText variant="caption" style={{ color: colors.textSecondary, fontFamily: font.semibold }}>
              {emptyTitle}
            </AppText>
            <AppText variant="micro" style={{ textAlign: 'center', maxWidth: 260 }}>
              {emptyMessage}
            </AppText>
          </View>
        ) : (
          <EChartBox
            ref={chartRef}
            option={option}
            height={height}
            accessibilityLabel={accessibilityLabel ?? title}
          />
        )}

        {footer}
      </Card>
    </Animated.View>
  );
}
