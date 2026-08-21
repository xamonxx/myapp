import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FloatingActionButton } from '@/components/floating-action-button';
import type { Debt } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { formatDate, todayIso } from '@/utils/date';

export default function DebtsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const revision = useAppStore((state) => state.revision);
  const [type, setType] = useState<'DEBT' | 'RECEIVABLE'>('DEBT');
  const [items, setItems] = useState<Debt[]>([]);
  useFocusEffect(useCallback(() => { void revision; repository.listDebts(type).then(setItems); }, [repository, revision, type]));
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl * 2, gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}><AppText variant="micro" style={{ textTransform: 'uppercase' }}>{type === 'DEBT' ? 'Kewajiban aktif' : 'Aset kembali'}</AppText><FinancialAmount value={items.reduce((total, item) => total + item.remaining_amount, 0)} variant="financialHero" adjustsFontSizeToFit numberOfLines={1} /><AppText variant="subhead">{items.length} catatan sedang berjalan</AppText></View>
        <ChoiceChips items={[{ value: 'DEBT', label: 'Utang saya' }, { value: 'RECEIVABLE', label: 'Piutang saya' }]} value={type} onChange={setType} />
        {items.length ? items.map((item) => {
          const progress = Math.min(1, item.paid_amount / item.principal_amount);
          const overdue = Boolean(item.due_date && item.due_date < todayIso() && item.remaining_amount > 0);
          return (
            <Pressable key={item.id} onPress={() => router.push({ pathname: '/debt/[id]', params: { id: item.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}>
              <Card style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                  <View style={{ width: 44, height: 44, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: type === 'DEBT' ? colors.warningSoft : colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name={type === 'DEBT' ? 'arrow-up-right' : 'arrow-down-left'} size={22} color={type === 'DEBT' ? colors.warning : colors.income} /></View>
                  <View style={{ flex: 1, gap: 2 }}><AppText variant="headline">{item.person_name}</AppText><AppText variant="subhead" style={{ color: overdue ? colors.expense : colors.secondaryLabel }}>{overdue ? 'Terlambat · ' : ''}{formatDate(item.due_date)}</AppText></View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={colors.secondaryLabel} />
                </View>
                <View style={{ gap: spacing.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><AppText variant="caption">Sisa</AppText><FinancialAmount value={item.remaining_amount} variant="headline" /></View>
                  <View style={{ height: 5, borderRadius: radius.full, backgroundColor: colors.separator, overflow: 'hidden' }}><View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: type === 'DEBT' ? colors.warning : colors.income }} /></View>
                  <AppText variant="caption">{Math.round(progress * 100)}% sudah selesai</AppText>
                </View>
              </Card>
            </Pressable>
          );
        }) : <EmptyState icon="hand-coin-outline" title={type === 'DEBT' ? 'Tidak ada utang aktif' : 'Belum ada piutang'} message="Catat agar tenggat dan cicilan mudah dipantau." />}
      </ScrollView>
      <FloatingActionButton label="Tambah" onPress={() => router.push('/add-debt')} />
    </View>
  );
}
