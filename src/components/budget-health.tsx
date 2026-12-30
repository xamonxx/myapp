import { View } from 'react-native';

import { useAppStore } from '@/stores/app-store';
import { radius, spacing, useResolvedTheme } from '@/theme';
import type { BudgetHealth } from '@/utils/budget-health';
import { formatDate } from '@/utils/date';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { Card } from './card';
import { FinancialAmount } from './financial-amount';
import { ProgressBar } from './progress-bar';

export function BudgetHealthSection({ health }: { health: BudgetHealth }) {
  const { colors } = useResolvedTheme();
  const hidden = useAppStore((state) => state.hideAmounts);
  const { status, runwayDays, safeThrough } = health;
  const color = hidden
    ? colors.secondaryLabel
    : status === 'empty' || (runwayDays !== null && runwayDays < 7)
      ? colors.negative
      : runwayDays !== null && runwayDays < health.daysToMonthEnd
        ? colors.warning
        : colors.accentPrimary;

  const headline = hidden
    ? 'Estimasi disembunyikan'
    : status === 'empty'
      ? 'Saldo tersedia sudah habis'
      : status === 'insufficient'
        ? 'Riwayat belum cukup'
        : status === 'no-expense'
          ? 'Belum ada pola pengeluaran'
          : runwayDays === 365
            ? 'Diperkirakan cukup 365+ hari'
            : runwayDays === 0
              ? 'Kurang dari satu hari'
              : `Diperkirakan cukup sampai ${formatDate(safeThrough)}`;

  const detail = hidden
    ? null
    : status === 'insufficient'
      ? `${health.historyDays} dari minimal 7 hari riwayat tersedia.`
      : status === 'no-expense'
        ? `Tidak ada pengeluaran dalam ${health.historyDays} hari terakhir. Tanggal belum bisa diperkirakan.`
        : status === 'empty'
          ? 'Tidak ada saldo rekening aktif yang bisa dipakai.'
          : `${runwayDays === 365 ? '365+' : runwayDays} hari penuh dari hari ini, mengikuti rata-rata harian.`;

  return (
    <Card compact style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <View style={{ width: 28, height: 28, borderRadius: radius.xs, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.borderSubtle, alignItems: 'center', justifyContent: 'center' }}>
          <AppIcon name="calendar-clock" size={15} color={color} />
        </View>
        <AppText variant="headline" style={{ flex: 1 }}>Daya tahan saldo</AppText>
        <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.full, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.borderSubtle }}>
          <AppText variant="micro" style={{ fontSize: 10, letterSpacing: 0.6 }}>ESTIMASI</AppText>
        </View>
      </View>

      <View style={{ gap: 2 }}>
        <AppText variant="title" style={{ color, fontSize: 17, lineHeight: 22 }}>{headline}</AppText>
        {detail ? <AppText variant="caption">{detail}</AppText> : null}
      </View>

      {!hidden && status === 'estimated' ? (
        <View style={{ gap: 4 }}>
          <ProgressBar
            progress={Math.min(1, runwayDays / Math.max(1, health.daysToMonthEnd))}
            color={color}
            height={5}
            label="Cakupan saldo sampai akhir bulan"
          />
          <AppText variant="micro">
            {runwayDays >= health.daysToMonthEnd ? 'Cukup hingga akhir bulan pada pola saat ini' : 'Diperkirakan habis sebelum akhir bulan'}
          </AppText>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="micro">Rata-rata keluar / hari</AppText>
          {health.historyDays > 0 ? (
            <FinancialAmount value={Math.ceil(health.averageDailyExpense)} variant="headline" numberOfLines={1} adjustsFontSizeToFit />
          ) : (
            <AppText variant="headline">--</AppText>
          )}
        </View>
        <View style={{ width: 1, backgroundColor: colors.borderSubtle }} />
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="micro">Jatah / hari akhir bulan</AppText>
          <FinancialAmount value={health.dailyAllowance} variant="headline" numberOfLines={1} adjustsFontSizeToFit />
        </View>
      </View>

      <AppText variant="micro" style={{ lineHeight: 15 }}>
        {hidden
          ? 'Rincian disembunyikan.'
          : `Saldo per ${formatDate(health.asOf)}. Rata-rata dari ${health.historyDays} hari lengkap sebelum hari ini, termasuk hari tanpa belanja.`}
        {' '}Tanpa pemasukan baru, tagihan mendatang, atau mengambil tabungan.
      </AppText>
    </Card>
  );
}
