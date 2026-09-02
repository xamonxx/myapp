import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { EmptyState } from '@/components/empty-state';
import { FloatingActionButton } from '@/components/floating-action-button';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { PeriodPicker, periodLabel } from '@/components/period-picker';
import { PressableScale } from '@/components/pressable-scale';
import { SegmentedControl } from '@/components/segmented-control';
import { TransactionDetail } from '@/components/transaction-detail';
import { TransactionRow, transactionTitle } from '@/components/transaction-row';
import type { TransactionItem, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, font, radius, spacing, type } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { formatFullDate, isoDaysAgo, todayIso } from '@/utils/date';

type DayGroup = { date: string; title: string; items: TransactionItem[] };
type TypeFilter = TransactionType | 'ALL' | 'TRANSFER';

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'INCOME', label: 'Masuk' },
  { value: 'EXPENSE', label: 'Keluar' },
  { value: 'TRANSFER', label: 'Transfer' },
];

function dateLabel(date: string) {
  const day = date.slice(0, 10);
  if (day === todayIso()) return 'Hari ini';
  if (day === isoDaysAgo(1)) return 'Kemarin';
  return formatFullDate(day);
}

export default function TransactionsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [period, setPeriod] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [months, setMonths] = useState<string[]>([]);
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionItem | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    let active = true;
    void revision;
    setLoadError(false);
    repository.listTransactions({ search: deferredSearch, period, type: typeFilter })
      .then((rows) => { if (active) setItems(rows); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [repository, deferredSearch, period, typeFilter, revision]);
  useFocusEffect(load);

  useEffect(() => {
    let active = true;
    repository.listTransactionMonths()
      .then((rows) => { if (active) setMonths(rows); })
      .catch(() => { if (active) setMonths([]); });
    return () => { active = false; };
  }, [repository, revision]);

  const filtered = period !== null || typeFilter !== 'ALL' || search.trim().length > 0;

  // Dikelompokkan per hari lalu dirender sebagai satu kartu kaca per hari,
  // sehingga materialnya sama dengan seluruh aplikasi dan daftar tetap
  // tervirtualisasi.
  const groups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, TransactionItem[]>();
    items.forEach((item) => {
      const key = item.date.slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), item]);
    });
    return [...map].map(([date, data]) => ({ date, title: dateLabel(date), items: data }));
  }, [items]);

  return (
    <ScreenScaffold>
      <PageHeader eyebrow="Riwayat" title="Transaksi" subtitle="Cari dan periksa setiap arus masuk atau keluar." />

      <FlatList
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        data={groups}
        keyExtractor={(group: DayGroup) => group.date}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: spacing.lg }]}
        ListHeaderComponent={(
          <View>
            <View style={{ minHeight: 52, marginBottom: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.borderSubtle }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name={uiIcons.search} size={18} color={colors.accent} />
              </View>
              <TextInput
                accessibilityLabel="Cari transaksi"
                placeholder="Cari transaksi"
                placeholderTextColor={colors.secondaryLabel}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
                style={[type.body, { flex: 1, minHeight: 48, color: colors.label }]}
              />
              {search ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  scaleTo={0.85}
                  hitSlop={12}
                  onPress={() => setSearch('')}
                  style={{ width: 32, height: 32, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' }}
                >
                  <MaterialCommunityIcons name={uiIcons.clearField} size={19} color={colors.tertiaryLabel} />
                </PressableScale>
              ) : null}
            </View>
            </View>

            <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
              <SegmentedControl items={TYPE_FILTERS} value={typeFilter} onChange={setTypeFilter} label="Saring jenis transaksi" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <PeriodPicker value={period} onChange={setPeriod} available={months} />
                {filtered ? (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Hapus semua filter"
                    hitSlop={8}
                    onPress={() => { setPeriod(null); setTypeFilter('ALL'); setSearch(''); }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm }}
                  >
                    <AppText variant="subhead" style={{ color: colors.textSecondary, fontFamily: font.semibold }}>Reset</AppText>
                  </PressableScale>
                ) : null}
              </View>
            </View>
          </View>
        )}
        renderItem={({ item, index }: { item: DayGroup; index: number }) => (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="section">{item.title}</AppText>
            <Card style={{ paddingVertical: spacing.xs }}>
              {item.items.map((transaction, position) => (
                <View key={transaction.id}>
                  {position ? <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 58 }} /> : null}
                  <TransactionRow item={transaction} showDate={false} onPress={() => setSelectedTransaction(transaction)} />
                </View>
              ))}
            </Card>
          </View>
        )}
        ListEmptyComponent={(
          <Card style={{ justifyContent: 'center' }}>
            {loadError
              ? <DataLoadError onRetry={load} />
              : (
                <EmptyState
                  icon="text-box-search-outline"
                  title={filtered ? 'Tidak ada yang cocok' : 'Tidak ada transaksi'}
                  message={filtered
                    ? `Tidak ada catatan pada ${periodLabel(period).toLowerCase()} dengan filter ini.`
                    : 'Catat transaksi pertamamu dari tombol di bawah.'}
                />
              )}
          </Card>
        )}
      />

      <FloatingActionButton label="Catat" onPress={() => router.push('/add-transaction')} />

      <BottomSheet
        visible={selectedTransaction !== null}
        title="Detail transaksi"
        onClose={() => setSelectedTransaction(null)}
      >
        {selectedTransaction ? (
          <TransactionDetail item={selectedTransaction} title={transactionTitle(selectedTransaction)} />
        ) : null}
      </BottomSheet>
    </ScreenScaffold>
  );
}
