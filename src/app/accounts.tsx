import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AccountIcon } from '@/components/account-icon';
import { AppButton } from '@/components/app-button';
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
import { colors, spacing } from '@/theme';

export default function AccountsScreen() {
  const repository = useRepository();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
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
  const sections = useMemo(() => [
    { key: 'BANK', title: 'Bank', items: accounts?.filter((account) => account.type === 'BANK') ?? [] },
    { key: 'EWALLET', title: 'E-wallet', items: accounts?.filter((account) => account.type === 'EWALLET') ?? [] },
    { key: 'CASH', title: 'Tunai & lainnya', items: accounts?.filter((account) => account.type === 'CASH' || account.type === 'OTHER') ?? [] },
  ].filter((section) => section.items.length > 0), [accounts]);

  if (loadError) return <ScreenScaffold><DataLoadError onRetry={load} /></ScreenScaffold>;
  if (!accounts) return <LoadingSkeleton />;

  return (
    <ScreenScaffold>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingTop: spacing.md, paddingBottom: plainScrollPadding, gap: spacing.lg }]}
      >
        <Card style={{ gap: spacing.sm, borderColor: 'rgba(73,197,161,0.25)' }}>
          <AppText variant="caption" style={{ color: colors.accent, letterSpacing: 0.5 }}>SALDO UTAMA</AppText>
          <FinancialAmount value={total} variant="money" adjustsFontSizeToFit numberOfLines={1} />
          <AppText variant="caption">Total saldo seluruh rekening · {accounts.length} rekening aktif.</AppText>
        </Card>

        {sections.map((section) => (
          <View key={section.key} style={{ gap: spacing.sm }}>
            <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.7 }}>{section.title}</AppText>
            <Card variant="flat" style={{ paddingVertical: spacing.xs }}>
              {section.items.map((account, index) => (
                <View key={account.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 58 }} /> : null}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Atur ${account.name}`}
                    scaleTo={0.99}
                    haptic="light"
                    onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}
                    style={{ minHeight: 68, paddingHorizontal: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                  >
                    <AccountIcon name={account.name} type={account.type} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="headline" numberOfLines={1}>{account.name}</AppText>
                      <AppText variant="caption">{account.type === 'BANK' ? 'Rekening bank' : account.type === 'EWALLET' ? 'Dompet digital' : account.type === 'CASH' ? 'Uang tunai' : 'Rekening lain'}</AppText>
                    </View>
                    <FinancialAmount value={account.balance} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ maxWidth: '38%', color: account.balance < 0 ? colors.expense : colors.label }} />
                    <MaterialCommunityIcons name="chevron-right" size={18} color={colors.secondaryLabel} />
                  </PressableScale>
                </View>
              ))}
            </Card>
          </View>
        ))}

        <AppButton title="Tambah rekening lain" variant="secondary" onPress={() => router.push('/add-account')} />
        <AppText variant="caption" style={{ textAlign: 'center' }}>
          Menyesuaikan saldo akan membuat catatan koreksi agar riwayat tetap dapat diperiksa.
        </AppText>
      </ScrollView>
    </ScreenScaffold>
  );
}
