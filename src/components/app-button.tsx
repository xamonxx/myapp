import { type StyleProp, type ViewStyle } from 'react-native';
import { useRef } from 'react';
import { showError } from '@/stores/feedback-store';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';

// Dibaca saat render, bukan disimpan sebagai konstanta modul, agar warnanya
// ikut berganti ketika tema sistem berubah.
function paletteFor(variant: Variant) {
  if (variant === 'secondary') return { backgroundColor: colors.accentSoft, color: colors.accentPrimary };
  if (variant === 'ghost') return { backgroundColor: 'transparent', color: colors.accentPrimary };
  if (variant === 'destructive') return { backgroundColor: colors.negativeSoft, color: colors.negative };
  return { backgroundColor: colors.accentPrimary, color: colors.onAccent };
}

// State nonaktif punya paletnya sendiri, bukan sekadar opacity di atas fill
// accent. Meredupkan tombol hijau pekat menghasilkan warna lumpur yang masih
// terbaca seperti aktif, sekaligus menjatuhkan kontras teksnya.


export function AppButton({
  title,
  variant = 'primary',
  loading = false,
  disabled = false,
  onPress,
  style,
}: {
  title: string;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void | Promise<void>;
  style?: StyleProp<ViewStyle>;
}) {
  const pending = useRef(false);
  const inactive = disabled || loading;
  const palette = disabled
    ? { backgroundColor: colors.surfaceSecondary, color: colors.textTertiary }
    : paletteFor(variant);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      haptic="light"
      scaleTo={0.985}
      dimTo={0.82}
      hitSlop={4}
      onPress={async () => {
        if (inactive || pending.current || !onPress) return;
        pending.current = true;
        try { await onPress(); }
        catch (error) { showError('Tindakan belum selesai', error instanceof Error ? error.message : 'Coba lagi.'); }
        finally { pending.current = false; }
      }}
      containerStyle={style}
      style={{ minHeight: 52, width: '100%', borderRadius: radius.lg, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, backgroundColor: palette.backgroundColor }}
    >
      <AppText variant="headline" style={{ color: palette.color, textAlign: 'center' }}>{loading ? 'Memproses…' : title}</AppText>
    </PressableScale>
  );
}
