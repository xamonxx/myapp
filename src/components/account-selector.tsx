import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Account } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { SPRING_SNAPPY } from '@/theme/motion';
import { formatMoney } from '@/utils/currency';
import { AccountIcon } from './account-icon';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { FinancialAmount } from './financial-amount';
import { PressableScale } from './pressable-scale';

const typeLabel = (account: Account) =>
  account.type === 'BANK'
    ? 'Bank'
    : account.type === 'EWALLET'
      ? 'E-wallet'
      : account.type === 'CASH'
        ? 'Tunai'
        : 'Lainnya';

type AccountSelectorProps = {
  label: string;
  accounts: Account[];
  value: string;
  onChange: (accountId: string) => void;
  exclude?: string;
};

export function AccountSelector({ label, accounts, value, onChange, exclude }: AccountSelectorProps) {
  const { palette } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const available = useMemo(() => accounts.filter((account) => account.id !== exclude), [accounts, exclude]);
  const selected = available.find((account) => account.id === value);
  const chevronDeg = useSharedValue(0);

  useEffect(() => {
    chevronDeg.set(withSpring(open ? 180 : 0, SPRING_SNAPPY));
  }, [chevronDeg, open]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronDeg.get()}deg` }],
  }));

  function choose(accountId: string) {
    onChange(accountId);
    setOpen(false);
  }

  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel active={open}>{label}</FieldLabel>
      <FieldSurface focused={open}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={
            selected
              ? `${label}: ${selected.name}, ${hideAmounts ? 'saldo disembunyikan' : `saldo ${formatMoney(selected.balance)}`}`
              : `${label}: belum dipilih`
          }
          accessibilityHint="Membuka daftar rekening"
          scaleTo={0.99}
          onPress={() => setOpen(true)}
          style={{ minHeight: 46, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }}
        >
          {selected ? (
            <AccountIcon name={selected.name} type={selected.type} size={32} />
          ) : (
            <View style={{ width: 32, height: 32, borderRadius: radius.xs, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <AppIcon name={uiIcons.wallet} size={16} color={palette.accentPrimary} />
            </View>
          )}
          <View style={{ flex: 1, gap: 1 }}>
            <AppText variant="headline" numberOfLines={1}>
              {selected?.name ?? 'Pilih rekening'}
            </AppText>
            {selected ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
                <AppText variant="caption">{typeLabel(selected)} ·</AppText>
                <FinancialAmount value={selected.balance} variant="caption" numberOfLines={1} />
              </View>
            ) : (
              <AppText variant="caption">Rekening wajib dipilih</AppText>
            )}
          </View>
          <Animated.View style={chevronStyle}>
            <AppIcon name={uiIcons.chevronDown} size={18} color={open ? palette.accentPrimary : palette.textSecondary} />
          </Animated.View>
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
                accessibilityState={{ checked }}
                accessibilityLabel={`${account.name}, ${typeLabel(account)}, ${hideAmounts ? 'saldo disembunyikan' : `saldo ${formatMoney(account.balance)}`}`}
                onPress={() => choose(account.id)}
                haptic={checked ? false : 'selection'}
                style={{
                  minHeight: 56,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.md,
                  borderCurve: 'continuous',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  backgroundColor: checked ? palette.surfaceSelected : palette.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: checked ? palette.accentPrimary : palette.borderSubtle,
                }}
              >
                <AccountIcon name={account.name} type={account.type} size={36} />
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="headline" numberOfLines={1}>
                    {account.name}
                  </AppText>
                  <AppText variant="micro">{typeLabel(account)}</AppText>
                </View>
                <FinancialAmount
                  value={account.balance}
                  variant="headline"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  style={{ maxWidth: '38%', fontVariant: ['tabular-nums'] }}
                />
                <AppIcon name={checked ? 'check-circle' : 'circle'} size={18} color={checked ? palette.accentPrimary : palette.textTertiary} />
              </PressableScale>
            );
          })}
          {!available.length ? <AppText variant="subhead">Tidak ada rekening yang dapat dipilih.</AppText> : null}
        </View>
      </BottomSheet>
    </View>
  );
}
