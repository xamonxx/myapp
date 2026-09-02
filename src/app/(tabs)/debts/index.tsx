import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Platform, View } from 'react-native';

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
import { colors, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatDate, todayIso } from '@/utils/date';

export default function DebtsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [type, setType] = useState<'DEBT' | 'RECEIVABLE'>('DEBT');
  const [items, setItems] = useState<Debt[]>([]);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    void revision;
    setLoadError(false);
    repository.listDebts(type).then(setItems).catch(() => setLoadError(true));
  }, [repository, revision, type]);
  useFocusEffect(load);

  const total = items.reduce((sum, item) => sum + item.remaining_amount, 0);
  const debt = type === 'DEBT';
  const activeItems = useMemo(() => items.filter((item) => item.remaining_amount > 0), [items]);
  const completedItems = useMemo(() => items.filter((item) => item.remaining_amount <= 0), [items]);

  return (
    <ScreenScaffold>
      <PageHeader eyebrow="Kewajiban" title="Utang & piutang" subtitle="Pantau kewajiban dan tagihan dengan konteks yang jelas." />

      <FlatList
        data={loadError ? [] : activeItems}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: spacing.lg }]}
        ListHeaderComponent={(
          <View style={{ gap: spacing.lg }}>
            <Card variant="highlight" style={{ padding: metrics.cardPadding + 4, gap: spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ gap: 3 }}>
                  <AppText variant="caption" style={{ color: debt ? colors.warning : colors.income }}>{debt ? 'SISA KEWAJIBAN' : 'AKAN KEMBALI'}</AppText>
                <AppText variant="micro">{activeItems.length} catatan aktif</AppText>
                </View>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: debt ? colors.warningSoft : colors.incomeSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name={debt ? 'arrow-up-right' : 'arrow-down-left'} size={21} color={debt ? colors.warning : colors.income} />
                </View>
              </View>
              <FinancialAmount value={total} variant="financialHero" style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.14) }} adjustsFontSizeToFit numberOfLines={1} />
            </Card>
            <ChoiceChips items={[{ value: 'DEBT', label: 'Utang saya' }, { value: 'RECEIVABLE', label: 'Piutang saya' }]} value={type} onChange={setType} />
            <AppText variant="section">Aktif</AppText>
          </View>
        )}
        renderItem={({ item }) => {
          const progress = item.principal_amount > 0 ? item.paid_amount / item.principal_amount : 0;
          const overdue = Boolean(item.due_date && item.due_date < todayIso() && item.remaining_amount > 0);
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${item.person_name}, sisa ${item.remaining_amount} rupiah`}
              dimTo={0.8}
              onPress={() => router.push({ pathname: '/debt/[id]', params: { id: item.id } })}
            >
              <Card variant="flat" compact style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                  <View style={{ width: 44, height: 44, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: debt ? colors.warningSoft : colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name={debt ? 'arrow-up-right' : 'arrow-down-left'} size={22} color={debt ? colors.warning : colors.income} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="headline">{item.person_name}</AppText>
                    <AppText variant="subhead" style={{ color: overdue ? colors.expense : colors.secondaryLabel }}>{overdue ? 'Terlambat · ' : ''}{formatDate(item.due_date)}</AppText>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={colors.secondaryLabel} />
                </View>
                <View style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="caption">Sisa dari Rp {item.principal_amount.toLocaleString('id-ID')}</AppText>
                    <FinancialAmount value={item.remaining_amount} variant="headline" />
                  </View>
                  <ProgressBar progress={progress} color={debt ? colors.warning : colors.income} height={4} label={`${item.person_name}, ${Math.round(progress * 100)} persen selesai`} />
                </View>
              </Card>
            </PressableScale>
          );
        }}
        ListEmptyComponent={(
          <Card style={{ justifyContent: 'center' }}>
            {loadError
              ? <DataLoadError onRetry={load} />
              : <EmptyState icon="hand-coin-outline" title={debt ? 'Tidak ada utang aktif' : 'Tidak ada piutang aktif'} message="Catat agar tenggat dan cicilan mudah dipantau." />}
          </Card>
        )}
        ListFooterComponent={completedItems.length ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <AppText variant="section">Riwayat lunas</AppText>
            <Card variant="flat" style={{ paddingVertical: spacing.xs }}>
              {completedItems.map((item, index) => (
                <View key={item.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 52 }} /> : null}
                  <PressableScale onPress={() => router.push({ pathname: '/debt/[id]', params: { id: item.id } })} style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <MaterialCommunityIcons name="check-circle-outline" size={22} color={colors.income} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="headline">{item.person_name}</AppText>
                      <AppText variant="caption">Lunas · nominal awal</AppText>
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
