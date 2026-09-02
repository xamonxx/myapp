import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { AccountSelector } from '@/components/account-selector';
import { AppButton } from '@/components/app-button';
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
import type { Account, Category, SelectedRecipient, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError, showToast } from '@/stores/feedback-store';
import { colors, radius, spacing } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { amountProblem, digitsOnly, formatMoney, parseMoney } from '@/utils/currency';
import { todayIso } from '@/utils/date';

type FormType = TransactionType | 'TRANSFER';

export default function AddTransactionScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  // Dibuka dari pintasan Ringkasan, jenisnya sudah ditentukan lewat parameter rute.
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
        setAccountId((current) => current || rows[0]?.id || '');
        setDestinationAccountId((current) => current || rows[1]?.id || '');
      })
      .catch(() => showError('Rekening belum dimuat', 'Tutup halaman lalu coba lagi.'));
  }, [repository]);

  const loadCategories = useCallback((transactionType: TransactionType, preferred?: string) => {
    repository.listCategories(transactionType)
      .then((rows) => {
        setCategories(rows);
        setCategoryId((current) => (preferred && rows.some((row) => row.id === preferred) ? preferred : rows.some((row) => row.id === current) ? current : rows[0]?.id || ''));
      })
      .catch(() => showError('Kategori belum dimuat', 'Tutup halaman lalu coba lagi.'));
  }, [repository]);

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
  // Semua uang yang meninggalkan rekening dijaga sama: pengeluaran dan transfer.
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
      showToast(external
        ? `Transfer ke ${recipient?.account_holder} tercatat. Saldo ${selectedAccount?.name} berkurang ${formatMoney(totalDebit)}.`
        : type === 'TRANSFER'
        ? `${formatMoney(money)} dipindahkan ke ${selectedDestination?.name}. Saldo Utama tetap.`
        : `${formatMoney(money)} tercatat. Saldo ${selectedAccount?.name} diperbarui.`);
      router.back();
    } catch (error) {
      showError('Belum dapat disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const amountError = money > 0
    ? amountProblem(totalDebit, insufficient && selectedAccount
      ? { max: selectedAccount.balance, reason: `Saldo ${selectedAccount.name} kurang ${formatMoney(totalDebit - selectedAccount.balance)} untuk transaksi ini.` }
      : undefined)
    : null;

  const mandatoryComplete = Boolean(accountId && money > 0 && date && (external ? recipient && categoryId : type === 'TRANSFER' ? destinationAccountId && destinationAccountId !== accountId : categoryId));

  return (
    <FormScreen
      footer={<AppButton title={type === 'TRANSFER' ? 'Catat transfer' : 'Simpan transaksi'} loading={saving} disabled={!mandatoryComplete || insufficient || Boolean(amountError)} onPress={save} />}
    >
      <ChoiceChips items={[{ value: 'EXPENSE', label: 'Pengeluaran' }, { value: 'INCOME', label: 'Pemasukan' }, { value: 'TRANSFER', label: 'Transfer' }]} value={type} onChange={setType} />

      {type === 'TRANSFER' ? <SegmentedControl items={[{ value: 'OWN', label: 'Rekening sendiri' }, { value: 'EXTERNAL', label: 'Penerima lain' }]} value={transferMode} onChange={setTransferMode} label="Tujuan transfer" /> : null}

      <MoneyInput
        label="Nominal"
        autoFocus={process.env.EXPO_OS === 'ios'}
        value={amount}
        onChangeText={(value) => setAmount(digitsOnly(value))}
        error={amountError}
      />

      {needsCategory ? (
        <View style={{ gap: FIELD_LABEL_GAP }}>
          <FieldLabel>Kategori</FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {categories.map((item) => {
              const selected = categoryId === item.id;
              return (
                <PressableScale key={item.id} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => setCategoryId(item.id)} scaleTo={0.95}
                  accessibilityLabel={`${item.name}${selected ? ', dipilih' : ''}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 44, borderRadius: radius.md, backgroundColor: selected ? `${item.color}22` : colors.surfacePrimary, borderWidth: 1, borderColor: selected ? item.color : colors.separator }}>
                  <MaterialCommunityIcons name={item.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={16} color={item.color} />
                  <AppText variant="subhead" style={{ fontFamily: 'Geist_600SemiBold', color: colors.label }}>{item.name}</AppText>
                </PressableScale>
              );
            })}
            <PressableScale accessibilityRole="button" accessibilityLabel="Buat kategori baru" scaleTo={0.95} onPress={() => setSheetOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent }}>
              <MaterialCommunityIcons name={uiIcons.plus} size={16} color={colors.accent} />
              <AppText variant="subhead" style={{ fontFamily: 'Geist_600SemiBold', color: colors.accent }}>Kategori baru</AppText>
            </PressableScale>
          </View>
        </View>
      ) : null}

      <AccountSelector label={type === 'INCOME' ? 'Rekening tujuan' : 'Rekening sumber'} accounts={accounts} value={accountId} onChange={setAccountId} />
      {type === 'TRANSFER' && !external ? <AccountSelector label="Rekening tujuan" accounts={accounts} value={destinationAccountId} exclude={accountId} onChange={setDestinationAccountId} /> : null}
      {external ? (
        <>
          <RecipientSelector value={recipient} onChange={setRecipient} />
          <MoneyInput label="Biaya admin (opsional)" value={fee} onChangeText={(value) => setFee(digitsOnly(value))} />
        </>
      ) : null}

      <Card variant="flat" style={{ gap: spacing.xs, backgroundColor: insufficient ? colors.negativeSoft : colors.surfaceSecondary }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <AppText variant="caption">DAMPAK SETELAH DISIMPAN</AppText>
          <AppText variant="caption" style={{ color: insufficient ? colors.expense : colors.accent }}>{insufficient ? 'SALDO KURANG' : 'SIAP DICATAT'}</AppText>
        </View>
        <AppText variant="subhead">
          {external
            ? `${selectedAccount?.name ?? 'Rekening sumber'} ke ${recipient?.bank_name ?? 'bank tujuan'} atas nama ${recipient?.account_holder ?? 'penerima'}. Total saldo berkurang ${formatMoney(totalDebit)}, termasuk biaya admin ${formatMoney(feeAmount)}.`
            : type === 'TRANSFER'
            ? `${selectedAccount?.name ?? 'Rekening asal'} berkurang dan ${selectedDestination?.name ?? 'rekening tujuan'} bertambah dengan nominal sama. Saldo Utama tetap.`
            : type === 'EXPENSE'
              ? `Saldo ${selectedAccount?.name ?? 'rekening terpilih'} berkurang Rp ${money.toLocaleString('id-ID')}.`
              : `Saldo ${selectedAccount?.name ?? 'rekening tujuan'} bertambah Rp ${money.toLocaleString('id-ID')}.`}
        </AppText>
        {insufficient ? <AppText variant="caption" style={{ color: colors.expense }}>Saldo tersedia hanya Rp {selectedAccount?.balance.toLocaleString('id-ID')}. Pilih rekening lain yang mencukupi.</AppText> : null}
      </Card>

      <DateField label="Tanggal" value={date} onChange={setDate} />
      <FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder={type === 'TRANSFER' ? 'Contoh: dana belanja bulanan' : 'Contoh: makan siang'} />

      {needsCategory ? (
        <CategorySheet visible={sheetOpen} transactionType={type === 'INCOME' ? 'INCOME' : 'EXPENSE'} onClose={() => setSheetOpen(false)} onCreated={(created) => { setSheetOpen(false); loadCategories(type === 'INCOME' ? 'INCOME' : 'EXPENSE', created); }} />
      ) : null}
    </FormScreen>
  );
}
