import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, InteractionManager, Platform, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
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
import { radius, spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatDate } from '@/utils/date';

export default function SavingsScreen() {
  const { colors } = useResolvedTheme();
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [items, setItems] = useState<SavingsGoal[]>([]);
  const [loadError, setLoadError] = useState(false);
  const loadedRevisionRef = useRef(-1);
  const requestSeqRef = useRef(0);

  const fetchSavings = useCallback(() => {
    const seq = (requestSeqRef.current += 1);
    setLoadError(false);
    repository.listSavings().then((rows) => {
      if (seq !== requestSeqRef.current) return;
      loadedRevisionRef.current = revision;
      setItems(rows);
    }).catch(() => {
      if (seq === requestSeqRef.current) setLoadError(true);
    });
  }, [repository, revision]);

  const load = useCallback(() => {
    if (loadedRevisionRef.current === revision) return;
    if (loadedRevisionRef.current === -1) {
      fetchSavings();
      return;
    }
    const task = InteractionManager.runAfterInteractions(fetchSavings);
    return () => task.cancel();
  }, [fetchSavings, revision]);
  useFocusEffect(load);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.current_amount, 0), [items]);
  const activeItems = useMemo(() => items.filter((item) => item.current_amount < item.target_amount), [items]);
  const completedItems = useMemo(() => items.filter((item) => item.current_amount >= item.target_amount), [items]);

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
            <PageHeader embedded eyebrow="Rencana" title="Tabungan" subtitle="Pantau kemajuan target finansialmu." />
            <Card variant="highlight" style={{ padding: metrics.cardPadding, gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ gap: 1 }}>
                  <AppText variant="micro" style={{ color: colors.info, letterSpacing: 0.7 }}>TOTAL DIALOKASIKAN</AppText>
                  <AppText variant="micro">{activeItems.length} target aktif</AppText>
                </View>
                <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.infoSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <AppIcon name="savings" size={17} color={colors.info} />
                </View>
              </View>
              <FinancialAmount
                value={total}
                variant="financialHero"
                style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.12) }}
                adjustsFontSizeToFit
                numberOfLines={1}
              />
              <AppText variant="micro">Dana tabungan tetap bagian dari Saldo Utama dan tidak menggandakan saldo.</AppText>
            </Card>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>Target aktif</AppText>
          </View>
        )}
        renderItem={({ item }) => {
          const progress = item.target_amount > 0 ? item.current_amount / item.target_amount : 0;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${Math.round(progress * 100)} persen tercapai`}
              dimTo={0.82}
              onPress={() => router.push({ pathname: '/savings/[id]', params: { id: item.id } })}
            >
              <Card compact style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.infoSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <AppIcon name="target" size={18} color={colors.info} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <AppText variant="headline" numberOfLines={1}>{item.name}</AppText>
                    <AppText variant="micro">Target {formatDate(item.deadline)}</AppText>
                  </View>
                  <AppText variant="headline" style={{ color: colors.info, fontVariant: ['tabular-nums'] }}>
                    {Math.round(progress * 100)}%
                  </AppText>
                </View>
                <ProgressBar progress={progress} color={colors.info} track={colors.infoSoft} height={4} label={`${item.name}, ${Math.round(progress * 100)} persen tercapai`} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
                  <FinancialAmount value={item.current_amount} variant="caption" style={{ color: colors.textPrimary }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <AppText variant="micro">dari</AppText>
                    <FinancialAmount value={item.target_amount} variant="micro" />
                  </View>
                </View>
              </Card>
            </PressableScale>
          );
        }}
        ListEmptyComponent={(
          <Card compact style={{ justifyContent: 'center' }}>
            {loadError ? (
              <DataLoadError onRetry={fetchSavings} />
            ) : (
              <EmptyState icon="target" title="Belum ada target" message="Mulai dari dana darurat atau tujuan yang paling penting." />
            )}
          </Card>
        )}
        ListFooterComponent={!loadError && completedItems.length ? (
          <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>Tercapai</AppText>
            <Card compact style={{ paddingVertical: 4 }}>
              {completedItems.map((item, index) => (
                <View key={item.id}>
                  {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 44 }} /> : null}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}, target tercapai`}
                    onPress={() => router.push({ pathname: '/savings/[id]', params: { id: item.id } })}
                    style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                  >
                    <AppIcon name="check-circle" size={18} color={colors.info} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <AppText variant="headline" numberOfLines={1}>{item.name}</AppText>
                      <AppText variant="micro">Target tercapai</AppText>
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
