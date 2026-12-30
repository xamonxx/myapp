import { font, innerRadius, radius, spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';
import { SlidingPillTrack } from './sliding-pill-track';

const PADDING = 3;

/**
 * Segmented control modern Vercel × Apple dengan kapsul aktif GPU-native.
 */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  label,
  compact = false,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  compact?: boolean;
}) {
  const { palette } = useResolvedTheme();
  const metrics = useMetrics();
  const activeIndex = Math.max(0, items.findIndex((item) => item.value === value));

  const height = compact ? 30 : Math.max(36, metrics.controlHeight - PADDING * 2);
  const outerRadius = compact ? radius.sm : radius.md;
  const pillRadius = innerRadius(outerRadius, PADDING);

  return (
    <SlidingPillTrack
      count={items.length}
      activeIndex={activeIndex}
      outerRadius={outerRadius}
      accessibilityRole="tablist"
      accessibilityLabel={label}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <PressableScale
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item.label}
            haptic={selected ? false : 'selection'}
            scaleTo={0.97}
            dimTo={0.82}
            hitSlop={6}
            containerStyle={{ flex: 1 }}
            onPress={selected ? undefined : () => onChange(item.value)}
            style={{
              minHeight: height,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: spacing.xs,
              borderRadius: pillRadius,
            }}
          >
            <AppText
              numberOfLines={1}
              variant={compact ? 'micro' : 'caption'}
              style={{
                color: selected ? palette.textPrimary : palette.textSecondary,
                fontFamily: selected ? font.semibold : font.medium,
              }}
            >
              {item.label}
            </AppText>
          </PressableScale>
        );
      })}
    </SlidingPillTrack>
  );
}
