import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { AccountSelector } from '@/components/account-selector';
import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CategorySheet } from '@/components/category-sheet';
import { ChoiceChips } from '@/components/choice-chips';
import { DateField } from '@/components/date-field';
import { FieldLabel, FIELD_LABEL_GAP, FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { MoneyInput } from '@/components/money-input';
import { PressableScale } from '@/components/pressable-scale';
import { RecipientSelector } from '@/components/recipient-selector';
import { SegmentedControl } from '@/components/segmented-control';
import { Badge } from '@/components/ui';
import type { Account, Category, SelectedRecipient, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError, showToast } from '@/stores/feedback-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { amountProblem, digitsOnly, formatMoney, parseMoney } from '@/utils/currency';
import { todayIso } from '@/utils/date';

type FormType = TransactionType | 'TRANSFER';

const CategoryChipsSection = memo(function CategoryChipsSection({
  categories,
  selectedId,
  onSelect,
  onAddNew,
}: {
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAddNew: () => void;
}) {
  const { colors } = useResolvedTheme();
  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel>Kategori</FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {categories.map((item) => {
          const selected = selectedId === item.id;
          return (
            <PressableScale
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onSelect(item.id)}
              scaleTo={0.95}
              accessibilityLabel={`${item.name}${selected ? ', dipilih' : ''}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: spacing.sm,
                minHeight: 38,
                borderRadius: radius.sm,
                borderCurve: 'continuous',
                backgroundColor: selected ? `${item.color}24` : colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: selected ? item.color : colors.borderSubtle,
              }}
            >
              <AppIcon name={item.icon} size={15} color={item.color} />
              <AppText variant="caption" style={{ fontFamily: font.semibold, color: colors.textPrimary }}>
                {item.name}
              </AppText>
            </PressableScale>
          );
        })}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Buat kategori baru"
          scaleTo={0.95}
          onPress={onAddNew}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: spacing.sm,
            minHeight: 38,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.accentPrimary,
          }}
        >
          <AppIcon name={uiIcons.plus} size={15} color={colors.accentPrimary} />
          <AppText variant="caption" style={{ fontFamily: font.semibold, color: colors.accentPrimary }}>
            Kategori baru
          </AppText>
        </PressableScale>
      </View>
    </View>
  );
});

export default function AddTransactionScreen() {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const { type: requestedType } = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<FormType>(() => {
    const requested = String(requestedType ?? '').toUpperCase();
    return requested === 'INCOME' || requested === 'TRANSFER' ? requested : 'EXPENSE';
  });
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [transferMode, setTransferMode] = useState<'OWN' | 'EXTERNAL'>('OWN');
  const [recipient, setRecipient] = useState<SelectedRecipient | null>(null);
  const [fee, setFee] = useState('');
  const savingRef = useRef(false);
  const categoryRequestSeq = useRef(0);
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const money = parseMoney(amount);
  const external = type === 'TRANSFER' && transferMode === 'EXTERNAL';
  const feeAmount = external ? parseMoney(fee) : 0;
  const totalDebit = money + feeAmount;
  const needsCategory = type !== 'TRANSFER' || external;

  useEffect(() => {
    repository.listAccounts()
      .then((rows) => {
        setAccounts(rows);
        const funded = rows.find((row) => row.balance > 0) ?? rows[0];
        const fallbackDest = rows.find((row) => row.id !== funded?.id) ?? rows[1];
        setAccountId((current) => current || funded?.id || '');
        setDestinationAccountId((current) => current || fallbackDest?.id || '');
      })
      .catch(() => showError('Rekening belum dimuat', 'Tutup halaman lalu coba lagi.'));
  }, [repository]);

  const loadCategories = useCallback(
    (transactionType: TransactionType, preferred?: string) => {
      const seq = (categoryRequestSeq.current += 1);
      repository.listCategories(transactionType)
        .then((rows) => {
          if (seq !== categoryRequestSeq.current) return;
          setCategories(rows);
          setCategoryId((current) =>
            preferred && rows.some((row) => row.id === preferred)
              ? preferred
              : rows.some((row) => row.id === current)
                ? current
                : rows[0]?.id || '',
          );
        })
        .catch(() => {
          if (seq === categoryRequestSeq.current) {
            showError('Kategori belum dimuat', 'Tutup halaman lalu coba lagi.');
          }
        });
    },
    [repository],
  );

  useEffect(() => {
    if (type !== 'TRANSFER' || external) loadCategories(type === 'INCOME' ? 'INCOME' : 'EXPENSE');
  }, [loadCategories, type, external]);

  useEffect(() => {
    if (type === 'TRANSFER' && destinationAccountId === accountId) {
      setDestinationAccountId(accounts.find((item) => item.id !== accountId)?.id ?? '');
    }
  }, [accountId, accounts, destinationAccountId, type]);

  const selectedAccount = useMemo(() => accounts.find((item) => item.id === accountId), [accountId, accounts]);
  const selectedDestination = useMemo(() => accounts.find((item) => item.id === destinationAccountId), [accounts, destinationAccountId]);
  const debitsAccount = type === 'TRANSFER' || type === 'EXPENSE';
  const insufficient = Boolean(debitsAccount && selectedAccount && totalDebit > selectedAccount.balance);

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (external) {
        if (!recipient) throw new Error('Pilih penerima transfer.');
        await repository.recordExternalTransfer({ sourceAccountId: accountId, recipient, categoryId, amount: money, fee: feeAmount, date, note });
      } else if (type === 'TRANSFER') {
        await repository.transfer({ sourceAccountId: accountId, destinationAccountId, amount: money, date, note });
      } else {
        await repository.addTransaction({ accountId, categoryId, amount: money, type, date, note });
      }
      refresh();
      showToast(
        external
          ? `Transfer ke ${recipient?.account_holder} tercatat. Saldo ${selectedAccount?.name} berkurang ${formatMoney(totalDebit)}.`
          : type === 'TRANSFER'
            ? `${formatMoney(money)} dipindahkan ke ${selectedDestination?.name}. Saldo Utama tetap.`
            : `${formatMoney(money)} tercatat. Saldo ${selectedAccount?.name} diperbarui.`,
      );
      router.back();
    } catch (error) {
      showError('Belum dapat disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const handleAmountChange = useCallback((value: string) => setAmount(digitsOnly(value)), []);
  const handleFeeChange = useCallback((value: string) => setFee(digitsOnly(value)), []);
  const handleOpenCategorySheet = useCallback(() => setSheetOpen(true), []);

  const amountError =
    money > 0
      ? amountProblem(
          totalDebit,
          insufficient && selectedAccount
            ? { max: selectedAccount.balance, reason: `Saldo ${selectedAccount.name} kurang ${formatMoney(totalDebit - selectedAccount.balance)} untuk transaksi ini.` }
            : undefined,
        )
      : null;

  const mandatoryComplete = Boolean(
    accountId &&
      money > 0 &&
      date &&
      (external ? recipient && categoryId : type === 'TRANSFER' ? destinationAccountId && destinationAccountId !== accountId : categoryId),
  );

  return (
    <FormScreen
      footer={
        <AppButton
          title={type === 'TRANSFER' ? 'Catat transfer' : 'Simpan transaksi'}
          icon="check"
          loading={saving}
          disabled={!mandatoryComplete || insufficient || Boolean(amountError)}
          onPress={save}
        />
      }
    >
      <ChoiceChips
        items={[
          { value: 'EXPENSE', label: 'Pengeluaran' },
          { value: 'INCOME', label: 'Pemasukan' },
          { value: 'TRANSFER', label: 'Transfer' },
        ]}
        value={type}
        onChange={setType}
      />

      {type === 'TRANSFER' ? (
        <SegmentedControl
          items={[
            { value: 'OWN', label: 'Rekening sendiri' },
            { value: 'EXTERNAL', label: 'Penerima lain' },
          ]}
          value={transferMode}
          onChange={setTransferMode}
          label="Tujuan transfer"
          compact
        />
      ) : null}

      <MoneyInput
        label="Nominal"
        autoFocus={process.env.EXPO_OS === 'ios'}
        value={amount}
        onChangeText={handleAmountChange}
        error={amountError}
      />

      {needsCategory ? (
        <CategoryChipsSection
          categories={categories}
          selectedId={categoryId}
          onSelect={setCategoryId}
          onAddNew={handleOpenCategorySheet}
        />
      ) : null}

      <AccountSelector label={type === 'INCOME' ? 'Rekening tujuan' : 'Rekening sumber'} accounts={accounts} value={accountId} onChange={setAccountId} />
      {type === 'TRANSFER' && !external ? (
        <AccountSelector label="Rekening tujuan" accounts={accounts} value={destinationAccountId} exclude={accountId} onChange={setDestinationAccountId} />
      ) : null}
      {external ? (
        <View style={{ gap: spacing.sm }}>
          <RecipientSelector value={recipient} onChange={setRecipient} />
          <MoneyInput label="Biaya admin (opsional)" value={fee} onChangeText={handleFeeChange} />
        </View>
      ) : null}

      <Card compact variant="flat" style={{ gap: 6, backgroundColor: insufficient ? colors.negativeSoft : colors.surfaceSecondary, borderColor: insufficient ? 'rgba(239, 68, 68, 0.28)' : colors.borderSubtle }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <AppText variant="micro" style={{ letterSpacing: 0.6 }}>DAMPAK SETELAH DISIMPAN</AppText>
          <Badge variant={insufficient ? 'destructive' : 'secondary'}>
            {insufficient ? 'Saldo kurang' : 'Siap dicatat'}
          </Badge>
        </View>
        <AppText variant="caption" style={{ color: colors.textPrimary }}>
          {external
            ? `${selectedAccount?.name ?? 'Rekening sumber'} ke ${recipient?.bank_name ?? 'bank tujuan'} atas nama ${recipient?.account_holder ?? 'penerima'}. Total saldo berkurang ${formatMoney(totalDebit)}, termasuk biaya admin ${formatMoney(feeAmount)}.`
            : type === 'TRANSFER'
              ? `${selectedAccount?.name ?? 'Rekening asal'} berkurang dan ${selectedDestination?.name ?? 'rekening tujuan'} bertambah dengan nominal sama. Saldo Utama tetap.`
              : type === 'EXPENSE'
                ? `Saldo ${selectedAccount?.name ?? 'rekening terpilih'} berkurang Rp ${money.toLocaleString('id-ID')}.`
                : `Saldo ${selectedAccount?.name ?? 'rekening tujuan'} bertambah Rp ${money.toLocaleString('id-ID')}.`}
        </AppText>
        {insufficient ? (
          <AppText variant="micro" style={{ color: colors.expense }}>
            Saldo tersedia hanya Rp {selectedAccount?.balance.toLocaleString('id-ID')}. Pilih rekening lain yang mencukupi.
          </AppText>
        ) : null}
      </Card>

      <DateField label="Tanggal" value={date} onChange={setDate} />
      <FormField label="Catatan opsional" clearable value={note} onChangeText={setNote} placeholder={type === 'TRANSFER' ? 'Contoh: dana belanja bulanan' : 'Contoh: makan siang'} />

      {needsCategory ? (
        <CategorySheet
          visible={sheetOpen}
          transactionType={type === 'INCOME' ? 'INCOME' : 'EXPENSE'}
          onClose={() => setSheetOpen(false)}
          onCreated={(created) => {
            setSheetOpen(false);
            loadCategories(type === 'INCOME' ? 'INCOME' : 'EXPENSE', created);
          }}
        />
      ) : null}
    </FormScreen>
  );
}
