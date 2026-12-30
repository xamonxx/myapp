import {
  isLiquidGlassSupported,
  LiquidGlassView as CallstackLiquidGlassView,
} from '@callstack/liquid-glass';
import { BlurView as NativeBlurView } from '@sbaiahmed1/react-native-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Platform, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, shadows, useResolvedTheme } from '@/theme';

type GlassSurfaceProps = PropsWithChildren<
  Omit<ViewProps, 'style'> & {
    /** Gaya untuk isi dalam (padding, gap, flexDirection, dll.). */
    style?: StyleProp<ViewStyle>;
    /** Gaya untuk pembungkus luar (margin, width, position, dll.). */
    containerStyle?: StyleProp<ViewStyle>;
    borderRadius?: number;
    intensity?: 'clear' | 'regular' | 'strong';
    /** Mengaktifkan efek liquid glass / blur nyata bila platform mendukung. */
    blur?: boolean;
    /** Mengaktifkan respons interaksi liquid glass di iOS 26+ / Android 13+. */
    interactive?: boolean;
    /** Menonaktifkan bayangan luar bila perlu. */
    elevated?: boolean;
  }
>;

/**
 * Permukaan Obsidian Liquid Glass lintas platform:
 * - iOS 26+: `@callstack/liquid-glass` native `LiquidGlassView`
 * - Android 13+ / iOS < 26: `@sbaiahmed1/react-native-blur` (`LiquidGlassView` / `BlurView`)
 * - Web: `@sbaiahmed1/react-native-blur` + CSS `backdrop-filter: blur() saturate()`
 * Dibungkus signature motif 1px directional gradient border + top-edge specular light.
 */
export function GlassSurface({
  children,
  style,
  containerStyle,
  borderRadius = radius.lg,
  intensity = 'regular',
  blur = true,
  interactive = false,
  elevated = true,
  ...props
}: GlassSurfaceProps) {
  const { dark, palette } = useResolvedTheme();
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'android') return;
    let active = true;
    Promise.resolve(AccessibilityInfo.isReduceTransparencyEnabled?.())
      .then((enabled) => { if (active && typeof enabled === 'boolean') setReduceTransparency(enabled); })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', (enabled) => {
      if (active) setReduceTransparency(enabled);
    });
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  const innerCorner = Math.max(radius.xs, borderRadius - 1);
  const fill =
    intensity === 'strong'
      ? palette.glassFillStrong
      : intensity === 'clear'
        ? palette.glassFillClear
        : palette.glassFill;

  const blurAmount = intensity === 'strong' ? 28 : intensity === 'clear' ? 14 : 20;

  const webGlassStyle =
    Platform.OS === 'web' && blur
      ? ({
          backdropFilter: `blur(${blurAmount}px) saturate(150%)`,
          WebkitBackdropFilter: `blur(${blurAmount}px) saturate(150%)`,
        } as unknown as ViewStyle)
      : null;

  const topSpecular = (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: Math.min(20, innerCorner),
        right: Math.min(20, innerCorner),
        height: 1,
        backgroundColor: palette.edgeLight,
        opacity: dark ? 0.78 : 0.92,
      }}
    />
  );

  const innerBase: ViewStyle = {
    borderRadius: innerCorner,
    borderCurve: 'continuous',
    overflow: 'hidden',
  };

  const renderInner = () => {
    if (!blur || reduceTransparency) {
      return (
        <View style={[innerBase, { backgroundColor: reduceTransparency ? palette.surfaceElevated : fill }, style]} {...props}>
          {children}
          {topSpecular}
        </View>
      );
    }

    if (Platform.OS === 'ios' && isLiquidGlassSupported) {
      return (
        <CallstackLiquidGlassView
          effect={intensity === 'clear' ? 'clear' : 'regular'}
          interactive={interactive}
          colorScheme={dark ? 'dark' : 'light'}
          tintColor={fill}
          style={[innerBase, style]}
          {...props}
        >
          {children}
          {topSpecular}
        </CallstackLiquidGlassView>
      );
    }

    if (Platform.OS === 'android') {
      // Adreno / Vulkan GPU-native translucent glass: hindari CPU `source.draw(canvas)`
      // readback dari BlurLiquidGlassView agar UI & RenderThread tetap terkunci di 144Hz.
      const androidFill = dark
        ? intensity === 'strong'
          ? 'rgba(14, 15, 22, 0.94)'
          : intensity === 'clear'
            ? 'rgba(16, 17, 25, 0.80)'
            : 'rgba(15, 16, 24, 0.90)'
        : intensity === 'strong'
          ? 'rgba(255, 255, 255, 0.96)'
          : intensity === 'clear'
            ? 'rgba(255, 255, 255, 0.86)'
            : 'rgba(255, 255, 255, 0.93)';

      return (
        <View
          style={[
            innerBase,
            { backgroundColor: androidFill },
            style,
          ]}
          {...props}
        >
          {children}
          {topSpecular}
        </View>
      );
    }

    if (Platform.OS === 'ios') {
      return (
        <NativeBlurView
          blurType={dark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
          blurAmount={blurAmount}
          overlayColor={fill}
          reducedTransparencyFallbackColor={palette.surfaceElevated}
          style={[innerBase, style]}
          {...props}
        >
          {children}
          {topSpecular}
        </NativeBlurView>
      );
    }

    // Web: CSS backdrop-filter dengan fallback fill pekat.
    return (
      <View style={[innerBase, { backgroundColor: fill }, webGlassStyle, style]} {...props}>
        {children}
        {topSpecular}
      </View>
    );
  };

  return (
    <LinearGradient
      colors={[palette.glassGradientStart, palette.glassGradientMid, palette.glassGradientEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        {
          borderRadius,
          borderCurve: 'continuous',
          padding: 1,
          boxShadow: elevated ? shadows.raised : undefined,
        },
        containerStyle,
      ]}
    >
      {renderInner()}
    </LinearGradient>
  );
}
