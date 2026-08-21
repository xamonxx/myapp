import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { FormField } from '@/components/form-field';
import { FinancialAmount } from '@/components/financial-amount';
import { MoneyInput } from '@/components/money-input';
import type { Account, Debt, DebtPayment } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';
import { formatDate, todayIso } from '@/utils/date';

export default function DebtDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [debt, setDebt] = useState<Debt | null>(null);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [saving, setSaving] = useState(false);
  useEffect(() => { Promise.all([repository.getDebt(id), repository.listDebtPayments(id), repository.listAccounts()]).then(([debtRow, paymentRows, accountRows]) => { setDebt(debtRow); setPayments(paymentRows); setAccounts(accountRows); setAccountId(accountRows[0]?.id ?? ''); }); }, [id, repository]);
  if (!debt) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  async function pay() {
    setSaving(true);
    try { await repository.payDebt({ debtId: id, accountId, amount: parseMoney(amount), date }); refresh(); router.back(); }
    catch (error) { Alert.alert('Pembayaran belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  }
  const progress = Math.min(1, debt.paid_amount / debt.principal_amount);
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}>
    <View style={{ gap: spacing.sm }}><AppText variant="caption">{debt.type === 'DEBT' ? 'UTANG KEPADA' : 'PIUTANG DARI'}</AppText><AppText variant="title">{debt.person_name}</AppText><FinancialAmount value={debt.remaining_amount} variant="financialHero" /><View style={{ height: 5, borderRadius: radius.full, backgroundColor: colors.separator, overflow: 'hidden' }}><View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: debt.type === 'DEBT' ? colors.warning : colors.income }} /></View><AppText variant="subhead">{Math.round(progress * 100)}% selesai · {formatDate(debt.due_date)}</AppText></View>
    {debt.remaining_amount > 0 ? <View style={{ gap: spacing.md }}><AppText variant="headline">Catat cicilan</AppText><MoneyInput value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} /><ChoiceChips items={accounts.map((account) => ({ value: account.id, label: account.name }))} value={accountId} onChange={setAccountId} /><FormField label="Tanggal" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" /><AppButton title={debt.type === 'DEBT' ? 'Bayar cicilan' : 'Terima pembayaran'} loading={saving} disabled={!accountId || parseMoney(amount) <= 0 || parseMoney(amount) > debt.remaining_amount} onPress={pay} /></View> : <Card><AppText variant="headline" style={{ color: colors.income }}>Lunas</AppText><AppText variant="subhead">Seluruh nominal sudah tercatat.</AppText></Card>}
    <View style={{ gap: spacing.sm }}><AppText variant="headline">Riwayat pembayaran</AppText>{payments.length ? <Card style={{ paddingVertical: spacing.xs }}>{payments.map((payment, index) => <View key={payment.id}>{index ? <View style={{ height: 1, backgroundColor: colors.separator }} /> : null}<View style={{ paddingVertical: spacing.md }}><FinancialAmount value={payment.amount} variant="headline" /><AppText variant="caption">{payment.account_name} · {formatDate(payment.payment_date)}</AppText></View></View>)}</Card> : <EmptyState icon="history" title="Belum ada cicilan" message="Setiap pembayaran akan tercatat lengkap di sini." />}</View>
  </ScrollView></KeyboardAvoidingView>;
}
