import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import type { Account } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { formatMoney } from '@/utils/currency';
import { AccountIcon } from './account-icon';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { FinancialAmount } from './financial-amount';
import { PressableScale } from './pressable-scale';

const typeLabel = (account: Account) => (
  account.type === 'BANK' ? 'Bank'
    : account.type === 'EWALLET' ? 'E-wallet'
      : account.type === 'CASH' ? 'Tunai' : 'Lainnya'
);

type AccountSelectorProps = {
  label: string;
  accounts: Account[];
  value: string;
  onChange: (accountId: string) => void;
  exclude?: string;
};

/** Pemilih rekening ringkas; daftar lengkap dan logo resmi dibuka di sheet. */
export function AccountSelector({ label, accounts, value, onChange, exclude }: AccountSelectorProps) {
  const [open, setOpen] = useState(false);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const available = useMemo(() => accounts.filter((account) => account.id !== exclude), [accounts, exclude]);
  const selected = available.find((account) => account.id === value);

  function choose(accountId: string) {
    onChange(accountId);
    setOpen(false);
  }

  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel>{label}</FieldLabel>
      <FieldSurface>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={selected ? `${label}: ${selected.name}, ${hideAmounts ? 'saldo disembunyikan' : `saldo ${formatMoney(selected.balance)}`}` : `${label}: belum dipilih`}
          accessibilityHint="Membuka daftar rekening"
          onPress={() => setOpen(true)}
          style={{ minHeight: 64, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
        >
          {selected ? <AccountIcon name={selected.name} type={selected.type} size={40} /> : (
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color={colors.accentPrimary} />
            </View>
          )}
          <View style={{ flex: 1, gap: 1 }}>
            <AppText variant="headline" numberOfLines={1}>{selected?.name ?? 'Pilih rekening'}</AppText>
            {selected ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
                <AppText variant="caption">{typeLabel(selected)} ·</AppText>
                <FinancialAmount value={selected.balance} variant="caption" numberOfLines={1} />
              </View>
            ) : <AppText variant="caption">Rekening wajib dipilih</AppText>}
          </View>
          <MaterialCommunityIcons name="chevron-down" size={21} color={colors.textSecondary} />
        </PressableScale>
      </FieldSurface>

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View accessibilityRole="radiogroup" style={{ gap: spacing.xs }}>
          {available.map((account) => {
            const checked = account.id === value;
            return (
              <PressableScale
                key={account.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: checked }}
                accessibilityLabel={`${account.name}, ${typeLabel(account)}, ${hideAmounts ? 'saldo disembunyikan' : `saldo ${formatMoney(account.balance)}`}`}
                onPress={() => choose(account.id)}
                haptic={checked ? false : 'selection'}
                style={{ minHeight: 60, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: checked ? colors.surfaceSelected : 'transparent', borderWidth: 1, borderColor: checked ? colors.accentPrimary : 'transparent' }}
              >
                <AccountIcon name={account.name} type={account.type} size={40} />
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="headline" numberOfLines={1}>{account.name}</AppText>
                  <AppText variant="caption">{typeLabel(account)}</AppText>
                </View>
                <FinancialAmount value={account.balance} variant="headline" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={{ maxWidth: '38%', fontVariant: ['tabular-nums'] }} />
                <MaterialCommunityIcons name={checked ? 'check-circle' : 'circle-outline'} size={20} color={checked ? colors.accentPrimary : colors.textTertiary} />
              </PressableScale>
            );
          })}
          {!available.length ? <AppText variant="subhead">Tidak ada rekening yang dapat dipilih.</AppText> : null}
        </View>
      </BottomSheet>
    </View>
  );
}
