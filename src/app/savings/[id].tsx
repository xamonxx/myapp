import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { ChoiceChips } from '@/components/choice-chips';
import { FormField } from '@/components/form-field';
import { FinancialAmount } from '@/components/financial-amount';
import { MoneyInput } from '@/components/money-input';
import type { Account, SavingsGoal } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';
import { formatDate, todayIso } from '@/utils/date';

export default function SavingsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [goal, setGoal] = useState<SavingsGoal | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [saving, setSaving] = useState(false);
  useEffect(() => { Promise.all([repository.getSavings(id), repository.listAccounts()]).then(([goalRow, accountRows]) => { setGoal(goalRow); setAccounts(accountRows); setAccountId(accountRows[0]?.id ?? ''); }); }, [id, repository]);
  if (!goal) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  async function save() {
    setSaving(true);
    try { await repository.contributeSavings({ goalId: id, accountId, amount: parseMoney(amount), type, date }); refresh(); router.back(); }
    catch (error) { Alert.alert('Perubahan belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  }
  const progress = Math.min(1, goal.current_amount / goal.target_amount);
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}>
    <View style={{ gap: spacing.sm }}><AppText variant="caption">TARGET TABUNGAN</AppText><AppText variant="title">{goal.name}</AppText><FinancialAmount value={goal.current_amount} variant="financialHero" style={{ color: colors.savings }} /><View style={{ height: 5, borderRadius: radius.full, backgroundColor: colors.savingsSoft, overflow: 'hidden' }}><View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.savings }} /></View><AppText variant="subhead">{Math.round(progress * 100)}% tercapai · {formatDate(goal.deadline)}</AppText></View>
    <View style={{ gap: spacing.md }}><ChoiceChips items={[{ value: 'DEPOSIT', label: 'Tambah dana' }, { value: 'WITHDRAWAL', label: 'Tarik dana' }]} value={type} onChange={setType} /><MoneyInput value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} /><ChoiceChips items={accounts.map((account) => ({ value: account.id, label: account.name }))} value={accountId} onChange={setAccountId} /><FormField label="Tanggal" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" /><AppText variant="caption">{type === 'DEPOSIT' ? 'Dana dipindahkan dari rekening ke alokasi tabungan. Bukan pengeluaran konsumtif.' : 'Dana kembali tersedia di rekening.'}</AppText><AppButton title={type === 'DEPOSIT' ? 'Tambahkan dana' : 'Tarik dana'} loading={saving} disabled={!accountId || parseMoney(amount) <= 0 || (type === 'WITHDRAWAL' && parseMoney(amount) > goal.current_amount)} onPress={save} /></View>
  </ScrollView></KeyboardAvoidingView>;
}
