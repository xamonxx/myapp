import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View, type ColorValue } from 'react-native';

import type { TransactionItem } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { maskAccountNumber } from '@/utils/recipient';
import { colors, font, iconSize, radius, spacing } from '@/theme';
import { flowIcons, type Glyph } from '@/theme/icons';
import { formatDateTime, formatFullDate } from '@/utils/date';
import { AppText } from './app-text';
import { FinancialAmount } from './financial-amount';

/**
 * Isi sheet "Detail transaksi".
 *
 * Versi sebelumnya menumpuk tujuh blok identik — label uppercase di atas, nilai
 * `headline` di bawah, pemisah selebar sheet — sehingga tidak ada yang menonjol
 * dan isinya melebihi satu layar. Di sini nominal memimpin, konteks singkat
 * turun jadi chip, dan sisanya menjadi baris kunci-nilai dua kolom: labelnya
 * kecil dan redup, nilainya yang terbaca.
 */

function flowDescription(item: TransactionItem) {
  if (item.transaction_kind === 'EXTERNAL_TRANSFER') return 'Transfer ke penerima lain';
  if (item.transaction_kind === 'TRANSFER_IN') return 'Transfer masuk · tidak menambah Saldo Utama';
  if (item.transaction_kind === 'TRANSFER_OUT') return 'Transfer keluar · tidak mengurangi Saldo Utama';
  return item.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran';
}

function Chip({ icon, label, tint }: { icon: Glyph; label: string; tint?: ColorValue }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        maxWidth: '100%',
        alignItems: 'center',
        gap: spacing.xxs,
        minHeight: 30,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: colors.surfaceSecondary,
      }}
    >
      <MaterialCommunityIcons name={icon} size={14} color={tint ?? colors.textSecondary} />
      <AppText variant="caption" style={{ flexShrink: 1, color: tint ?? colors.textSecondary }}>{label}</AppText>
    </View>
  );
}

/** Label kiri yang redup, nilai kanan yang tegas — bukan sebaliknya. */
function DetailRow({ label, children, first = false }: { label: string; children: React.ReactNode; first?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        minHeight: 44,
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
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const income = item.type === 'INCOME';
  const tint = income ? colors.income : colors.expense;

  return (
    <View style={{ gap: spacing.md }}>
      {/* Nominal memimpin. Ikonnya sama dengan yang dipakai di baris daftar,
          jadi baris dan detailnya terasa objek yang sama. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: income ? colors.incomeSoft : colors.expenseSoft,
          }}
        >
          <MaterialCommunityIcons name={income ? flowIcons.in : flowIcons.out} size={iconSize.control} color={tint} />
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
        <Chip icon={income ? flowIcons.in : flowIcons.out} label={flowDescription(item)} tint={tint} />
        <Chip icon="wallet-outline" label={item.transfer_source_name ?? item.account_name} />
      </View>

      <View>
        {item.transaction_kind === 'EXTERNAL_TRANSFER' ? (
          <>
            <DetailRow label="Rekening sumber" first><AppText variant="subhead" style={{ textAlign: 'right' }}>{item.transfer_source_name}</AppText></DetailRow>
            <DetailRow label="Bank tujuan"><AppText variant="subhead" style={{ textAlign: 'right' }}>{item.transfer_bank_name}</AppText></DetailRow>
            <DetailRow label="Nomor rekening"><AppText variant="subhead" selectable style={{ textAlign: 'right' }}>{hideAmounts ? maskAccountNumber(item.transfer_account_number ?? '') : item.transfer_account_number}</AppText></DetailRow>
            <DetailRow label="Atas nama"><AppText variant="subhead" selectable style={{ textAlign: 'right' }}>{item.transfer_account_holder}</AppText></DetailRow>
            <DetailRow label="Nominal transfer"><FinancialAmount value={item.transfer_amount ?? 0} variant="subhead" /></DetailRow>
            <DetailRow label="Biaya admin"><FinancialAmount value={item.transfer_fee ?? 0} variant="subhead" /></DetailRow>
            <DetailRow label="Total keluar"><FinancialAmount value={item.amount} variant="subhead" /></DetailRow>
            <DetailRow label="Kategori"><AppText variant="subhead" style={{ textAlign: 'right' }}>{item.category_name}</AppText></DetailRow>
          </>
        ) : null}
        <DetailRow label="Saldo rekening setelah transaksi" first>
          <FinancialAmount
            value={item.account_balance_after}
            variant="subhead"
            selectable
            style={{ color: colors.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
          />
        </DetailRow>
        <DetailRow label="Hari dan tanggal">
          <AppText variant="subhead" selectable style={{ color: colors.textPrimary, textAlign: 'right' }}>
            {formatFullDate(item.date)}
          </AppText>
        </DetailRow>
        <DetailRow label={item.transaction_kind === 'DEBT_PAYMENT' ? 'Waktu pembayaran dicatat' : 'Waktu pencatatan'}>
          <AppText variant="subhead" selectable style={{ color: colors.textPrimary, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
            {formatDateTime(item.created_at)}
          </AppText>
        </DetailRow>
      </View>

      {item.note ? (
        <View style={{ gap: spacing.xxs, padding: spacing.sm, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.surfaceSecondary }}>
          <AppText variant="caption">Catatan</AppText>
          <AppText variant="subhead" selectable style={{ color: colors.textPrimary }}>{item.note}</AppText>
        </View>
      ) : null}

      {/* ID tetap lengkap demi traceability (DESIGN.md §6), tapi tidak lagi
          diberi berat visual yang sama dengan nominal dan tanggal. */}
      <View style={{ gap: 1 }}>
        <AppText variant="micro" selectable style={{ color: colors.textTertiary }}>ID {item.id}</AppText>
        <AppText variant="micro" style={{ color: colors.textTertiary }}>Tekan lama untuk menyalin</AppText>
      </View>
    </View>
  );
}
