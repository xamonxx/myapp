import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AppButton } from '@/components/app-button';
import { FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui';
import { savePin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { useResolvedTheme } from '@/theme';
import { digitsOnly } from '@/utils/currency';

export default function PinSetupScreen() {
  useResolvedTheme();
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const pinTooShort = pin.length > 0 && pin.length < 4;
  const mismatch = confirmation.length >= 4 && pin !== confirmation;

  async function save() {
    if (savingRef.current) return;
    if (pin !== confirmation) {
      showError('PIN tidak sama', 'Ulangi PIN dengan angka yang sama.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await savePin(pin);
      useAppStore.setState({ pinEnabled: true });
      router.back();
    } catch (error) {
      showError('PIN belum disimpan', error instanceof Error ? error.message : 'Coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <FormScreen
      footer={<AppButton title="Aktifkan PIN" icon="shield" loading={saving} disabled={pin.length < 4 || pin !== confirmation} onPress={save} />}
    >
      <Alert icon="shield">
        <AlertTitle>PIN tersimpan lokal di perangkat</AlertTitle>
        <AlertDescription>
          PIN 4–6 angka disimpan sebagai hash di Keychain/Keystore. Arus tidak pernah menyimpan PIN mentah.
        </AlertDescription>
      </Alert>

      <FormField
        autoFocus
        label="PIN baru"
        leftIcon="lock"
        value={pin}
        onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        error={pinTooShort ? 'PIN minimal 4 angka.' : null}
      />

      <FormField
        label="Ulangi PIN"
        leftIcon="shield"
        value={confirmation}
        onChangeText={(value) => setConfirmation(digitsOnly(value).slice(0, 6))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        error={mismatch ? 'PIN belum sama.' : null}
      />
    </FormScreen>
  );
}
