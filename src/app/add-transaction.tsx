import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { ChoiceChips } from '@/components/choice-chips';
import { FormField } from '@/components/form-field';
import { FinancialAmount } from '@/components/financial-amount';
import { MoneyInput } from '@/components/money-input';
import type { Account, Category, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';
import { todayIso } from '@/utils/date';

export default function AddTransactionScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { repository.listAccounts().then((rows) => { setAccounts(rows); setAccountId((current) => current || rows[0]?.id || ''); }); }, [repository]);
  useEffect(() => { repository.listCategories(type).then((rows) => { setCategories(rows); setCategoryId(rows[0]?.id || ''); }); }, [repository, type]);
  async function save() {
    setSaving(true);
    try {
      await repository.addTransaction({ accountId, categoryId, amount: parseMoney(amount), type, date, note });
      refresh();
      router.back();
    } catch (error) { Alert.alert('Transaksi belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}>
        <ChoiceChips items={[{ value: 'EXPENSE', label: 'Pengeluaran' }, { value: 'INCOME', label: 'Pemasukan' }]} value={type} onChange={setType} />
        <View style={{ gap: spacing.sm }}><AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Nominal</AppText><MoneyInput autoFocus value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} /></View>
        <View style={{ gap: spacing.sm }}><AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Kategori</AppText><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{categories.map((item) => <Pressable key={item.id} onPress={() => setCategoryId(item.id)} style={({ pressed }) => ({ paddingHorizontal: spacing.md, minHeight: 42, justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: categoryId === item.id ? item.color : colors.surface, borderWidth: categoryId === item.id ? 0 : 1, borderColor: colors.separator, opacity: pressed ? 0.7 : 1 })}><AppText variant="subhead" style={{ fontWeight: '600', color: categoryId === item.id ? colors.onAccent : colors.label }}>{item.name}</AppText></Pressable>)}</View></View>
        <View style={{ gap: spacing.sm }}><AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Rekening</AppText>{accounts.map((item) => <Pressable key={item.id} onPress={() => setAccountId(item.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: accountId === item.id ? colors.accentSoft : colors.surface, opacity: pressed ? 0.7 : 1 })}><View style={{ flex: 1 }}><AppText variant="headline">{item.name}</AppText><FinancialAmount value={item.balance} variant="headline" style={{ color: colors.secondaryLabel, fontSize: 13 }} /></View><View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: accountId === item.id ? colors.accent : colors.separator, padding: 3 }}>{accountId === item.id ? <View style={{ flex: 1, borderRadius: 6, backgroundColor: colors.accent }} /> : null}</View></Pressable>)}</View>
        <FormField label="Tanggal" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
        <FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Contoh: makan siang" />
        <AppButton title="Simpan transaksi" loading={saving} disabled={!accountId || !categoryId || parseMoney(amount) <= 0} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
