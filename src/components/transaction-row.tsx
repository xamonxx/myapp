import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import type { TransactionItem } from '@/database/types';
import { colors, iconSize, radius, spacing } from '@/theme';
import { formatDate } from '@/utils/date';
import { AppText } from './app-text';
import { FinancialAmount } from './financial-amount';

export function TransactionRow({ item, showDate = true }: { item: TransactionItem; showDate?: boolean }) {
  const income = item.type === 'INCOME';
  const linkedLabel: Record<string, string> = { DEBT_PAYMENT: 'Bayar utang', RECEIVABLE_PAYMENT: 'Terima piutang', SAVINGS_CONTRIBUTION: 'Alokasi tabungan', SAVINGS_WITHDRAWAL: 'Tarik tabungan' };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 68, paddingVertical: spacing.xs }}>
      <View style={{ width: 42, height: 42, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: income ? colors.incomeSoft : colors.expenseSoft }}>
        <MaterialCommunityIcons name={income ? 'arrow-down-left' : 'arrow-up-right'} size={iconSize.control} color={income ? colors.income : colors.expense} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline" numberOfLines={1}>{item.category_name ?? linkedLabel[item.transaction_kind] ?? 'Transaksi'}</AppText>
        <AppText variant="caption" numberOfLines={1}>{item.account_name}{showDate ? ` · ${formatDate(item.date)}` : ''}</AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <FinancialAmount value={item.amount} prefix={income ? '+' : '−'} variant="headline" style={{ color: income ? colors.income : colors.expense, fontVariant: ['tabular-nums'] }} />
        <AppText variant="micro">{income ? 'Masuk' : 'Keluar'}</AppText>
      </View>
    </View>
  );
}
