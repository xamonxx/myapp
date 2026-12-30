import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, InteractionManager, Platform, TextInput, type TextStyle, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { EmptyState } from '@/components/empty-state';
import { FloatingActionButton } from '@/components/floating-action-button';
import { FieldSurface } from '@/components/form-field';
import { PeriodPicker, periodLabel } from '@/components/period-picker';
import { PressableScale } from '@/components/pressable-scale';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SegmentedControl } from '@/components/segmented-control';
import { TransactionDetail } from '@/components/transaction-detail';
import { TransactionRow, transactionTitle } from '@/components/transaction-row';
import type { TransactionItem, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { font, radius, spacing, type, useResolvedTheme } from '@/theme';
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

const webInputReset: TextStyle | null =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

function dateLabel(date: string) {
  const day = date.slice(0, 10);
  if (day === todayIso()) return 'Hari ini';
  if (day === isoDaysAgo(1)) return 'Kemarin';
  return formatFullDate(day);
}

const DayGroupCard = memo(function DayGroupCard({
  group,
  onSelect,
}: {
  group: DayGroup;
  onSelect: (item: TransactionItem) => void;
}) {
  const { palette } = useResolvedTheme();
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.7, paddingLeft: 2 }}>
        {group.title}
      </AppText>
      <Card compact style={{ paddingVertical: 4 }}>
        {group.items.map((transaction, position) => (
          <View key={transaction.id}>
            {position ? <View style={{ height: 1, backgroundColor: palette.borderSubtle, marginLeft: 48 }} /> : null}
            <TransactionRow item={transaction} showDate={false} onPress={() => onSelect(transaction)} />
          </View>
        ))}
      </Card>
    </View>
  );
});

export default function TransactionsScreen() {
  const { colors } = useResolvedTheme();
  const router = useRouter();
  const repository = useRepository();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const deferredSearch = useDeferredValue(search);
  const [period, setPeriod] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [months, setMonths] = useState<string[]>([]);
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionItem | null>(null);
  const [loadError, setLoadError] = useState(false);
  const loadedKeyRef = useRef<string | null>(null);

  const queryKey = `${revision}|${deferredSearch}|${period ?? ''}|${typeFilter}`;

  const fetchTransactions = useCallback(
    (isCancelled: () => boolean) => {
      setLoadError(false);
      repository.listTransactions({ search: deferredSearch, period, type: typeFilter })
        .then((rows) => {
          if (!isCancelled()) {
            loadedKeyRef.current = queryKey;
            setItems(rows);
          }
        })
        .catch(() => { if (!isCancelled()) setLoadError(true); });
    },
    [repository, deferredSearch, period, typeFilter, queryKey],
  );

  const load = useCallback(() => {
    if (loadedKeyRef.current === queryKey) return;
    let active = true;
    const isCancelled = () => !active;
    if (loadedKeyRef.current === null) {
      fetchTransactions(isCancelled);
      return () => { active = false; };
    }
    const task = InteractionManager.runAfterInteractions(() => {
      if (active) fetchTransactions(isCancelled);
    });
    return () => {
      active = false;
      task.cancel();
    };
  }, [fetchTransactions, queryKey]);
  useFocusEffect(load);

  useEffect(() => {
    let active = true;
    repository.listTransactionMonths()
      .then((rows) => { if (active) setMonths(rows); })
      .catch(() => { if (active) setMonths([]); });
    return () => { active = false; };
  }, [repository, revision]);

  const filtered = period !== null || typeFilter !== 'ALL' || search.trim().length > 0;

  const groups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, TransactionItem[]>();
    for (const item of items) {
      const key = item.date.slice(0, 10);
      const bucket = map.get(key);
      if (bucket) bucket.push(item);
      else map.set(key, [item]);
    }
    const result: DayGroup[] = [];
    for (const [date, data] of map) {
      result.push({ date, title: dateLabel(date), items: data });
    }
    return result;
  }, [items]);

  const keyExtractor = useCallback((group: DayGroup) => group.date, []);
  const renderDayGroup = useCallback(
    ({ item }: { item: DayGroup }) => <DayGroupCard group={item} onSelect={setSelectedTransaction} />,
    [],
  );

  return (
    <ScreenScaffold>
      <FlatList
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        data={loadError ? [] : groups}
        keyExtractor={keyExtractor}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: spacing.md }]}
        ListHeaderComponent={(
          <View style={{ gap: spacing.xs }}>
            <PageHeader embedded eyebrow="Riwayat" title="Transaksi" subtitle={`${items.length} catatan ditampilkan.`} />

            <FieldSurface focused={searchFocused}>
              <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm }}>
                <AppIcon name={uiIcons.search} size={16} color={searchFocused ? colors.accentPrimary : colors.textTertiary} />
                <TextInput
                  accessibilityLabel="Cari transaksi"
                  placeholder="Cari kategori, catatan, rekening…"
                  placeholderTextColor={colors.textTertiary}
                  selectionColor={colors.accentPrimary}
                  value={search}
                  onChangeText={setSearch}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  returnKeyType="search"
                  style={[type.body, webInputReset, { flex: 1, minWidth: 0, minHeight: 42, color: colors.textPrimary }]}
                />
                {search ? (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Hapus pencarian"
                    scaleTo={0.86}
                    hitSlop={10}
                    onPress={() => setSearch('')}
                    style={{ width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <AppIcon name={uiIcons.clearField} size={16} color={colors.textTertiary} />
                  </PressableScale>
                ) : null}
              </View>
            </FieldSurface>

            <SegmentedControl items={TYPE_FILTERS} value={typeFilter} onChange={setTypeFilter} label="Saring jenis transaksi" compact />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 2 }}>
              <PeriodPicker value={period} onChange={setPeriod} available={months} />
              {filtered ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="Hapus semua filter"
                  hitSlop={8}
                  onPress={() => { setPeriod(null); setTypeFilter('ALL'); setSearch(''); }}
                  style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.sm }}
                >
                  <AppText variant="caption" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Reset</AppText>
                </PressableScale>
              ) : null}
            </View>
          </View>
        )}
        renderItem={renderDayGroup}
        ListEmptyComponent={(
          <Card compact style={{ justifyContent: 'center' }}>
            {loadError ? (
              <DataLoadError onRetry={() => { loadedKeyRef.current = null; load(); }} />
            ) : (
              <EmptyState
                icon="file-search"
                title={filtered ? 'Tidak ada yang cocok' : 'Belum ada transaksi'}
                message={
                  filtered
                    ? `Tidak ada catatan pada ${periodLabel(period).toLowerCase()} dengan filter ini.`
                    : 'Catat transaksi pertamamu dari tombol Catat di bawah.'
                }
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
