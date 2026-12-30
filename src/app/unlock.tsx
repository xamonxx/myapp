import { useEffect, useRef, useState } from 'react';
import { Platform, TextInput, type TextStyle, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmbientBackdrop } from '@/components/ambient-backdrop';
import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { GlassSurface } from '@/components/glass-surface';
import { attemptUnlock, pinLockStatus, type PinLock } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { radius, spacing, type, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { digitsOnly } from '@/utils/currency';

const webInputReset: TextStyle | null =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

function countdown(milliseconds: number) {
  const total = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes} menit ${String(seconds).padStart(2, '0')} detik` : `${seconds} detik`;
}

export default function UnlockScreen() {
  const { dark, palette } = useResolvedTheme();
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

  useEffect(() => {
    let active = true;
    pinLockStatus()
      .then((lock) => { if (active) applyLock(lock); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const timer = setInterval(() => {
      setClock(Date.now());
      if (Date.now() >= lockedUntil) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  function applyLock(lock: PinLock) {
    const timestamp = Date.now();
    setClock(timestamp);
    setLockedUntil(timestamp + lock.lockedForMs);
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
      setError(
        result.status === 'locked'
          ? 'Terlalu banyak percobaan. Tunggu sampai jeda selesai.'
          : 'PIN salah. Coba lagi.',
      );
    } catch (caught) {
      showError('PIN belum dapat diperiksa', caught instanceof Error ? caught.message : 'Coba buka ulang aplikasi.');
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas }}>
      <AmbientBackdrop />
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          bottomOffset={spacing.xl}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.xl }}
        >
          <View style={{ paddingHorizontal: metrics.gutter, width: '100%', maxWidth: 420, alignSelf: 'center' }}>
            <GlassSurface borderRadius={radius.xl} intensity="strong" style={{ padding: spacing.lg, gap: spacing.md }}>
              <View style={{ alignItems: 'center', gap: spacing.xs }}>
                <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <AppIcon name="lock" size={20} color={palette.accentPrimary} />
                </View>
                <AppText variant="title" style={{ color: palette.textPrimary }}>Arus terkunci</AppText>
                <AppText variant="caption" style={{ color: palette.textSecondary, textAlign: 'center' }}>
                  Masukkan PIN lokal untuk membuka data keuangan.
                </AppText>
              </View>

              {/* Visual PIN dots */}
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xs }}>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <View
                    key={idx}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: idx < pin.length
                        ? palette.accentPrimary
                        : dark
                          ? 'rgba(255,255,255,0.16)'
                          : 'rgba(9,9,11,0.14)',
                    }}
                  />
                ))}
              </View>

              <TextInput
                ref={pinInput}
                editable={!loading && !throttled}
                accessibilityLabel="PIN"
                keyboardType="number-pad"
                inputMode="numeric"
                secureTextEntry
                maxLength={6}
                value={pin}
                onChangeText={(value) => { setPin(digitsOnly(value).slice(0, 6)); setError(null); }}
                onSubmitEditing={unlock}
                placeholder="••••"
                placeholderTextColor={palette.textTertiary}
                style={[
                  type.title,
                  webInputReset,
                  {
                    color: palette.textPrimary,
                    textAlign: 'center',
                    letterSpacing: 6,
                    minHeight: 52,
                    borderRadius: radius.md,
                    borderCurve: 'continuous',
                    backgroundColor: dark ? 'rgba(255,255,255,0.06)' : palette.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: error ? palette.negative : palette.borderSubtle,
                  },
                ]}
              />

              {error || throttled ? (
                <View style={{ gap: 4 }}>
                  {error ? <AppText accessibilityRole="alert" variant="caption" style={{ textAlign: 'center', color: palette.negative }}>{error}</AppText> : null}
                  {throttled ? (
                    <AppText variant="micro" accessibilityLiveRegion="polite" style={{ textAlign: 'center', color: palette.textSecondary }}>
                      {`Coba lagi dalam ${countdown(remaining)}.`}
                    </AppText>
                  ) : attemptsLeft !== null && attemptsLeft > 0 ? (
                    <AppText variant="micro" style={{ textAlign: 'center', color: palette.textSecondary }}>
                      {`Sisa ${attemptsLeft} percobaan sebelum jeda.`}
                    </AppText>
                  ) : null}
                </View>
              ) : null}

              <AppButton
                title={throttled ? `Tunggu ${countdown(remaining)}` : 'Buka dengan PIN'}
                icon="lock"
                loading={loading}
                disabled={pin.length < 4 || throttled}
                onPress={unlock}
              />
            </GlassSurface>
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </View>
  );
}
