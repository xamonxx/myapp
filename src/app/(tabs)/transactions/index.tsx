import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { SectionList, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { FloatingActionButton } from '@/components/floating-action-button';
import { FunctionalGlass } from '@/components/functional-glass';
import { TransactionRow } from '@/components/transaction-row';
import type { TransactionItem } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing, type } from '@/theme';
import { formatDate, todayIso } from '@/utils/date';

function dateLabel(date: string) {
  const day = date.slice(0, 10);
  if (day === todayIso()) return 'Hari ini';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === yesterday.toISOString().slice(0, 10)) return 'Kemarin';
  return formatDate(day);
}

export default function TransactionsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const revision = useAppStore((state) => state.revision);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<TransactionItem[]>([]);
  const load = useCallback(() => { void revision; repository.listTransactions(search).then(setItems); }, [repository, search, revision]);
  useFocusEffect(load);
  const sections = useMemo(() => {
    const groups = new Map<string, TransactionItem[]>();
    items.forEach((item) => { const key = item.date.slice(0, 10); groups.set(key, [...(groups.get(key) ?? []), item]); });
    return [...groups].map(([date, data]) => ({ date, title: dateLabel(date), data }));
  }, [items]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        sections={sections}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.giant * 2 }}
        ListHeaderComponent={<FunctionalGlass strength="strong" style={{ minHeight: 50, marginBottom: spacing.xl }}><View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md }}><MaterialCommunityIcons name="magnify" size={21} color={colors.secondaryLabel} /><TextInput accessibilityLabel="Cari transaksi" placeholder="Cari transaksi" placeholderTextColor={colors.secondaryLabel} value={search} onChangeText={setSearch} returnKeyType="search" style={[type.body, { flex: 1 }]} />{search ? <MaterialCommunityIcons name="close-circle" size={19} color={colors.tertiaryLabel} onPress={() => setSearch('')} /> : null}</View></FunctionalGlass>}
        renderSectionHeader={({ section }) => <AppText variant="section" style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}>{section.title}</AppText>}
        renderItem={({ item, index, section }) => <View style={{ backgroundColor: colors.surface, paddingHorizontal: spacing.md, borderTopLeftRadius: index === 0 ? radius.lg : 0, borderTopRightRadius: index === 0 ? radius.lg : 0, borderBottomLeftRadius: index === section.data.length - 1 ? radius.lg : 0, borderBottomRightRadius: index === section.data.length - 1 ? radius.lg : 0, overflow: 'hidden' }}>{index ? <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 58 }} /> : null}<TransactionRow item={item} /></View>}
        SectionSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={<EmptyState icon="text-box-search-outline" title="Tidak ada transaksi" message="Ubah pencarian atau catat transaksi baru." />}
      />
      <FloatingActionButton label="Catat" onPress={() => router.push('/add-transaction')} />
    </View>
  );
}
