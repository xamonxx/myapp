import { useEffect } from 'react';
import { View, type ColorValue } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors, font, spacing, useResolvedTheme } from '@/theme';
import { SPRING_SILK } from '@/theme/motion';
import type { HealthStatus } from '@/utils/insights';
import { AppText } from './app-text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type FinancialHealthRingProps = {
  /** 0..100, atau null saat data belum cukup dinilai. */
  score: number | null;
  status: string;
  color: ColorValue;
  size?: number;
  thickness?: number;
};

export function FinancialHealthRing({ score, status, color, size = 96, thickness = 8 }: FinancialHealthRingProps) {
  const { dark, palette } = useResolvedTheme();
  const center = size / 2;
  const ringRadius = center - thickness / 2;
  const circumference = 2 * Math.PI * ringRadius;
  const targetProgress = score === null ? 0 : Math.min(1, Math.max(0, score / 100));
  const animatedProgress = useSharedValue(0);

  useEffect(() => {
    animatedProgress.set(withSpring(targetProgress, SPRING_SILK));
  }, [animatedProgress, targetProgress]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.get()),
  }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        score === null
          ? `Skor kesehatan keuangan belum tersedia. ${status}`
          : `Skor kesehatan keuangan ${score} dari 100. ${status}`
      }
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={center}
          cy={center}
          r={ringRadius}
          stroke={dark ? 'rgba(255, 255, 255, 0.08)' : palette.surfaceSecondary}
          strokeWidth={thickness}
          fill="none"
        />
        {score === null ? null : (
          <AnimatedCircle
            cx={center}
            cy={center}
            r={ringRadius}
            stroke={color}
            strokeWidth={thickness}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circumference}
            animatedProps={animatedCircleProps}
            transform={`rotate(-90 ${center} ${center})`}
          />
        )}
      </Svg>

      <View style={{ alignItems: 'center', paddingHorizontal: thickness }}>
        {score === null ? (
          <AppText variant="section" style={{ color: palette.textTertiary }}>
            —
          </AppText>
        ) : (
          <>
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{
                fontSize: Math.round(size * 0.31),
                lineHeight: Math.round(size * 0.35),
                fontFamily: font.bold,
                color,
                fontVariant: ['tabular-nums'],
              }}
            >
              {score}
            </AppText>
            <AppText variant="micro" style={{ marginTop: -2, color: palette.textTertiary }}>
              /100
            </AppText>
          </>
        )}
      </View>
    </View>
  );
}

export function HealthDeltaChip({ delta }: { delta: number | null }) {
  const { palette } = useResolvedTheme();
  if (delta === null) return null;
  const rising = delta > 0;
  const flat = delta === 0;
  const tone = flat ? palette.textSecondary : rising ? palette.positive : palette.negative;
  const label = flat ? 'Sama seperti bulan lalu' : `${rising ? '+' : ''}${delta} vs bulan lalu`;

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        minHeight: 24,
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: flat ? palette.surfaceSecondary : rising ? palette.positiveSoft : palette.negativeSoft,
        borderWidth: 1,
        borderColor: palette.borderSubtle,
      }}
    >
      <AppText variant="micro" numberOfLines={1} style={{ color: tone }}>
        {label}
      </AppText>
    </View>
  );
}

export function healthTone(status: HealthStatus) {
  if (status === 'healthy') return colors.positive;
  if (status === 'watch') return colors.warning;
  if (status === 'wasteful') return colors.negative;
  return colors.textTertiary;
}
