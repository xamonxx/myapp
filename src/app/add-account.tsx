import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { ChoiceChips } from '@/components/choice-chips';
import { FieldLabel, FIELD_LABEL_GAP, FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { MoneyInput } from '@/components/money-input';
import type { AccountType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function AddAccountScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('BANK');
  const [balance, setBalance] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.addAccount({ name, type, openingBalance: parseMoney(balance) });
      refresh();
      router.back();
    } catch (error) {
      showError('Rekening belum ditambahkan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <FormScreen
      footer={<AppButton title="Tambah rekening" loading={saving} disabled={!name.trim()} onPress={save} />}
    >
      <FormField label="Nama rekening" value={name} onChangeText={setName} placeholder="Contoh: BRI, OVO, Jago" autoCapitalize="words" maxLength={40} />
      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Jenis rekening</FieldLabel>
        <ChoiceChips
          items={[
            { value: 'BANK', label: 'Bank' },
            { value: 'EWALLET', label: 'E-wallet' },
            { value: 'CASH', label: 'Tunai' },
            { value: 'OTHER', label: 'Lainnya' },
          ]}
          value={type}
          onChange={setType}
        />
      </View>
      <MoneyInput label="Saldo saat ini" value={balance} onChangeText={(value) => setBalance(digitsOnly(value))} />
      <AppText variant="caption">Saldo ini menjadi saldo awal rekening dan ikut dihitung ke Saldo Utama.</AppText>
    </FormScreen>
  );
}
