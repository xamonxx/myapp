import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AppButton } from '@/components/app-button';
import { DateField } from '@/components/date-field';
import { FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { MoneyInput } from '@/components/money-input';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function AddSavingsScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.addSavingsGoal({ name, targetAmount: parseMoney(amount), deadline, note });
      refresh();
      router.back();
    } catch (error) {
      showError('Target belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <FormScreen
      footer={<AppButton title="Buat target" loading={saving} disabled={!name.trim() || parseMoney(amount) <= 0} onPress={save} />}
    >
      <FormField
        autoFocus={process.env.EXPO_OS === 'ios'}
        label="Nama target"
        value={name}
        onChangeText={setName}
        placeholder="Dana Darurat"
        autoCapitalize="words"
        maxLength={60}
      />

      <MoneyInput label="Jumlah target" value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} />

      <DateField label="Tenggat opsional" value={deadline} onChange={setDeadline} optional />
      <FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Mengapa target ini penting?" />
    </FormScreen>
  );
}
