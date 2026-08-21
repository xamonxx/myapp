import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { FunctionalGlass } from './functional-glass';

export function ChoiceChips<T extends string>({ items, value, onChange }: { items: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <FunctionalGlass interactive strength="regular" style={{ borderRadius: radius.lg, boxShadow: 'none' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: spacing.xxs, gap: spacing.xxs, flexGrow: 1 }}>
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { if (!selected) Haptics.selectionAsync(); onChange(item.value); }} style={({ pressed }) => ({ minHeight: 42, minWidth: items.length <= 3 ? 118 : undefined, flexGrow: items.length <= 3 ? 1 : 0, justifyContent: 'center', alignItems: 'center', borderRadius: radius.md, borderCurve: 'continuous', paddingHorizontal: spacing.md, backgroundColor: selected ? colors.surfaceElevated : 'transparent', boxShadow: selected ? '0 2px 8px rgba(21,35,39,0.09)' : 'none', transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.72 : selected ? 1 : 0.64 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}><AppText variant="subhead" style={{ color: selected ? colors.label : colors.secondaryLabel, fontWeight: selected ? '600' : '500' }}>{item.label}</AppText>{selected ? <View style={{ width: 5, height: 5, borderRadius: radius.full, backgroundColor: colors.accent }} /> : null}</View>
            </Pressable>
          );
        })}
      </ScrollView>
    </FunctionalGlass>
  );
}
