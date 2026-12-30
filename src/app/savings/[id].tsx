import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { AccountSelector } from '@/components/account-selector';
import { ChoiceChips } from '@/components/choice-chips';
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
import type { Account, SavingsGoal } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { spacing, useResolvedTheme } from '@/theme';
import { amountProblem, digitsOnly, formatCompactMoney, formatMoney, parseMoney } from '@/utils/currency';
import { formatDate, todayIso } from '@/utils/date';

export default function SavingsDetailScreen() {
  const { colors } = useResolvedTheme();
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
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const loadSeqRef = useRef(0);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadDetail = useCallback(() => {
    const seq = (loadSeqRef.current += 1);
    setLoadState('loading');
    Promise.all([repository.getSavings(id), repository.listAccounts()])
      .then(([goalRow, accountRows]) => {
        if (seq !== loadSeqRef.current) return;
        setGoal(goalRow);
        setAccounts(accountRows);
        const preferred = accountRows.find((account) => account.balance > 0) ?? accountRows[0];
        setAccountId(preferred?.id ?? '');
        setLoadState('ready');
      })
      .catch(() => {
        if (seq === loadSeqRef.current) setLoadState('error');
      });
  }, [id, repository]);
  useEffect(loadDetail, [loadDetail]);

  async function save() {
    if (savingRef.current) return;
    const contributionAmount = parseMoney(amount);
    const contributionAccount = accounts.find((account) => account.id === accountId);
    if (type === 'DEPOSIT' && contributionAccount && contributionAccount.balance < contributionAmount) {
      const alternatives = accounts.filter((account) => account.id !== contributionAccount.id && account.balance >= contributionAmount);
      showError(
        'Saldo tidak mencukupi',
        alternatives.length
          ? `Saldo ${contributionAccount.name} hanya ${formatMoney(contributionAccount.balance)}. Pilih ${alternatives.map((account) => account.name).join(', ')} yang saldonya mencukupi.`
          : `Saldo ${contributionAccount.name} hanya ${formatMoney(contributionAccount.balance)}. Tidak ada rekening lain yang cukup untuk alokasi ${formatMoney(contributionAmount)}.`,
      );
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.contributeSavings({ goalId: id, accountId, amount: contributionAmount, type, date, note });
      refresh();
      router.back();
    } catch (error) {
      showError('Perubahan belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loadState === 'error') return <ScreenScaffold><View style={{ flex: 1, justifyContent: 'center' }}><DataLoadError onRetry={loadDetail} /></View></ScreenScaffold>;
  if (loadState === 'loading') return <LoadingSkeleton />;
  if (!goal) {
    return (
      <ScreenScaffold>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="alert-circle-outline" title="Target tidak ditemukan" message="Target mungkin sudah berubah. Kembali lalu muat ulang daftar." />
        </View>
      </ScreenScaffold>
    );
  }

  const progress = goal.target_amount > 0 ? goal.current_amount / goal.target_amount : 0;
  const entered = parseMoney(amount);
  const depositing = type === 'DEPOSIT';
  const shortfall = goal.target_amount - goal.current_amount;
  const reached = shortfall <= 0;
  const selectedAccount = accounts.find((account) => account.id === accountId);

  // Menambah dana menawarkan sisa menuju target, dan seluruh saldo rekening bila
  // saldonya justru lebih kecil dari sisa itu. Menarik dana menawarkan pengosongan.
  const shortcuts: AmountShortcut[] = [];
  if (depositing) {
    if (shortfall > 0) shortcuts.push({ label: `Genapkan · ${formatCompactMoney(shortfall)}`, value: shortfall });
    if (selectedAccount && selectedAccount.balance > 0 && (shortfall <= 0 || selectedAccount.balance < shortfall)) {
      shortcuts.push({ label: `Semua saldo ${selectedAccount.name}`, value: selectedAccount.balance });
    }
  } else if (goal.current_amount > 0) {
    shortcuts.push({ label: 'Tarik semua', value: goal.current_amount });
  }
  const insufficientBalance = depositing && !!selectedAccount && entered > 0 && selectedAccount.balance < entered;
  const sufficientAccounts = insufficientBalance
    ? accounts.filter((account) => account.id !== selectedAccount.id && account.balance >= entered)
    : [];

  const amountError = entered > 0
    ? amountProblem(entered, !depositing && entered > goal.current_amount
      ? { max: goal.current_amount, reason: `Melebihi dana terkumpul. Maksimal ${formatMoney(goal.current_amount)}.` }
      : insufficientBalance && selectedAccount
        ? { max: selectedAccount.balance, reason: `Saldo ${selectedAccount.name} kurang ${formatMoney(entered - selectedAccount.balance)}.` }
        : undefined)
    : null;

  return (
    <FormScreen>
      <DetailHeroCard
        eyebrow="Target tabungan"
        icon="piggy-bank-outline"
        title={goal.name}
        amountLabel="Dana terkumpul"
        amount={goal.current_amount}
        amountTint={colors.savings}
        progress={progress}
        progressColor={colors.savings}
        progressTrack={colors.savingsSoft}
        progressCaption={`${Math.round(progress * 100)} persen tercapai`}
        badge={reached ? { label: 'TERCAPAI', tint: colors.savings } : null}
        metrics={[
          { label: 'Target', value: goal.target_amount },
          { label: reached ? 'Kelebihan' : 'Kurang lagi', value: Math.abs(shortfall), tint: reached ? colors.income : colors.savings },
          { label: 'Tenggat', value: goal.deadline ? formatDate(goal.deadline) : 'Tidak ada', tint: deadlineTone(goal.deadline, todayIso()) },
        ]}
        note={goal.note}
      />

      <View style={{ gap: spacing.md }}>
        <ChoiceChips
          items={[{ value: 'DEPOSIT', label: 'Tambah dana' }, { value: 'WITHDRAWAL', label: 'Tarik dana' }]}
          value={type}
          onChange={setType}
        />
        <MoneyInput
          label={depositing ? 'Nominal yang ditambahkan' : 'Nominal yang ditarik'}
          value={amount}
          onChangeText={(value) => setAmount(digitsOnly(value))}
          shortcuts={shortcuts}
          error={amountError}
          hint={depositing ? undefined : `Terkumpul ${formatMoney(goal.current_amount)}`}
        />
        <View style={{ gap: spacing.sm }}>
          <AccountSelector label={depositing ? 'Sumber dana' : 'Rekening tujuan'} accounts={accounts} value={accountId} onChange={setAccountId} />
          {selectedAccount ? (
            <View style={{ gap: spacing.xs }}>
              <AppText variant="caption">Saldo {selectedAccount.name}: <FinancialAmount value={selectedAccount.balance} variant="caption" /></AppText>
              {insufficientBalance ? (
                <Alert variant="destructive" icon="alert-circle">
                  <AlertTitle>Saldo rekening kurang</AlertTitle>
                  <AlertDescription selectable>
                    Saldo kurang {formatMoney(entered - selectedAccount.balance)} untuk alokasi ini.
                    {sufficientAccounts.length ? ` Pilih ${sufficientAccounts.map((account) => account.name).join(', ')}.` : ' Tidak ada rekening lain dengan saldo yang mencukupi.'}
                  </AlertDescription>
                </Alert>
              ) : depositing && entered > 0 ? (
                <AppText variant="caption" style={{ color: colors.income }}>
                  Saldo mencukupi · sisa rekening {formatMoney(selectedAccount.balance - entered)}.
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
          placeholder={depositing ? 'Contoh: alokasi gaji Agustus' : 'Contoh: dipakai untuk kebutuhan mendesak'}
          multiline
          style={{ minHeight: 92, textAlignVertical: 'top', paddingTop: spacing.md }}
        />
        <AppText variant="caption">
          {depositing
            ? 'Dana dipindahkan dari rekening ke alokasi tabungan. Bukan pengeluaran konsumtif.'
            : 'Dana kembali tersedia di rekening.'}
        </AppText>
        <AppButton
          title={depositing ? 'Tambahkan dana' : 'Tarik dana'}
          loading={saving}
          disabled={!accountId || entered <= 0 || (!depositing && entered > goal.current_amount) || !date || insufficientBalance}
          onPress={save}
        />
      </View>
    </FormScreen>
  );
}
