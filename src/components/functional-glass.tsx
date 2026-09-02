import { BlurView } from 'expo-blur';
import type { PropsWithChildren } from 'react';
import { Platform, StyleSheet, useColorScheme, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors, material, radius } from '@/theme';
import { useBlurTarget } from './blur-target';

type FunctionalGlassProps = PropsWithChildren<Omit<ViewProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  strength?: 'clear' | 'regular' | 'strong';
  interactive?: boolean;
  /** Permukaan melayang yang benar-benar memburamkan konten di belakangnya. */
  blur?: boolean;
  /** Permukaan yang tidak boleh tembus pandang, misalnya bottom sheet. */
  opaque?: boolean;
}>;

// Blur Android hanya berfungsi pada SDK 31 ke atas dan wajib punya blurTarget.
const androidCanBlur = Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version >= 31;

export function FunctionalGlass({ children, style, strength = 'regular', interactive = false, blur = false, opaque = false, ...props }: FunctionalGlassProps) {
  // Berlangganan tema agar isian glass ikut berganti saat mode sistem berubah.
  const dark = useColorScheme() === 'dark';
  const target = useBlurTarget();
  void interactive;

  const baseStyle: ViewStyle = {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: material.glass.borderWidth,
    borderColor: colors.glassBorder,
  };

  const highlight = (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: radius.sm, right: radius.sm, height: 1, backgroundColor: colors.edgeLight }}
    />
  );

  if (opaque) {
    return (
      <View style={[baseStyle, { backgroundColor: colors.surfaceElevated }, style]} {...props}>
        {children}
        {highlight}
      </View>
    );
  }

  if (blur && androidCanBlur && target) {
    return (
      <BlurView
        blurMethod="dimezisBlurViewSdk31Plus"
        blurTarget={target}
        tint={dark ? 'dark' : 'light'}
        intensity={material.glass.blur}
        style={[baseStyle, style]}
        {...props}
      >
        {/* Scrim tipis di atas blur agar label tetap terbaca di atas konten apa pun. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: strength === 'clear' ? colors.glassScrimClear : colors.glassScrim }]} />
        {children}
        {highlight}
      </BlurView>
    );
  }

  const fill = strength === 'strong' ? colors.glassFillStrong : strength === 'clear' ? colors.glassFillClear : colors.glassFill;

  return (
    <View style={[baseStyle, { backgroundColor: fill }, style]} {...props}>
      {children}
      {highlight}
    </View>
  );
}
