import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AccountIcon } from '@/components/account-icon';
import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { FinancialAmount } from '@/components/financial-amount';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { PressableScale } from '@/components/pressable-scale';
import { ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import type { Account } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { spacing, useResolvedTheme } from '@/theme';

export default function AccountsScreen() {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const { formContentStyle, plainScrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    void revision;
    setLoadError(false);
    repository.listAccounts().then(setAccounts).catch(() => setLoadError(true));
  }, [repository, revision]);

  useFocusEffect(load);
  const total = useMemo(() => accounts?.reduce((sum, account) => sum + account.balance, 0) ?? 0, [accounts]);
  const sections = useMemo(
    () =>
      [
        { key: 'BANK', title: 'Bank', items: accounts?.filter((account) => account.type === 'BANK') ?? [] },
        { key: 'EWALLET', title: 'E-wallet', items: accounts?.filter((account) => account.type === 'EWALLET') ?? [] },
        { key: 'CASH', title: 'Tunai & lainnya', items: accounts?.filter((account) => account.type === 'CASH' || account.type === 'OTHER') ?? [] },
      ].filter((section) => section.items.length > 0),
    [accounts],
  );

  if (loadError) {
    return (
      <ScreenScaffold topBlur={false} bottomBlur={false}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <DataLoadError onRetry={load} />
        </View>
      </ScreenScaffold>
    );
  }
  if (!accounts) return <LoadingSkeleton />;

  return (
    <ScreenScaffold topBlur={false} bottomBlur={false}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[formContentStyle, { paddingTop: spacing.sm, paddingBottom: plainScrollPadding, gap: spacing.md }]}
      >
        <Card variant="highlight" compact style={{ gap: 4 }}>
          <AppText variant="micro" style={{ color: colors.accentPrimary, letterSpacing: 0.7 }}>SALDO UTAMA</AppText>
          <FinancialAmount value={total} variant="money" adjustsFontSizeToFit numberOfLines={1} />
          <AppText variant="micro">Total saldo seluruh rekening · {accounts.length} rekening aktif.</AppText>
        </Card>

        {sections.map((section) => (
          <View key={section.key} style={{ gap: 6 }}>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>
              {section.title}
            </AppText>
            <Card compact style={{ paddingVertical: 4 }}>
              {section.items.map((account, index) => (
                <View key={account.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 48 }} /> : null}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Atur ${account.name}`}
                    scaleTo={0.99}
                    haptic="light"
                    onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}
                    style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}
                  >
                    <AccountIcon name={account.name} type={account.type} size={36} />
                    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                      <AppText variant="headline" numberOfLines={1}>{account.name}</AppText>
                      <AppText variant="micro">
                        {account.type === 'BANK' ? 'Rekening bank' : account.type === 'EWALLET' ? 'Dompet digital' : account.type === 'CASH' ? 'Uang tunai' : 'Rekening lain'}
                      </AppText>
                    </View>
                    <FinancialAmount
                      value={account.balance}
                      variant="headline"
                      adjustsFontSizeToFit
                      numberOfLines={1}
                      style={{ maxWidth: '38%', color: account.balance < 0 ? colors.expense : colors.textPrimary }}
                    />
                    <AppIcon name="chevron-right" size={16} color={colors.textTertiary} />
                  </PressableScale>
                </View>
              ))}
            </Card>
          </View>
        ))}

        <AppButton title="Tambah rekening lain" icon="plus" variant="secondary" onPress={() => router.push('/add-account')} />
        <AppText variant="micro" style={{ textAlign: 'center' }}>
          Menyesuaikan saldo akan membuat catatan koreksi agar riwayat tetap dapat diperiksa.
        </AppText>
      </ScrollView>
    </ScreenScaffold>
  );
}
