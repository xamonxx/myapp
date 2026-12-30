import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { font } from '@/theme';
import { useShadcnTokens } from './tokens';

/**
 * Kontainer tab tersegmentasi gaya `ui.shadcn.com/docs/components/base/tabs`.
 */
export function Tabs({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[{ gap: 10 }, style]}>{children}</View>;
}

export function TabsList({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const tokens = useShadcnTokens();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          padding: 3,
          gap: 3,
          borderRadius: tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: tokens.muted,
          borderWidth: 1,
          borderColor: tokens.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function TabsTrigger({
  active,
  label,
  onPress,
  compact = false,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  compact?: boolean;
}) {
  const tokens = useShadcnTokens();
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      haptic={active ? false : 'selection'}
      scaleTo={0.97}
      dimTo={0.85}
      hitSlop={4}
      containerStyle={{ flex: 1 }}
      onPress={active ? undefined : onPress}
      style={{
        minHeight: compact ? 30 : 34,
        borderRadius: tokens.radius.sm,
        borderCurve: 'continuous',
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? tokens.card : 'transparent',
        borderWidth: active ? 1 : 0,
        borderColor: active ? tokens.border : 'transparent',
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          fontFamily: active ? font.semibold : font.medium,
          fontSize: compact ? 12 : 13,
          lineHeight: compact ? 16 : 18,
          color: active ? tokens.foreground : tokens.mutedForeground,
        }}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
