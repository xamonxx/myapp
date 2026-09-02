import { View } from 'react-native';

import { colors, font, innerRadius, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

/** Jarak antara cangkang dan pilihan; menentukan lengkung dalamnya. */
const PADDING = 4;

/**
 * Segmented control ringkas untuk pilihan pendek seperti rentang grafik.
 * Permukaan solid menjaga kontrol stabil dan mudah dibaca.
 */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  const metrics = useMetrics();

  return (
    <View style={{ borderRadius: radius.md, padding: PADDING, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.borderSubtle }}>
      <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 2 }}>
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <PressableScale
              key={item.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              haptic={selected ? false : 'selection'}
              dimTo={0.7}
              hitSlop={6}
              containerStyle={{ flex: 1 }}
              onPress={selected ? undefined : () => onChange(item.value)}
              style={{
                minHeight: metrics.controlHeight - PADDING * 2,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: spacing.xs,
                borderRadius: innerRadius(radius.md, PADDING),
                borderCurve: 'continuous',
                backgroundColor: selected ? colors.surfaceSelected : 'transparent',
              }}
            >
              <AppText
                numberOfLines={1}
                variant="caption"
                style={{ color: selected ? colors.accentPrimary : colors.textSecondary, fontFamily: selected ? font.bold : font.medium }}
              >
                {item.label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
