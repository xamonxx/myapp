import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { FormField } from '@/components/form-field';
import { MoneyInput } from '@/components/money-input';
import { ScreenScaffold } from '@/components/screen-scaffold';
import { useRepository } from '@/database/use-repository';
import { removePin, savePin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { colors, font, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { digitsOnly, parseMoney } from '@/utils/currency';


export default function OnboardingScreen() {
  const repository = useRepository();
  const metrics = useMetrics();
  const setOnboardingComplete = useAppStore((state) => state.setOnboardingComplete);
  const setLocked = useAppStore((state) => state.setLocked);
  const [accountName, setAccountName] = useState('Cash');
  const [balance, setBalance] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);

  /**
   * Urutannya penting. Dulu PIN disimpan lebih dulu: kalau `completeOnboarding`
   * kemudian gagal, PIN tetap tertinggal di Keychain — dan AppBootstrap membaca
   * "ada PIN" sebagai "onboarding sudah selesai", sehingga peluncuran berikutnya
   * mengunci aplikasi di atas database yang belum punya rekening maupun kategori
   * dan rute onboarding sudah tertutup guard. `completeOnboarding` sendiri
   * idempoten, jadi aman diulang saat penyimpanan PIN yang gagal dicoba lagi.
   *
   * `removePin()` untuk pilihan tanpa PIN membersihkan sisa percobaan sebelumnya
   * yang gagal di tengah jalan, supaya tidak ada PIN "hantu" yang muncul nanti.
   */
  async function finish() {
    setSaving(true);
    try {
      await repository.completeOnboarding(accountName, parseMoney(balance));
      if (pinEnabled) await savePin(pin);
      else await removePin();
      setOnboardingComplete(true);
      setLocked(false);
    } catch (error) {
      showError('Belum bisa mulai', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenScaffold>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
          <ScrollView
            contentInsetAdjustmentBehavior="never"
            bounces={false}
            overScrollMode="never"
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, paddingHorizontal: metrics.gutter, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.xl, width: '100%', maxWidth: metrics.contentMaxWidth, alignSelf: 'center' }}
          >
            <View style={{ gap: spacing.md }}>
              <View style={{ width: 44, height: 44, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="chart-timeline-variant" size={24} color={colors.accent} />
              </View>
              <View style={{ gap: spacing.sm }}>
                <AppText variant="micro" style={{ color: colors.accent, textTransform: 'uppercase', letterSpacing: 1 }}>Keuangan pribadi lokal</AppText>
                <AppText variant="largeTitle" style={{ fontSize: metrics.titleFontSize, lineHeight: Math.round(metrics.titleFontSize * 1.16) }}>Uangmu, tercatat dengan jelas.</AppText>
                <AppText variant="body" style={{ color: colors.secondaryLabel }}>
                  Arus mencatat keuangan secara local-first. Semua data tersimpan di perangkatmu, tanpa akun dan tanpa internet.
                </AppText>
              </View>
            </View>

            <View style={{ backgroundColor: colors.surfacePrimary, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, paddingHorizontal: spacing.md }}>
              {[
                ['wallet-outline', 'Saldo seluruh rekening'],
                ['history', 'Transaksi dapat ditelusuri'],
                ['shield-lock-outline', 'Privasi dengan PIN lokal'],
              ].map(([icon, label], index) => (
                <View key={label} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: index ? 1 : 0, borderTopColor: colors.borderSubtle }}>
                  <MaterialCommunityIcons name={icon as keyof typeof MaterialCommunityIcons.glyphMap} size={21} color={colors.accent} />
                  <AppText variant="subhead" style={{ color: colors.textPrimary, fontFamily: font.semibold }}>{label}</AppText>
                </View>
              ))}
            </View>

            <View style={{ gap: spacing.lg, backgroundColor: colors.surfacePrimary, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, padding: spacing.md }}>
              <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>Rekening pertama</AppText>
              <FormField label="Rekening untuk saldo awal" value={accountName} onChangeText={setAccountName} placeholder="Cash" autoCapitalize="words" />

              <View style={{ gap: spacing.xs }}>
                <MoneyInput label="Saldo awal" value={balance} onChangeText={(value) => setBalance(digitsOnly(value))} />
                <AppText variant="caption">BCA, DANA, GoPay, ShopeePay, Livin Mandiri, dan Cash disiapkan otomatis.</AppText>
              </View>

              <View style={{ backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderCurve: 'continuous', padding: spacing.md, gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="headline">Kunci dengan PIN</AppText>
                    <AppText variant="subhead">Opsional. PIN tidak pernah disimpan mentah.</AppText>
                  </View>
                  <Switch accessibilityLabel="Kunci dengan PIN" value={pinEnabled} onValueChange={setPinEnabled} trackColor={{ true: colors.accent }} />
                </View>
                {pinEnabled ? (
                  <FormField
                    label="PIN 4–6 angka"
                    value={pin}
                    onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                  />
                ) : null}
              </View>
            </View>

            <View style={{ flex: 1, minHeight: spacing.xl }} />

            <View style={{ gap: spacing.sm }}>
              <AppButton
                title="Mulai menggunakan Arus"
                loading={saving}
                disabled={!accountName.trim() || (pinEnabled && pin.length < 4)}
                onPress={finish}
              />
              <AppText variant="caption" style={{ textAlign: 'center' }}>Data tetap di perangkat ini.</AppText>
            </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </ScreenScaffold>
  );
}
