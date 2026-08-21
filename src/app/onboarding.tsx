import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { FormField } from '@/components/form-field';
import { MoneyInput } from '@/components/money-input';
import { useRepository } from '@/database/use-repository';
import { savePin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function OnboardingScreen() {
  const repository = useRepository();
  const setOnboardingComplete = useAppStore((state) => state.setOnboardingComplete);
  const setLocked = useAppStore((state) => state.setLocked);
  const [accountName, setAccountName] = useState('Kas Utama');
  const [balance, setBalance] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);

  async function finish() {
    setSaving(true);
    try {
      if (pinEnabled) await savePin(pin);
      await repository.completeOnboarding(accountName, parseMoney(balance));
      setOnboardingComplete(true);
      setLocked(false);
      router.replace('/(tabs)/dashboard');
    } catch (error) {
      Alert.alert('Belum bisa mulai', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: spacing.lg, paddingTop: spacing.xxl, gap: spacing.xl }}>
        <View style={{ gap: spacing.md }}>
          <View style={{ width: 58, height: 58, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="chart-timeline-variant" size={30} color={colors.onAccent} />
          </View>
          <View style={{ gap: spacing.sm }}>
            <AppText variant="largeTitle">Kenali arus uangmu.</AppText>
            <AppText variant="body" style={{ color: colors.secondaryLabel }}>Arus menyimpan semua data di perangkat. Tanpa akun, tanpa internet.</AppText>
          </View>
        </View>
        <View style={{ gap: spacing.lg }}>
          <FormField label="Rekening pertama" value={accountName} onChangeText={setAccountName} placeholder="Kas Utama" autoCapitalize="words" />
          <View style={{ gap: spacing.sm }}>
            <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Saldo awal</AppText>
            <MoneyInput value={balance} onChangeText={(value) => setBalance(digitsOnly(value))} />
          </View>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.md, gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">Kunci dengan PIN</AppText>
                <AppText variant="subhead">Opsional. PIN tidak pernah disimpan mentah.</AppText>
              </View>
              <Switch value={pinEnabled} onValueChange={setPinEnabled} trackColor={{ true: colors.accent }} />
            </View>
            {pinEnabled ? <FormField label="PIN 4–6 angka" value={pin} onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} /> : null}
          </View>
        </View>
        <View style={{ flex: 1 }} />
        <AppButton title="Mulai pakai Arus" loading={saving} onPress={finish} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
