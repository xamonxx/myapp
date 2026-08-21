import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { FormField } from '@/components/form-field';
import { savePin } from '@/security/pin-service';
import { colors, spacing } from '@/theme';
import { digitsOnly } from '@/utils/currency';

export default function PinSetupScreen() {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  async function save() {
    if (pin !== confirmation) { Alert.alert('PIN tidak sama', 'Ulangi PIN dengan angka yang sama.'); return; }
    setSaving(true);
    try { await savePin(pin); router.back(); }
    catch (error) { Alert.alert('PIN belum disimpan', error instanceof Error ? error.message : 'Coba lagi.'); }
    finally { setSaving(false); }
  }
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}><AppText variant="body" style={{ color: colors.secondaryLabel }}>PIN 4–6 angka disimpan sebagai hash di Keychain/Keystore. Arus tidak menyimpan PIN mentah.</AppText><FormField autoFocus label="PIN baru" value={pin} onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} /><FormField label="Ulangi PIN" value={confirmation} onChangeText={(value) => setConfirmation(digitsOnly(value).slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} /><AppButton title="Aktifkan PIN" loading={saving} disabled={pin.length < 4 || confirmation.length < 4} onPress={save} /></ScrollView></KeyboardAvoidingView>;
}
