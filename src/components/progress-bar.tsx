import { type ColorValue } from 'react-native';

import { Progress } from './ui/progress';

type ProgressBarProps = {
  /** 0..1. Nilai di luar rentang dijepit. */
  progress: number;
  color: ColorValue;
  track?: ColorValue;
  height?: number;
  label?: string;
};

export function ProgressBar({ progress, color, track, height = 6, label }: ProgressBarProps) {
  return <Progress value={progress} color={color} trackColor={track} height={height} label={label} />;
}
