import { ScrollView, View } from 'react-native';

import { colors, font, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

function Chip({ label, selected, stretch, onPress }: { label: string; selected: boolean; stretch: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      haptic={selected ? false : 'selection'}
      scaleTo={0.97}
      dimTo={0.7}
      containerStyle={{ flexGrow: stretch ? 1 : 0 }}
      onPress={selected ? undefined : onPress}
      style={{ flexGrow: stretch ? 1 : 0 }}
    >
      <View style={{ minHeight: 44, minWidth: stretch ? 118 : undefined, justifyContent: 'center', alignItems: 'center', borderRadius: radius.md, borderCurve: 'continuous', paddingHorizontal: spacing.md, backgroundColor: selected ? colors.accentSoft : 'transparent', borderWidth: 1, borderColor: selected ? 'rgba(73,197,161,0.22)' : 'transparent', opacity: selected ? 1 : 0.66 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <AppText variant="subhead" numberOfLines={1} style={{ color: selected ? colors.accent : colors.secondaryLabel, fontFamily: selected ? font.bold : font.medium }}>{label}</AppText>
          {selected ? <View style={{ width: 5, height: 5, borderRadius: radius.full, backgroundColor: colors.accent }} /> : null}
        </View>
      </View>
    </PressableScale>
  );
}

export function ChoiceChips<T extends string>({ items, value, onChange }: { items: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  const stretch = items.length <= 3;
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' }}>
      <ScrollView horizontal bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: spacing.xxs, gap: spacing.xxs, flexGrow: 1 }}>
        {items.map((item) => (
          <Chip key={item.value} label={item.label} selected={item.value === value} stretch={stretch} onPress={() => onChange(item.value)} />
        ))}
      </ScrollView>
    </View>
  );
}
