import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, useColorScheme, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors, material, radius, shadows } from '@/theme';

type FunctionalGlassProps = PropsWithChildren<Omit<ViewProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  strength?: 'clear' | 'regular' | 'strong';
  interactive?: boolean;
  /** Permukaan melayang yang memburamkan konten di belakangnya. */
  blur?: boolean;
  /** Permukaan yang tidak boleh tembus pandang, misalnya bottom sheet. */
  opaque?: boolean;
}>;

export function FunctionalGlass({ children, style, strength = 'regular', interactive = false, blur = false, opaque = false, ...props }: FunctionalGlassProps) {
  void blur;
  const scheme = useColorScheme();
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => subscription.remove();
  }, []);

  const dark = scheme === 'dark';
  const baseStyle: ViewStyle = {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: material.glass.borderWidth,
    borderColor: colors.glassBorder,
    boxShadow: shadows.floating,
  };

  // Sheet harus tetap terbaca: kontennya tidak boleh menembus dari belakang.
  if (opaque) {
    return <View style={[baseStyle, { backgroundColor: colors.surfaceElevated }, style]} {...props}>{children}</View>;
  }

  if (isLiquidGlassAvailable() && !reduceTransparency) {
    return (
      <GlassView isInteractive={interactive} glassEffectStyle={strength === 'strong' ? 'regular' : strength} style={[baseStyle, style]} {...props}>
        {children}
      </GlassView>
    );
  }

  const fill = strength === 'strong' ? colors.glassFillStrong : strength === 'clear' ? colors.glassFillClear : colors.glassFill;

  if (reduceTransparency) {
    return <View style={[baseStyle, { backgroundColor: fill }, style]} {...props}>{children}</View>;
  }

  return (
    <BlurView
      tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
      intensity={material.glass.blur}
      style={[baseStyle, { backgroundColor: fill }, style]}
      {...props}
    >
      {children}
    </BlurView>
  );
}
