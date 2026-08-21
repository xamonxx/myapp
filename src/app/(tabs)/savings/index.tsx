import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FloatingActionButton } from '@/components/floating-action-button';
import type { SavingsGoal } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { formatDate } from '@/utils/date';

export default function SavingsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const revision = useAppStore((state) => state.revision);
  const [items, setItems] = useState<SavingsGoal[]>([]);
  useFocusEffect(useCallback(() => { void revision; repository.listSavings().then(setItems); }, [repository, revision]));
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.md }}>
        <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}><AppText variant="micro" style={{ textTransform: 'uppercase' }}>Terkumpul di semua tujuan</AppText><FinancialAmount value={items.reduce((total, item) => total + item.current_amount, 0)} variant="financialHero" adjustsFontSizeToFit numberOfLines={1} /><AppText variant="subhead">{items.length} tujuan keuangan</AppText></View>
        {items.length ? items.map((item) => {
          const progress = Math.min(1, item.current_amount / item.target_amount);
          return (
            <Pressable key={item.id} onPress={() => router.push({ pathname: '/savings/[id]', params: { id: item.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}>
              <Card style={{ padding: spacing.lg, gap: spacing.lg }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={{ width: 46, height: 46, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.savingsSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name="target" size={24} color={colors.savings} /></View>
                  <View style={{ flex: 1, gap: 2 }}><AppText variant="headline">{item.name}</AppText><AppText variant="caption">Target {formatDate(item.deadline)}</AppText></View>
                  <AppText variant="headline" style={{ color: colors.savings }}>{Math.round(progress * 100)}%</AppText>
                </View>
                <View style={{ gap: spacing.sm }}>
                  <View style={{ height: 10, borderRadius: radius.full, backgroundColor: colors.savingsSoft, overflow: 'hidden' }}><View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.savings }} /></View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><FinancialAmount value={item.current_amount} variant="headline" /><AppText variant="subhead">{Math.round(progress * 100)}% tercapai</AppText></View>
                </View>
              </Card>
            </Pressable>
          );
        }) : <EmptyState icon="target" title="Belum ada target" message="Mulai dari dana darurat atau tujuan yang paling penting." />}
      </ScrollView>
      <FloatingActionButton label="Target" onPress={() => router.push('/add-savings')} />
    </View>
  );
}
