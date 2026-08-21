import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CashflowChart } from '@/components/cashflow-chart';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FloatingActionButton } from '@/components/floating-action-button';
import { GlassIconButton } from '@/components/glass-icon-button';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { SectionHeading } from '@/components/section-heading';
import { TransactionRow } from '@/components/transaction-row';
import type { DashboardSummary } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, spacing } from '@/theme';
import { formatCompactMoney } from '@/utils/currency';

export default function DashboardScreen() {
  const router = useRouter();
  const repository = useRepository();
  const revision = useAppStore((state) => state.revision);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const toggleAmounts = useAppStore((state) => state.toggleAmounts);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  useFocusEffect(useCallback(() => { void revision; repository.getDashboard().then(setSummary); }, [repository, revision]));

  if (!summary) return <LoadingSkeleton />;

  const month = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.giant * 2, gap: spacing.xxl }}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><AppText variant="micro" style={{ textTransform: 'uppercase' }}>{month}</AppText><AppText variant="subhead">Saldo siap digunakan</AppText></View>
            <GlassIconButton icon={hideAmounts ? 'eye-off-outline' : 'eye-outline'} color={colors.accent} label={hideAmounts ? 'Tampilkan nominal' : 'Sembunyikan nominal'} onPress={() => { toggleAmounts(); void repository.setSetting('hide_amounts', String(!hideAmounts)); }} />
          </View>
          <FinancialAmount value={summary.availableBalance} variant="financialHero" adjustsFontSizeToFit numberOfLines={1} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <MaterialCommunityIcons name={summary.netCashflow >= 0 ? 'arrow-up-right' : 'arrow-down-right'} size={16} color={summary.netCashflow >= 0 ? colors.income : colors.expense} />
            <AppText variant="caption" style={{ color: summary.netCashflow >= 0 ? colors.income : colors.expense }}>{hideAmounts ? 'Arus bersih disembunyikan' : `${summary.netCashflow >= 0 ? '+' : ''}${formatCompactMoney(summary.netCashflow)} bulan ini`}</AppText>
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Arus kas" />
          <Card style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', gap: spacing.xxl }}>
              <View style={{ flex: 1 }}><AppText variant="caption">Masuk</AppText><FinancialAmount value={summary.monthlyIncome} variant="headline" style={{ color: colors.income }} /></View>
              <View style={{ flex: 1 }}><AppText variant="caption">Keluar</AppText><FinancialAmount value={summary.monthlyExpense} variant="headline" style={{ color: colors.expense }} /></View>
            </View>
            <CashflowChart data={summary.cashflowSeries} />
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Komitmen" />
          <Card style={{ paddingVertical: spacing.md }}>
            <View style={{ flexDirection: 'row', gap: spacing.lg }}>
              <View style={{ flex: 1, gap: spacing.xs }}><AppText variant="caption">Utang aktif</AppText><FinancialAmount value={summary.activeDebt} variant="headline" /><AppText variant="micro">Yang perlu dilunasi</AppText></View>
              <View style={{ width: 1, backgroundColor: colors.separator }} />
              <View style={{ flex: 1, gap: spacing.xs }}><AppText variant="caption">Piutang</AppText><FinancialAmount value={summary.receivable} variant="headline" /><AppText variant="micro">Yang akan kembali</AppText></View>
            </View>
            <View style={{ height: 1, backgroundColor: colors.separator }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><AppText variant="subhead">Tabungan dialokasikan</AppText><FinancialAmount value={summary.savingsAllocated} variant="headline" style={{ color: colors.savings }} /></View>
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Terbaru" action={<Pressable accessibilityRole="button" onPress={() => router.push('/transactions')}><AppText variant="subhead" style={{ color: colors.accent }}>Lihat semua</AppText></Pressable>} />
          <Card style={{ paddingVertical: spacing.xs }}>
            {summary.recentTransactions.length ? summary.recentTransactions.map((item, index) => <View key={item.id}>{index ? <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 58 }} /> : null}<TransactionRow item={item} showDate /></View>) : <EmptyState icon="receipt-text-outline" title="Belum ada transaksi" message="Catatan pertamamu akan muncul di sini." />}
          </Card>
        </View>
      </ScrollView>
      <FloatingActionButton label="Catat" onPress={() => router.push('/add-transaction')} />
    </View>
  );
}
