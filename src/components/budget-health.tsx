import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { useAppStore } from '@/stores/app-store';
import { colors, spacing } from '@/theme';
import type { BudgetHealth } from '@/utils/budget-health';
import { formatDate } from '@/utils/date';
import { AppText } from './app-text';
import { FinancialAmount } from './financial-amount';

export function BudgetHealthSection({ health }: { health: BudgetHealth }) {
  const hidden = useAppStore((state) => state.hideAmounts);
  const { status, runwayDays, safeThrough } = health;
  const color = hidden ? colors.secondaryLabel : status === 'empty' || (runwayDays !== null && runwayDays < 7)
    ? colors.negative : runwayDays !== null && runwayDays < health.daysToMonthEnd ? colors.warning : colors.accentPrimary;
  const headline = hidden ? 'Estimasi disembunyikan'
    : status === 'empty' ? 'Saldo tersedia sudah habis'
    : status === 'insufficient' ? 'Riwayat belum cukup'
    : status === 'no-expense' ? 'Belum ada pola pengeluaran'
    : runwayDays === 365 ? 'Diperkirakan cukup 365+ hari'
    : runwayDays === 0 ? 'Kurang dari satu hari'
    : `Diperkirakan cukup sampai ${formatDate(safeThrough)}`;
  const detail = hidden ? null
    : status === 'insufficient' ? `${health.historyDays} dari minimal 7 hari riwayat tersedia.`
    : status === 'no-expense' ? `Tidak ada pengeluaran dalam ${health.historyDays} hari terakhir. Tanggal belum bisa diperkirakan.`
    : status === 'empty' ? 'Tidak ada saldo rekening aktif yang bisa dipakai.'
    : `${runwayDays === 365 ? '365+' : runwayDays} hari penuh dari hari ini, mengikuti rata-rata harian.`;

  return (
    <View style={{ gap: spacing.md, paddingVertical: spacing.md, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSubtle }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <MaterialCommunityIcons name="calendar-clock-outline" size={21} color={color} />
        <AppText variant="headline" style={{ flex: 1 }}>Daya tahan saldo</AppText>
        <AppText variant="micro">ESTIMASI</AppText>
      </View>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title" style={{ color, fontSize: 22, lineHeight: 28 }}>{headline}</AppText>
        {detail ? <AppText variant="caption">{detail}</AppText> : null}
      </View>
      {!hidden && status === 'estimated' ? (
        <View style={{ gap: spacing.xs }}>
          <View accessibilityRole="progressbar" accessibilityLabel="Cakupan saldo sampai akhir bulan"
            accessibilityValue={{ min: 0, max: health.daysToMonthEnd, now: Math.min(runwayDays, health.daysToMonthEnd) }}
            style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceSecondary, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${Math.min(100, runwayDays / health.daysToMonthEnd * 100)}%`, backgroundColor: color }} />
          </View>
          <AppText variant="micro">{runwayDays >= health.daysToMonthEnd ? 'Cukup hingga akhir bulan pada pola saat ini' : 'Diperkirakan habis sebelum akhir bulan'}</AppText>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText variant="micro">Rata-rata keluar / hari</AppText>
          {health.historyDays > 0 ? <FinancialAmount value={Math.ceil(health.averageDailyExpense)} variant="headline" numberOfLines={1} adjustsFontSizeToFit /> : <AppText variant="headline">--</AppText>}
        </View>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText variant="micro">Jatah / hari sampai akhir bulan</AppText>
          <FinancialAmount value={health.dailyAllowance} variant="headline" numberOfLines={1} adjustsFontSizeToFit />
        </View>
      </View>
      <AppText variant="caption">
        {hidden ? 'Rincian disembunyikan.' : `Saldo per ${formatDate(health.asOf)}. Rata-rata dari ${health.historyDays} hari lengkap sebelum hari ini, termasuk hari tanpa belanja.`}
        {' '}Tanpa pemasukan baru, tagihan mendatang, atau mengambil tabungan. Bergantung pada kelengkapan catatan.
      </AppText>
    </View>
  );
}
