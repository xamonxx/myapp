import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, InteractionManager, Platform, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChoiceChips } from '@/components/choice-chips';
import { DataLoadError } from '@/components/data-load-error';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FloatingActionButton } from '@/components/floating-action-button';
import { PressableScale } from '@/components/pressable-scale';
import { ProgressBar } from '@/components/progress-bar';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import type { Debt } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { radius, spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatDate, todayIso } from '@/utils/date';

export default function DebtsScreen() {
  const { colors } = useResolvedTheme();
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const [type, setType] = useState<'DEBT' | 'RECEIVABLE'>('DEBT');
  const [items, setItems] = useState<Debt[]>([]);
  const [loadError, setLoadError] = useState(false);
  const loadedKeyRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const queryKey = `${revision}|${type}`;

  const fetchDebts = useCallback(() => {
    const seq = (requestSeqRef.current += 1);
    setLoadError(false);
    repository.listDebts(type).then((rows) => {
      if (seq !== requestSeqRef.current) return;
      loadedKeyRef.current = queryKey;
      setItems(rows);
    }).catch(() => {
      if (seq === requestSeqRef.current) setLoadError(true);
    });
  }, [queryKey, repository, type]);

  const load = useCallback(() => {
    if (loadedKeyRef.current === queryKey) return;
    if (loadedKeyRef.current === null) {
      fetchDebts();
      return;
    }
    const task = InteractionManager.runAfterInteractions(fetchDebts);
    return () => task.cancel();
  }, [fetchDebts, queryKey]);
  useFocusEffect(load);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.remaining_amount, 0), [items]);
  const debt = type === 'DEBT';
  const activeItems = useMemo(() => items.filter((item) => item.remaining_amount > 0), [items]);
  const completedItems = useMemo(() => items.filter((item) => item.remaining_amount <= 0), [items]);

  return (
    <ScreenScaffold>
      <FlatList
        data={loadError ? [] : activeItems}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: spacing.sm }]}
        ListHeaderComponent={(
          <View style={{ gap: spacing.sm, marginBottom: 4 }}>
            <PageHeader embedded eyebrow="Kewajiban" title="Utang & piutang" subtitle="Pantau kewajiban dan tagihan secara ringkas." />
            <Card variant="highlight" style={{ padding: metrics.cardPadding, gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ gap: 1 }}>
                  <AppText variant="micro" style={{ color: debt ? colors.warning : colors.income, letterSpacing: 0.7 }}>
                    {debt ? 'SISA KEWAJIBAN' : 'AKAN KEMBALI'}
                  </AppText>
                  <AppText variant="micro">{activeItems.length} catatan aktif</AppText>
                </View>
                <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: debt ? colors.warningSoft : colors.incomeSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <AppIcon name={debt ? 'arrow-up-right' : 'arrow-down-left'} size={17} color={debt ? colors.warning : colors.income} />
                </View>
              </View>
              <FinancialAmount
                value={total}
                variant="financialHero"
                style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.12) }}
                adjustsFontSizeToFit
                numberOfLines={1}
              />
            </Card>
            <ChoiceChips items={[{ value: 'DEBT', label: 'Utang saya' }, { value: 'RECEIVABLE', label: 'Piutang saya' }]} value={type} onChange={setType} />
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>Aktif</AppText>
          </View>
        )}
        renderItem={({ item }) => {
          const progress = item.principal_amount > 0 ? item.paid_amount / item.principal_amount : 0;
          const overdue = Boolean(item.due_date && item.due_date < todayIso() && item.remaining_amount > 0);
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={hideAmounts ? item.person_name : `${item.person_name}, sisa ${item.remaining_amount} rupiah`}
              dimTo={0.82}
              onPress={() => router.push({ pathname: '/debt/[id]', params: { id: item.id } })}
            >
              <Card compact style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: debt ? colors.warningSoft : colors.incomeSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <AppIcon name={debt ? 'arrow-up-right' : 'arrow-down-left'} size={17} color={debt ? colors.warning : colors.income} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <AppText variant="headline" numberOfLines={1}>{item.person_name}</AppText>
                    <AppText variant="micro" style={{ color: overdue ? colors.expense : colors.textSecondary }}>
                      {overdue ? 'Terlambat · ' : ''}{formatDate(item.due_date)}
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 1 }}>
                    <FinancialAmount value={item.remaining_amount} variant="headline" />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <AppText variant="micro">dari</AppText>
                      <FinancialAmount value={item.principal_amount} variant="micro" />
                    </View>
                  </View>
                  <AppIcon name="chevron-right" size={16} color={colors.textTertiary} />
                </View>
                <ProgressBar progress={progress} color={debt ? colors.warning : colors.income} height={4} label={`${item.person_name}, ${Math.round(progress * 100)} persen selesai`} />
              </Card>
            </PressableScale>
          );
        }}
        ListEmptyComponent={(
          <Card compact style={{ justifyContent: 'center' }}>
            {loadError ? (
              <DataLoadError onRetry={fetchDebts} />
            ) : (
              <EmptyState icon="debts" title={debt ? 'Tidak ada utang aktif' : 'Tidak ada piutang aktif'} message="Catat agar tenggat dan cicilan mudah dipantau." />
            )}
          </Card>
        )}
        ListFooterComponent={!loadError && completedItems.length ? (
          <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>Riwayat lunas</AppText>
            <Card compact style={{ paddingVertical: 4 }}>
              {completedItems.map((item, index) => (
                <View key={item.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 44 }} /> : null}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`${item.person_name}, lunas`}
                    onPress={() => router.push({ pathname: '/debt/[id]', params: { id: item.id } })}
                    style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                  >
                    <AppIcon name="check-circle" size={18} color={colors.income} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <AppText variant="headline" numberOfLines={1}>{item.person_name}</AppText>
                      <AppText variant="micro">Lunas · nominal awal</AppText>
                    </View>
                    <FinancialAmount value={item.principal_amount} variant="headline" />
                  </PressableScale>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      />

      <FloatingActionButton label="Catatan" onPress={() => router.push('/add-debt')} />
    </ScreenScaffold>
  );
}
