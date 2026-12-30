import { View, type ColorValue } from 'react-native';

import type { TransactionItem } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { flowIcons, type Glyph } from '@/theme/icons';
import { formatDateTime, formatFullDate } from '@/utils/date';
import { maskAccountNumber } from '@/utils/recipient';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { FinancialAmount } from './financial-amount';

function flowDescription(item: TransactionItem) {
  if (item.transaction_kind === 'EXTERNAL_TRANSFER') return 'Transfer ke penerima lain';
  if (item.transaction_kind === 'TRANSFER_IN') return 'Transfer masuk · tidak menambah Saldo Utama';
  if (item.transaction_kind === 'TRANSFER_OUT') return 'Transfer keluar · tidak mengurangi Saldo Utama';
  return item.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran';
}

function Chip({ icon, label, tint }: { icon: Glyph; label: string; tint?: ColorValue }) {
  const { colors } = useResolvedTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        maxWidth: '100%',
        alignItems: 'center',
        gap: spacing.xxs,
        minHeight: 28,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceSecondary,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
      }}
    >
      <AppIcon name={icon} size={13} color={tint ?? colors.textSecondary} />
      <AppText variant="caption" style={{ flexShrink: 1, color: tint ?? colors.textSecondary }}>{label}</AppText>
    </View>
  );
}

function DetailRow({ label, children, first = false }: { label: string; children: React.ReactNode; first?: boolean }) {
  const { colors } = useResolvedTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        minHeight: 40,
        paddingVertical: spacing.xs,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.borderSubtle,
      }}
    >
      <AppText variant="caption" style={{ flex: 2 }}>{label}</AppText>
      <View style={{ flex: 3, minWidth: 0, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

export function TransactionDetail({ item, title }: { item: TransactionItem; title: string }) {
  const { colors } = useResolvedTheme();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const income = item.type === 'INCOME';
  const tint = income ? colors.income : colors.expense;

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.sm,
            borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: income ? colors.incomeSoft : colors.expenseSoft,
          }}
        >
          <AppIcon name={income ? flowIcons.in : flowIcons.out} size={18} color={tint} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="caption" numberOfLines={1}>{title}</AppText>
          <FinancialAmount
            value={item.amount}
            prefix={income ? '+' : '−'}
            variant="money"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={{ color: tint }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        <Chip icon="wallet" label={item.account_name} />
        <Chip icon={income ? flowIcons.in : flowIcons.out} label={flowDescription(item)} tint={tint} />
      </View>

      <View
        style={{
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xxs,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
        }}
      >
        <DetailRow label="Tanggal" first>
          <AppText variant="subhead" style={{ color: colors.textPrimary, fontFamily: font.medium, textAlign: 'right' }}>
            {formatFullDate(item.date)}
          </AppText>
        </DetailRow>
        <DetailRow label="Dicatat">
          <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>
            {formatDateTime(item.created_at)}
          </AppText>
        </DetailRow>
        <DetailRow label="Saldo setelah">
          <FinancialAmount
            value={item.account_balance_after}
            variant="subhead"
            style={{ color: colors.textPrimary, fontFamily: font.semibold }}
          />
        </DetailRow>
        {item.transaction_kind === 'EXTERNAL_TRANSFER' ? (
          <>
            <DetailRow label="Rekening sumber">
              <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>
                {item.transfer_source_name ?? item.account_name}
              </AppText>
            </DetailRow>
            <DetailRow label="Bank tujuan">
              <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>
                {item.transfer_bank_name ?? '—'}
              </AppText>
            </DetailRow>
            <DetailRow label="Rekening penerima">
              <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>
                {item.transfer_account_number
                  ? hideAmounts
                    ? maskAccountNumber(item.transfer_account_number)
                    : item.transfer_account_number
                  : '—'}
              </AppText>
            </DetailRow>
            <DetailRow label="Atas nama">
              <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>
                {item.transfer_account_holder ?? '—'}
              </AppText>
            </DetailRow>
            {typeof item.transfer_amount === 'number' ? (
              <DetailRow label="Nominal transfer">
                <FinancialAmount value={item.transfer_amount} variant="subhead" style={{ color: colors.textPrimary }} />
              </DetailRow>
            ) : null}
            {typeof item.transfer_fee === 'number' && item.transfer_fee > 0 ? (
              <DetailRow label="Biaya admin">
                <FinancialAmount value={item.transfer_fee} variant="subhead" style={{ color: colors.textPrimary }} />
              </DetailRow>
            ) : null}
          </>
        ) : null}
        {item.note ? (
          <DetailRow label="Catatan">
            <AppText variant="subhead" style={{ color: colors.textPrimary, textAlign: 'right' }}>{item.note}</AppText>
          </DetailRow>
        ) : null}
        <DetailRow label="ID transaksi">
          <AppText selectable variant="micro" style={{ textAlign: 'right', fontVariant: ['tabular-nums'] }}>
            {hideAmounts ? '••••••••' : item.id}
          </AppText>
        </DetailRow>
      </View>
    </View>
  );
}
