import { TextInput, View, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';
import type { PropsWithChildren } from 'react';

import { colors, radius, spacing, type } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';

/** Jarak label ke field-nya. Jarak antar field adalah dua kali ini. */
export const FIELD_LABEL_GAP = spacing.xs;

/**
 * Permukaan untuk semua kontrol input. Sengaja bukan glass: blur per field
 * mahal dan justru menurunkan keterbacaan teks yang diketik. Kedalamannya
 * datang dari beda permukaan plus satu hairline.
 *
 * Radius mengikuti DESIGN.md §5 (input 14–16 px), bukan radius kartu — dengan
 * radius kartu, field terlihat seperti kartu kecil dan hierarkinya kabur.
 */
export function FieldSurface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View
      style={[
        {
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Label field yang sama di seluruh aplikasi, termasuk di luar `FormField`. */
export function FieldLabel({ children }: { children: string }) {
  return <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>{children}</AppText>;
}

/**
 * `style` dari pemanggil digabung di belakang gaya dasar, bukan lewat spread.
 * Sebelumnya `{...props}` berada setelah `style=`, sehingga satu properti style
 * dari pemanggil — misalnya `{ minHeight: 92 }` untuk field catatan bertingkat —
 * menggantikan seluruh array dasar dan ikut membuang `color: textPrimary`,
 * `type.body`, serta padding horizontalnya. Di mode gelap teks yang diketik
 * jatuh ke warna bawaan platform dan praktis tidak terbaca.
 */
export function FormField({ label, style, ...props }: TextInputProps & { label: string }) {
  const metrics = useMetrics();
  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel>{label}</FieldLabel>
      <FieldSurface>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accentPrimary}
          {...props}
          style={[type.body, { minHeight: metrics.inputHeight, color: colors.textPrimary, paddingHorizontal: spacing.md }, style]}
        />
      </FieldSurface>
    </View>
  );
}
