import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Platform, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FloatingActionButton } from '@/components/floating-action-button';
import { PressableScale } from '@/components/pressable-scale';
import { ProgressBar } from '@/components/progress-bar';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import type { SavingsGoal } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatDate } from '@/utils/date';

export default function SavingsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [items, setItems] = useState<SavingsGoal[]>([]);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    void revision;
    setLoadError(false);
    repository.listSavings().then(setItems).catch(() => setLoadError(true));
  }, [repository, revision]);
  useFocusEffect(load);

  const total = items.reduce((sum, item) => sum + item.current_amount, 0);
  const activeItems = useMemo(() => items.filter((item) => item.current_amount < item.target_amount), [items]);
  const completedItems = useMemo(() => items.filter((item) => item.current_amount >= item.target_amount), [items]);

  return (
    <ScreenScaffold>
      <PageHeader eyebrow="Rencana" title="Tabungan" subtitle="Pantau kemajuan rencana masa depanmu." />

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
                <AppText variant="caption" style={{ color: colors.savings }}>TOTAL DIALOKASIKAN</AppText>
                <AppText variant="micro">{activeItems.length} target aktif</AppText>
              </View>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.savingsSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="piggy-bank-outline" size={22} color={colors.savings} />
              </View>
            </View>
            <FinancialAmount value={total} variant="financialHero" style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.14) }} adjustsFontSizeToFit numberOfLines={1} />
            <AppText variant="caption">Dana tabungan tetap bagian dari Saldo Utama dan bukan uang tambahan.</AppText>
          </Card>
          <AppText variant="section">Target aktif</AppText>
          </View>
        )}
        renderItem={({ item }) => {
          const progress = item.target_amount > 0 ? item.current_amount / item.target_amount : 0;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${Math.round(progress * 100)} persen tercapai`}
              dimTo={0.8}
              onPress={() => router.push({ pathname: '/savings/[id]', params: { id: item.id } })}
            >
              <Card variant="flat" compact style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={{ width: 46, height: 46, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.savingsSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name="target" size={24} color={colors.savings} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="headline">{item.name}</AppText>
                    <AppText variant="caption">Target {formatDate(item.deadline)}</AppText>
                  </View>
                  <AppText variant="headline" style={{ color: colors.savings }}>{Math.round(progress * 100)}%</AppText>
                </View>
                <View style={{ gap: spacing.sm }}>
                  <ProgressBar progress={progress} color={colors.savings} track={colors.savingsSoft} height={5} label={`${item.name}, ${Math.round(progress * 100)} persen tercapai`} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
                    <FinancialAmount value={item.current_amount} variant="headline" />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <AppText variant="subhead">dari</AppText>
                      <FinancialAmount value={item.target_amount} variant="subhead" />
                    </View>
                  </View>
                </View>
              </Card>
            </PressableScale>
          );
        }}
        ListEmptyComponent={(
          <Card style={{ justifyContent: 'center' }}>
            {loadError
              ? <DataLoadError onRetry={load} />
              : <EmptyState icon="target" title="Belum ada target" message="Mulai dari dana darurat atau tujuan yang paling penting." />}
          </Card>
        )}
        ListFooterComponent={completedItems.length ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <AppText variant="section">Tercapai</AppText>
            <Card variant="flat" style={{ paddingVertical: spacing.xs }}>
              {completedItems.map((item, index) => (
                <View key={item.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 52 }} /> : null}
                  <PressableScale onPress={() => router.push({ pathname: '/savings/[id]', params: { id: item.id } })} style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <MaterialCommunityIcons name="check-circle-outline" size={22} color={colors.savings} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="headline">{item.name}</AppText>
                      <AppText variant="caption">Target tercapai</AppText>
                    </View>
                    <FinancialAmount value={item.current_amount} variant="headline" />
                  </PressableScale>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      />

      <FloatingActionButton label="Target" onPress={() => router.push('/add-savings')} />
    </ScreenScaffold>
  );
}
