import { View } from 'react-native';

import type { TransactionItem } from '@/database/types';
import { radius, spacing, useResolvedTheme } from '@/theme';
import { flowIcons } from '@/theme/icons';
import { formatDate } from '@/utils/date';
import { AppIcon } from './app-icon';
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
  const { dark, palette } = useResolvedTheme();
  const income = item.type === 'INCOME';
  const transfer =
    item.transaction_kind === 'TRANSFER_IN' ||
    item.transaction_kind === 'TRANSFER_OUT' ||
    item.transaction_kind === 'EXTERNAL_TRANSFER';
  const accountLabel =
    item.transaction_kind === 'EXTERNAL_TRANSFER'
      ? `${item.transfer_source_name ?? item.account_name} → ${item.transfer_bank_name ?? 'Bank tujuan'}`
      : item.account_name;
  const meta = showDate ? `${accountLabel} · ${formatDate(item.date)}` : accountLabel;

  const tone = income ? palette.positive : palette.negative;
  const toneSoft = income ? palette.positiveSoft : palette.negativeSoft;

  const content = (
    <>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: radius.md - 2,
          borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: toneSoft,
          borderWidth: 1,
          borderColor: dark ? 'rgba(255, 255, 255, 0.08)' : palette.borderSubtle,
        }}
      >
        <AppIcon name={transfer ? flowIcons.transfer : income ? flowIcons.in : flowIcons.out} size={17} color={tone} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="headline" numberOfLines={1}>
          {transactionTitle(item)}
        </AppText>
        <AppText variant="caption" numberOfLines={1} style={{ color: palette.textSecondary }}>
          {meta}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 1, maxWidth: '46%', flexShrink: 1 }}>
        <FinancialAmount
          value={item.amount}
          prefix={income ? '+' : '−'}
          variant="headline"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          style={{ color: tone, fontVariant: ['tabular-nums'] }}
        />
        <AppText variant="micro" style={{ color: palette.textTertiary }}>
          {income ? 'Masuk' : 'Keluar'}
        </AppText>
      </View>
    </>
  );

  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    minHeight: 54,
    paddingVertical: 6,
  };
  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Buka detail ${transactionTitle(item)}`}
      accessibilityHint="Menampilkan tanggal, waktu, rekening, dan saldo setelah transaksi"
      haptic="light"
      scaleTo={0.985}
      dimTo={0.82}
      onPress={onPress}
      style={rowStyle}
    >
      {content}
    </PressableScale>
  );
}
