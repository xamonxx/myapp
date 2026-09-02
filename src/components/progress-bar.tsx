import { View, type ColorValue } from 'react-native';

import { colors, radius } from '@/theme';

type ProgressBarProps = {
  /** 0..1. Nilai di luar rentang dijepit. */
  progress: number;
  color: ColorValue;
  track?: ColorValue;
  height?: number;
  label?: string;
};

export function ProgressBar({ progress, color, track = colors.separator, height = 6, label }: ProgressBarProps) {
  const target = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={{ height, borderRadius: radius.full, backgroundColor: track, overflow: 'hidden' }}
    >
      <View style={{ width: `${target * 100}%`, height: '100%', backgroundColor: color, borderRadius: radius.full }} />
    </View>
  );
}
