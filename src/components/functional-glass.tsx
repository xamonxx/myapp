import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, material, radius, shadows } from '@/theme';

export function FunctionalGlass({ children, style, strength = 'regular', interactive = false }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; strength?: 'clear' | 'regular' | 'strong'; interactive?: boolean }>) {
  const scheme = useColorScheme();
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency);
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => subscription.remove();
  }, []);
  const baseStyle: ViewStyle = { borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', boxShadow: shadows.floating };
  const glassAvailable = process.env.EXPO_OS === 'ios' && isLiquidGlassAvailable() && !reduceTransparency;
  if (glassAvailable) return <GlassView isInteractive={interactive} glassEffectStyle={strength === 'strong' ? 'regular' : strength} style={[baseStyle, style]}>{children}</GlassView>;
  const opacity = strength === 'strong' ? material.glass.strongOpacity : strength === 'clear' ? material.glass.clearOpacity : material.glass.regularOpacity;
  return (
    <BlurView tint={scheme === 'dark' ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} intensity={reduceTransparency ? 0 : material.glass.blur} blurMethod={process.env.EXPO_OS === 'android' ? 'none' : undefined} style={[baseStyle, { backgroundColor: scheme === 'dark' ? `rgba(24,27,30,${opacity})` : `rgba(252,252,253,${opacity})` }, style]}>
      {children}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: radius.sm, right: radius.sm, height: 1, backgroundColor: colors.edgeLight, opacity: 0.7 }} />
    </BlurView>
  );
}
