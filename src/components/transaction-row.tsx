import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import type { TransactionItem } from '@/database/types';
import { colors, iconSize, radius, spacing } from '@/theme';
import { flowIcons } from '@/theme/icons';
import { formatDate } from '@/utils/date';
import { AppText } from './app-text';
import { FinancialAmount } from './financial-amount';
import { PressableScale } from './pressable-scale';

const linkedLabel: Record<string, string> = {
  DEBT_PAYMENT: 'Bayar utang',
  RECEIVABLE_PAYMENT: 'Terima piutang',
  SAVINGS_CONTRIBUTION: 'Alokasi tabungan',
  SAVINGS_WITHDRAWAL: 'Tarik tabungan',
  BALANCE_ADJUSTMENT: 'Penyesuaian saldo',
  TRANSFER_OUT: 'Transfer keluar',
  TRANSFER_IN: 'Transfer masuk',
};

export function transactionTitle(item: TransactionItem) {
  if (item.transaction_kind === 'EXTERNAL_TRANSFER') return `Transfer ke ${item.transfer_account_holder ?? 'penerima'}`;
  return item.category_name ?? linkedLabel[item.transaction_kind] ?? 'Transaksi';
}

export function TransactionRow({ item, showDate = true, onPress }: { item: TransactionItem; showDate?: boolean; onPress?: () => void }) {
  const income = item.type === 'INCOME';
  const accountLabel = item.transaction_kind === 'EXTERNAL_TRANSFER' ? `${item.transfer_source_name ?? item.account_name} → ${item.transfer_bank_name ?? 'Bank tujuan'}` : item.account_name;
  const meta = showDate ? `${accountLabel} · ${formatDate(item.date)}` : accountLabel;
  const content = (
    <>
      <View style={{ width: 42, height: 42, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: income ? colors.incomeSoft : colors.expenseSoft }}>
        <MaterialCommunityIcons name={income ? flowIcons.in : flowIcons.out} size={iconSize.control} color={income ? colors.income : colors.expense} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline" numberOfLines={1}>{transactionTitle(item)}</AppText>
        <AppText variant="caption" numberOfLines={1}>{meta}</AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <FinancialAmount
          value={item.amount}
          prefix={income ? '+' : '−'}
          variant="headline"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          style={{ color: income ? colors.income : colors.expense, fontVariant: ['tabular-nums'] }}
        />
        <AppText variant="micro">{income ? 'Masuk' : 'Keluar'}</AppText>
      </View>
    </>
  );

  const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm, minHeight: 68, paddingVertical: spacing.xs };
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Buka detail ${transactionTitle(item)}`}
      accessibilityHint="Menampilkan tanggal, waktu, rekening, dan saldo setelah transaksi"
      haptic="light"
      scaleTo={0.99}
      dimTo={0.78}
      onPress={onPress}
      style={rowStyle}
    >
      {content}
    </PressableScale>
  );
}
