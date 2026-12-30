import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { AccountSelector } from '@/components/account-selector';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { deadlineTone, DetailHeroCard } from '@/components/detail-hero-card';
import { DateField } from '@/components/date-field';
import { EmptyState } from '@/components/empty-state';
import { FinancialAmount } from '@/components/financial-amount';
import { FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { MoneyInput, type AmountShortcut } from '@/components/money-input';
import { ScreenScaffold } from '@/components/screen-scaffold';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui';
import type { Account, Debt, DebtPayment } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError, showToast } from '@/stores/feedback-store';
import { spacing, useResolvedTheme } from '@/theme';
import { amountProblem, digitsOnly, formatCompactMoney, formatMoney, parseMoney } from '@/utils/currency';
import { formatDate, formatFullDate, formatTime, todayIso } from '@/utils/date';

export default function DebtDetailScreen() {
  const { colors } = useResolvedTheme();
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
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const loadSeqRef = useRef(0);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadDetail = useCallback(() => {
    const seq = (loadSeqRef.current += 1);
    setLoadState('loading');
    Promise.all([repository.getDebt(id), repository.listDebtPayments(id), repository.listAccounts()])
      .then(([debtRow, paymentRows, accountRows]) => {
        if (seq !== loadSeqRef.current) return;
        setDebt(debtRow);
        setPayments(paymentRows);
        setAccounts(accountRows);
        const suggestedAccount = debtRow?.type === 'DEBT'
          ? accountRows.find((account) => account.balance > 0)
          : accountRows[0];
        setAccountId(suggestedAccount?.id ?? accountRows[0]?.id ?? '');
        setLoadState('ready');
      })
      .catch(() => {
        if (seq === loadSeqRef.current) setLoadState('error');
      });
  }, [id, repository]);
  useEffect(loadDetail, [loadDetail]);

  async function pay() {
    if (savingRef.current) return;
    const paymentAmount = parseMoney(amount);
    const paymentAccount = accounts.find((account) => account.id === accountId);
    if (debt?.type === 'DEBT' && paymentAccount && paymentAccount.balance < paymentAmount) {
      const alternatives = accounts.filter((account) => account.balance >= paymentAmount && account.id !== paymentAccount.id);
      showError(
        'Saldo tidak mencukupi',
        alternatives.length
          ? `Saldo ${paymentAccount.name} hanya ${formatMoney(paymentAccount.balance)}. Pilih ${alternatives.map((account) => account.name).join(', ')} yang saldonya mencukupi.`
          : `Saldo ${paymentAccount.name} hanya ${formatMoney(paymentAccount.balance)}. Tidak ada rekening lain yang cukup untuk pembayaran ${formatMoney(paymentAmount)}.`,
        [{ text: 'Pilih rekening lain' }],
      );
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.payDebt({ debtId: id, accountId, amount: paymentAmount, date, note });
      refresh();
      showToast(`${formatMoney(paymentAmount)} dicatat lewat ${paymentAccount?.name ?? 'rekening terpilih'}.`);
      router.back();
    } catch (error) {
      showError('Pembayaran belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loadState === 'error') return <ScreenScaffold><View style={{ flex: 1, justifyContent: 'center' }}><DataLoadError onRetry={loadDetail} /></View></ScreenScaffold>;
  if (loadState === 'loading') return <LoadingSkeleton />;
  if (!debt) {
    return (
      <ScreenScaffold>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="alert-circle-outline" title="Catatan tidak ditemukan" message="Catatan mungkin sudah berubah. Kembali lalu muat ulang daftar." />
        </View>
      </ScreenScaffold>
    );
  }

  const progress = debt.principal_amount > 0 ? debt.paid_amount / debt.principal_amount : 0;
  const owed = debt.type === 'DEBT';
  const settled = debt.remaining_amount <= 0;
  const dueTone = deadlineTone(debt.due_date, todayIso());
  const entered = parseMoney(amount);

  // Pintasan nominal, supaya cicilan yang berulang tidak perlu diketik lagi.
  // "Sama seperti terakhir" hanya muncul kalau nominalnya masih muat di sisa,
  // dan tidak diduplikasi ketika kebetulan sama dengan pelunasan.
  const lastPayment = payments[0]?.amount ?? 0;
  const shortcuts: AmountShortcut[] = [{ label: 'LUNAS', value: debt.remaining_amount }];
  if (lastPayment > 0 && lastPayment < debt.remaining_amount) {
    shortcuts.push({ label: `Seperti terakhir · ${formatCompactMoney(lastPayment)}`, value: lastPayment });
  }
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const insufficientBalance = owed && !!selectedAccount && (selectedAccount.balance <= 0 || (entered > 0 && selectedAccount.balance < entered));
  const sufficientAccounts = owed
    ? accounts.filter((account) => account.balance > 0 && (entered <= 0 || account.balance >= entered))
    : accounts;

  const amountError = entered > 0
    ? amountProblem(entered, entered > debt.remaining_amount
      ? { max: debt.remaining_amount, reason: `Melebihi sisa. Maksimal ${formatMoney(debt.remaining_amount)}.` }
      : insufficientBalance && selectedAccount
        ? { max: selectedAccount.balance, reason: `Saldo ${selectedAccount.name} kurang ${formatMoney(entered - selectedAccount.balance)}.` }
        : undefined)
    : null;

  return (
    <FormScreen>
      <DetailHeroCard
        eyebrow={owed ? 'Utang kepada' : 'Piutang dari'}
        icon={owed ? 'hand-coin-outline' : 'hand-extended-outline'}
        title={debt.person_name}
        amountLabel={settled ? (owed ? 'Sudah lunas' : 'Sudah diterima penuh') : owed ? 'Sisa yang harus dibayar' : 'Sisa yang belum diterima'}
        amount={settled ? debt.principal_amount : debt.remaining_amount}
        amountTint={settled ? colors.income : owed ? colors.warning : colors.income}
        progress={progress}
        progressColor={owed ? colors.warning : colors.income}
        progressCaption={`${Math.round(progress * 100)} persen selesai`}
        badge={settled ? { label: 'LUNAS', tint: colors.income } : null}
        metrics={[
          { label: owed ? 'Terbayar' : 'Diterima', value: debt.paid_amount },
          { label: 'Nominal awal', value: debt.principal_amount },
          { label: 'Jatuh tempo', value: debt.due_date ? formatDate(debt.due_date) : 'Tidak ada', tint: dueTone },
        ]}
        note={debt.note}
      />

      {debt.remaining_amount > 0 ? (
        <View style={{ gap: spacing.md }}>
          <AppText variant="section">{owed ? 'Catat pembayaran' : 'Catat penerimaan'}</AppText>
          <MoneyInput
            label="Nominal"
            value={amount}
            onChangeText={(value) => setAmount(digitsOnly(value))}
            shortcuts={shortcuts}
            error={amountError}
            hint={`Sisa ${formatMoney(debt.remaining_amount)}`}
          />
          <View style={{ gap: spacing.sm }}>
            <AccountSelector label={owed ? 'Bayar dari rekening' : 'Terima ke rekening'} accounts={accounts} value={accountId} onChange={setAccountId} />
            {selectedAccount ? (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="caption">Saldo {selectedAccount.name}: <FinancialAmount value={selectedAccount.balance} variant="caption" /></AppText>
                {insufficientBalance ? (
                  <Alert variant="destructive" icon="alert-circle">
                    <AlertTitle>Saldo rekening kurang</AlertTitle>
                    <AlertDescription selectable>
                      {selectedAccount.balance <= 0
                        ? `Saldo ${selectedAccount.name} kosong dan tidak dapat digunakan untuk membayar utang.`
                        : `Saldo kurang ${formatMoney(entered - selectedAccount.balance)} untuk pembayaran ini.`}
                      {sufficientAccounts.length
                        ? ` Pilih ${sufficientAccounts.map((account) => account.name).join(', ')}.`
                        : ' Tidak ada rekening lain dengan saldo yang mencukupi.'}
                    </AlertDescription>
                  </Alert>
                ) : owed && entered > 0 ? (
                  <AppText variant="caption" style={{ color: colors.income }}>
                    Saldo mencukupi · sisa setelah pembayaran {formatMoney(selectedAccount.balance - entered)}.
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
          <DateField label="Tanggal" value={date} onChange={setDate} />
          <FormField
            label="Catatan opsional"
            value={note}
            onChangeText={setNote}
            placeholder={owed ? 'Contoh: cicilan kedua' : 'Contoh: pembayaran sebagian'}
            multiline
            style={{ minHeight: 92, textAlignVertical: 'top', paddingTop: spacing.md }}
          />
          <AppButton
            title={owed ? 'Bayar cicilan' : 'Terima pembayaran'}
            loading={saving}
            disabled={!accountId || entered <= 0 || entered > debt.remaining_amount || !date || insufficientBalance}
            onPress={pay}
          />
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <AppText variant="section">Riwayat pembayaran</AppText>
        {payments.length ? (
          <Card style={{ paddingVertical: spacing.xs }}>
            {payments.map((payment, index) => (
              <View key={payment.id}>
                {index ? <View style={{ height: 1, backgroundColor: colors.separator }} /> : null}
                <View style={{ paddingVertical: spacing.md, gap: 2 }}>
                  <FinancialAmount value={payment.amount} variant="headline" />
                  <AppText variant="caption">Rekening {payment.account_name}</AppText>
                  <AppText variant="caption">{formatFullDate(payment.payment_date)} · dicatat pukul {formatTime(payment.created_at)}</AppText>
                  {payment.note ? <AppText variant="caption" selectable>{payment.note}</AppText> : null}
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <Card><EmptyState icon="history" title="Belum ada cicilan" message="Setiap pembayaran akan tercatat lengkap di sini." /></Card>
        )}
      </View>
    </FormScreen>
  );
}
