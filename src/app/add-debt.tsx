import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AppButton } from '@/components/app-button';
import { ChoiceChips } from '@/components/choice-chips';
import { DateField } from '@/components/date-field';
import { FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { MoneyInput } from '@/components/money-input';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function AddDebtScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [type, setType] = useState<'DEBT' | 'RECEIVABLE'>('DEBT');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.addDebt({ personName, type, amount: parseMoney(amount), dueDate, note });
      refresh();
      router.back();
    } catch (error) {
      showError('Catatan belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <FormScreen
      footer={<AppButton title="Simpan catatan" loading={saving} disabled={!personName.trim() || parseMoney(amount) <= 0} onPress={save} />}
    >
      <ChoiceChips
        items={[{ value: 'DEBT', label: 'Saya berutang' }, { value: 'RECEIVABLE', label: 'Piutang saya' }]}
        value={type}
        onChange={setType}
      />

      <FormField
        autoFocus={process.env.EXPO_OS === 'ios'}
        label={type === 'DEBT' ? 'Berutang kepada' : 'Piutang dari'}
        value={personName}
        onChangeText={setPersonName}
        placeholder="Nama orang"
        autoCapitalize="words"
        maxLength={80}
      />

      <MoneyInput label="Nominal awal" value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} />

      <DateField label="Jatuh tempo opsional" value={dueDate} onChange={setDueDate} optional />
      <FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Konteks kesepakatan" />
    </FormScreen>
  );
}
