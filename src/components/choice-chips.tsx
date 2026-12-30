import { ScrollView, View } from 'react-native';

import { font, innerRadius, radius, spacing, useResolvedTheme } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';
import { SlidingPillTrack } from './sliding-pill-track';

const PADDING = 3;

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { palette } = useResolvedTheme();

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      haptic={selected ? false : 'selection'}
      scaleTo={0.95}
      dimTo={0.82}
      hitSlop={4}
      onPress={selected ? undefined : onPress}
      style={{
        minHeight: 36,
        borderRadius: radius.full,
        borderCurve: 'continuous',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: selected ? palette.accentPrimary : palette.borderSubtle,
      }}
    >
      {selected ? (
        <View
          style={{
            minHeight: 34,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: spacing.md,
            backgroundColor: palette.accentPrimary,
          }}
        >
          <AppText
            variant="caption"
            numberOfLines={1}
            style={{
              color: palette.onAccent,
              fontFamily: font.semibold,
            }}
          >
            {label}
          </AppText>
        </View>
      ) : (
        <View
          style={{
            minHeight: 34,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: spacing.md,
            backgroundColor: palette.surfaceSecondary,
          }}
        >
          <AppText
            variant="caption"
            numberOfLines={1}
            style={{
              color: palette.textSecondary,
              fontFamily: font.medium,
            }}
          >
            {label}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}

/**
 * Untuk <= 3 pilihan pendek, memakai `SlidingPillTrack` GPU-native.
 * Untuk > 3 pilihan, merender chip horizontal gulir yang ringan.
 */
export function ChoiceChips<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { palette } = useResolvedTheme();
  const activeIndex = Math.max(0, items.findIndex((item) => item.value === value));

  if (items.length <= 3) {
    const pillRadius = innerRadius(radius.md, PADDING);
    return (
      <SlidingPillTrack
        count={items.length}
        activeIndex={activeIndex}
        outerRadius={radius.md}
        accessibilityRole="radiogroup"
      >
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <PressableScale
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              haptic={selected ? false : 'selection'}
              scaleTo={0.97}
              dimTo={0.82}
              hitSlop={6}
              containerStyle={{ flex: 1 }}
              onPress={selected ? undefined : () => onChange(item.value)}
              style={{
                minHeight: 36,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: spacing.xs,
                borderRadius: pillRadius,
              }}
            >
              <AppText
                numberOfLines={1}
                variant="caption"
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

  return (
    <View accessibilityRole="radiogroup">
      <ScrollView
        horizontal
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.xs }}
      >
        {items.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            selected={item.value === value}
            onPress={() => onChange(item.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}
