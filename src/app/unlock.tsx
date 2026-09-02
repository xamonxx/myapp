import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { attemptUnlock, pinLockStatus, type PinLock } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { colors, radius, spacing, type } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { digitsOnly } from '@/utils/currency';

/** "1 menit 05 detik" / "28 detik" — cukup untuk hitung mundur jeda. */
function countdown(milliseconds: number) {
  const total = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes} menit ${String(seconds).padStart(2, '0')} detik` : `${seconds} detik`;
}

export default function UnlockScreen() {
  const metrics = useMetrics();
  const setLocked = useAppStore((state) => state.setLocked);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const busy = useRef(false);
  const mounted = useRef(true);
  const pinInput = useRef<TextInput>(null);
  const remaining = Math.max(0, lockedUntil - clock);
  const throttled = remaining > 0;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Jeda bertahan lintas restart, jadi statusnya dibaca ulang tiap layar dibuka.
  useEffect(() => {
    let active = true;
    pinLockStatus()
      .then((lock) => { if (active) applyLock(lock); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  // Interval berhenti sendiri begitu jeda habis, jadi layar tidak terus
  // dirender ulang setiap setengah detik selama menunggu ketikan.
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const timer = setInterval(() => {
      setClock(Date.now());
      if (Date.now() >= lockedUntil) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  function applyLock(lock: PinLock) {
    setClock(Date.now());
    setLockedUntil(Date.now() + lock.lockedForMs);
    setAttemptsLeft(lock.attemptsLeft);
  }

  async function unlock() {
    if (busy.current || pin.length < 4 || throttled) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await attemptUnlock(pin);
      if (!mounted.current) return;
      if (result.status === 'unlocked') {
        setLocked(false);
        return;
      }
      setPin('');
      applyLock(result.lock);
      setError(result.status === 'locked'
        ? 'Terlalu banyak percobaan. Tunggu sampai jeda selesai.'
        : 'PIN salah. Coba lagi.');
    } catch (caught) {
      showError('PIN belum dapat diperiksa', caught instanceof Error ? caught.message : 'Coba buka ulang aplikasi.');
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.darkSurface, justifyContent: 'center' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.xxl }}>
      <View style={{ gap: spacing.xl, paddingHorizontal: metrics.gutter, width: '100%', maxWidth: metrics.contentMaxWidth, alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="lock-outline" size={26} color={colors.accent} />
          </View>
          <AppText variant="title" style={{ color: colors.darkLabel }}>Arus terkunci</AppText>
          <AppText variant="subhead" style={{ color: '#BDD0C8', textAlign: 'center' }}>Masukkan PIN lokal untuk melihat data keuangan.</AppText>
        </View>

        <TextInput
          ref={pinInput}
          editable={!loading && !throttled}
          accessibilityLabel="PIN"
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          value={pin}
          onChangeText={(value) => { setPin(digitsOnly(value).slice(0, 6)); setError(null); }}
          onSubmitEditing={unlock}
          style={[type.title, { color: colors.label, textAlign: 'center', letterSpacing: 0, minHeight: 62, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: error ? colors.expense : colors.borderSubtle }]}
        />

        {error || throttled ? (
          <View style={{ gap: spacing.xs }}>
            {error ? <AppText accessibilityRole="alert" variant="subhead" style={{ textAlign: 'center', color: colors.expense }}>{error}</AppText> : null}
            {throttled ? (
              <AppText variant="caption" accessibilityLiveRegion="polite" style={{ textAlign: 'center', color: '#BDD0C8' }}>
                {`Coba lagi dalam ${countdown(remaining)}.`}
              </AppText>
            ) : attemptsLeft !== null && attemptsLeft > 0 ? (
              <AppText variant="caption" style={{ textAlign: 'center', color: '#BDD0C8' }}>
                {`Sisa ${attemptsLeft} percobaan sebelum Arus memberi jeda.`}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <AppButton
          title={throttled ? `Tunggu ${countdown(remaining)}` : 'Buka dengan PIN'}
          variant="secondary"
          loading={loading}
          disabled={pin.length < 4 || throttled}
          onPress={unlock}
        />
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
