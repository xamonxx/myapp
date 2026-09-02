import { router } from 'expo-router';
import { useState } from 'react';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { savePin } from '@/security/pin-service';
import { showError } from '@/stores/feedback-store';
import { colors } from '@/theme';
import { digitsOnly } from '@/utils/currency';

export default function PinSetupScreen() {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);

  const mismatch = confirmation.length >= 4 && pin !== confirmation;

  async function save() {
    if (pin !== confirmation) { showError('PIN tidak sama', 'Ulangi PIN dengan angka yang sama.'); return; }
    setSaving(true);
    try { await savePin(pin); router.back(); }
    catch (error) { showError('PIN belum disimpan', error instanceof Error ? error.message : 'Coba lagi.'); }
    finally { setSaving(false); }
  }

  return (
    <FormScreen
      footer={<AppButton title="Aktifkan PIN" loading={saving} disabled={pin.length < 4 || pin !== confirmation} onPress={save} />}
    >
      <AppText variant="body" style={{ color: colors.secondaryLabel }}>
        PIN 4–6 angka disimpan sebagai hash di Keychain/Keystore. Arus tidak menyimpan PIN mentah.
      </AppText>

      <FormField
        autoFocus
        label="PIN baru"
        value={pin}
        onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
      />

      <FormField
        label="Ulangi PIN"
        value={confirmation}
        onChangeText={(value) => setConfirmation(digitsOnly(value).slice(0, 6))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
      />

      {mismatch ? <AppText variant="caption" style={{ color: colors.expense }}>PIN belum sama.</AppText> : null}
    </FormScreen>
  );
}
