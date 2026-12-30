import { useRef, useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppSwitch } from '@/components/app-switch';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CollapsibleContent } from '@/components/collapsible';
import { FormField } from '@/components/form-field';
import { MoneyInput } from '@/components/money-input';
import { ScreenScaffold } from '@/components/screen-scaffold';
import { useRepository } from '@/database/use-repository';
import { removePin, savePin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { digitsOnly, parseMoney } from '@/utils/currency';

const HIGHLIGHTS: [Glyph, string][] = [
  ['wallet', 'Saldo seluruh rekening tersinkron'],
  ['history', 'Ledger lokal dapat ditelusuri'],
  ['shield', 'Kunci aplikasi dengan PIN'],
];

export default function OnboardingScreen() {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const metrics = useMetrics();
  const setOnboardingComplete = useAppStore((state) => state.setOnboardingComplete);
  const setLocked = useAppStore((state) => state.setLocked);
  const [accountName, setAccountName] = useState('Cash');
  const [balance, setBalance] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const pinTooShort = pinEnabled && pin.length > 0 && pin.length < 4;

  async function finish() {
    if (savingRef.current) return;
    if (!accountName.trim()) {
      showError('Belum bisa mulai', 'Nama rekening wajib diisi.');
      return;
    }
    if (pinEnabled && !/^\d{4,6}$/.test(pin)) {
      showError('PIN belum lengkap', 'Masukkan 4–6 angka untuk PIN perangkat.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (pinEnabled) await savePin(pin);
      else await removePin();

      try {
        await repository.completeOnboarding(accountName, parseMoney(balance));
      } catch (onboardingError) {
        if (pinEnabled) await removePin().catch(() => undefined);
        throw onboardingError;
      }

      useAppStore.setState({ pinEnabled });
      setOnboardingComplete(true);
      setLocked(false);
    } catch (error) {
      showError('Belum bisa mulai', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <ScreenScaffold topBlur={false} bottomBlur={false}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          bottomOffset={spacing.xl}
          contentInsetAdjustmentBehavior="never"
          bounces={false}
          overScrollMode="never"
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: metrics.gutter,
            paddingTop: spacing.lg,
            paddingBottom: spacing.lg,
            gap: spacing.md,
            width: '100%',
            maxWidth: metrics.formMaxWidth,
            alignSelf: 'center',
          }}
        >
          <View style={{ gap: spacing.sm }}>
            <View style={{ width: 42, height: 42, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center' }}>
              <AppIcon name="activity" size={20} color={colors.accentPrimary} />
            </View>
            <View style={{ gap: 4 }}>
              <AppText variant="micro" style={{ color: colors.accentPrimary, textTransform: 'uppercase', letterSpacing: 1 }}>
                Keuangan pribadi lokal
              </AppText>
              <AppText variant="largeTitle" style={{ fontSize: metrics.titleFontSize, lineHeight: Math.round(metrics.titleFontSize * 1.15) }}>
                Uangmu, tercatat dengan jelas.
              </AppText>
              <AppText variant="subhead">
                Catat keuangan tanpa internet atau akun. Data disimpan di perangkat. Jika memakai Asisten AI, ringkasan keuangan dan pesan dikirim ke penyedia yang kamu pilih.
              </AppText>
            </View>
          </View>

          <Card variant="highlight" compact style={{ paddingVertical: 4 }}>
            {HIGHLIGHTS.map(([icon, label], index) => (
              <View
                key={label}
                style={{
                  minHeight: 42,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  borderTopWidth: index ? 1 : 0,
                  borderTopColor: colors.borderSubtle,
                }}
              >
                <AppIcon name={icon} size={17} color={colors.accentPrimary} />
                <AppText variant="caption" style={{ flex: 1, color: colors.textPrimary, fontFamily: font.semibold }}>{label}</AppText>
              </View>
            ))}
          </Card>

          <Card compact style={{ gap: spacing.sm }}>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>Rekening pertama</AppText>
            <FormField label="Rekening untuk saldo awal" leftIcon="wallet" value={accountName} onChangeText={setAccountName} placeholder="Cash" autoCapitalize="words" maxLength={40} />

            <View style={{ gap: 4 }}>
              <MoneyInput label="Saldo awal" value={balance} onChangeText={(value) => setBalance(digitsOnly(value))} />
              <AppText variant="micro">BCA, DANA, GoPay, ShopeePay, Livin Mandiri, dan Cash disiapkan otomatis.</AppText>
            </View>

            <View
              style={{
                backgroundColor: colors.surfaceSecondary,
                borderRadius: radius.md,
                borderCurve: 'continuous',
                borderWidth: 1,
                borderColor: colors.borderSubtle,
                padding: spacing.sm,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="headline">Kunci dengan PIN</AppText>
                  <AppText variant="micro">Opsional. PIN di-hash dan tidak disimpan mentah.</AppText>
                </View>
                <AppSwitch
                  accessibilityLabel="Kunci dengan PIN"
                  value={pinEnabled}
                  onValueChange={(next) => {
                    setPinEnabled(next);
                    if (!next) setPin('');
                  }}
                />
              </View>
              <CollapsibleContent open={pinEnabled}>
                <View style={{ paddingTop: spacing.sm }}>
                  <FormField
                    label="PIN 4–6 angka"
                    leftIcon="lock"
                    value={pin}
                    onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    clearable
                    error={pinTooShort ? 'PIN minimal 4 angka.' : null}
                    helper="Masukkan 4–6 angka."
                  />
                </View>
              </CollapsibleContent>
            </View>
          </Card>

          <View style={{ flex: 1, minHeight: spacing.sm }} />

          <View style={{ gap: 6 }}>
            <AppButton
              title="Mulai menggunakan Arus"
              iconRight="chevron-right"
              loading={saving}
              disabled={!accountName.trim() || (pinEnabled && pin.length < 4)}
              onPress={finish}
            />
            <AppText variant="micro" style={{ textAlign: 'center' }}>Data tetap tersimpan lokal di perangkat ini.</AppText>
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </ScreenScaffold>
  );
}
