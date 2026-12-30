import { ProgressiveBlurView } from '@sbaiahmed1/react-native-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, View, type ViewStyle } from 'react-native';

import { useResolvedTheme } from '@/theme';

type ProgressiveEdgeBlurProps = {
  position: 'top' | 'bottom';
  height?: number;
  maxBlur?: number;
  zIndex?: number;
};

/**
 * Kurva gradasi kubik (`t^3`) dengan bantalan 0% alpha di tepi dalam (~10% ujung konten)
 * agar tidak pernah menyisakan garis potong (Mach band / hard seam).
 */
const TOP_LOCATIONS = [0, 0.12, 0.24, 0.38, 0.52, 0.66, 0.80, 0.92, 1] as const;
const TOP_ALPHAS = [0.76, 0.60, 0.42, 0.26, 0.14, 0.055, 0.015, 0.002, 0] as const;

const BOTTOM_LOCATIONS = [0, 0.08, 0.20, 0.34, 0.48, 0.62, 0.76, 0.88, 1] as const;
const BOTTOM_ALPHAS = [0, 0.002, 0.015, 0.055, 0.14, 0.28, 0.46, 0.66, 0.82] as const;

const WEB_LAYERS_TOP = [
  { blur: 0.25, heightPct: 100, fadeStopPct: 86 },
  { blur: 0.35, heightPct: 80, fadeStopPct: 82 },
  { blur: 0.45, heightPct: 62, fadeStopPct: 78 },
  { blur: 0.6, heightPct: 46, fadeStopPct: 74 },
  { blur: 0.8, heightPct: 32, fadeStopPct: 70 },
  { blur: 1.0, heightPct: 18, fadeStopPct: 66 },
] as const;

const WEB_LAYERS_BOTTOM = [
  { blur: 0.25, heightPct: 100, startZeroPct: 14 },
  { blur: 0.35, heightPct: 80, startZeroPct: 18 },
  { blur: 0.5, heightPct: 62, startZeroPct: 22 },
  { blur: 0.7, heightPct: 46, startZeroPct: 26 },
  { blur: 0.9, heightPct: 32, startZeroPct: 30 },
  { blur: 1.2, heightPct: 18, startZeroPct: 34 },
] as const;

/**
 * Progressive edge blur tipis & seamless (gaya gradasi tanpa garis potong):
 * - Web: 6 lapis `backdrop-filter` mikro bertangga halus (maks ~1px per lapis) dengan
 *   mask gradasi ke alpha 0% + scrim kanvas 9-stop; tetap halus tanpa garis tajam
 *   bahkan di simulator/GPU yang membypass alpha mask pada backdrop-filter.
 * - iOS/Android: `ProgressiveBlurView` ringan (`startOffset={0}`) + gradasi kanvas.
 */
export function ProgressiveEdgeBlur({
  position,
  height = 42,
  maxBlur = 3,
  zIndex = 12,
}: ProgressiveEdgeBlurProps) {
  const { dark, palette } = useResolvedTheme();
  const isTop = position === 'top';

  const anchorStyle: ViewStyle = isTop
    ? { position: 'absolute', top: 0, left: 0, right: 0, height, zIndex }
    : { position: 'absolute', bottom: 0, left: 0, right: 0, height, zIndex };

  const rgb = dark ? '9,9,11' : '250,250,250';
  const alphas = isTop ? TOP_ALPHAS : BOTTOM_ALPHAS;
  const locations = isTop ? TOP_LOCATIONS : BOTTOM_LOCATIONS;
  const scrimColors = alphas.map((alpha) => `rgba(${rgb},${alpha})`) as unknown as readonly [
    string,
    string,
    ...string[],
  ];

  if (Platform.OS === 'web') {
    const layers = isTop ? WEB_LAYERS_TOP : WEB_LAYERS_BOTTOM;
    return (
      <View pointerEvents="none" style={anchorStyle}>
        {layers.map((layer, index) => {
          const maskValue = isTop
            ? `linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.45) ${Math.round((layer as typeof WEB_LAYERS_TOP[number]).fadeStopPct * 0.5)}%, rgba(0,0,0,0) ${(layer as typeof WEB_LAYERS_TOP[number]).fadeStopPct}%, rgba(0,0,0,0) 100%)`
            : `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) ${(layer as typeof WEB_LAYERS_BOTTOM[number]).startZeroPct}%, rgba(0,0,0,0.45) ${Math.round(((layer as typeof WEB_LAYERS_BOTTOM[number]).startZeroPct + 100) * 0.5)}%, rgba(0,0,0,1) 100%)`;
          const webLayer = {
            position: 'absolute',
            left: 0,
            right: 0,
            ...(isTop ? { top: 0 } : { bottom: 0 }),
            height: `${layer.heightPct}%`,
            backdropFilter: `blur(${layer.blur}px)`,
            WebkitBackdropFilter: `blur(${layer.blur}px)`,
            maskImage: maskValue,
            WebkitMaskImage: maskValue,
          } as unknown as ViewStyle;
          return <View key={`pblur-${index}`} style={webLayer} />;
        })}
        <LinearGradient
          colors={scrimColors}
          locations={locations}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ position: 'absolute', inset: 0 }}
        />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={anchorStyle}>
      {Platform.OS === 'ios' ? (
        <ProgressiveBlurView
          blurType={dark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
          blurAmount={maxBlur}
          direction={isTop ? 'blurredTopClearBottom' : 'blurredBottomClearTop'}
          startOffset={0}
          reducedTransparencyFallbackColor={palette.canvas}
          style={{ position: 'absolute', inset: 0 }}
        />
      ) : null}
      <LinearGradient
        colors={scrimColors}
        locations={locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
      />
    </View>
  );
}
