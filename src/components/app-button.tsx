import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';

const variants = {
  primary: { backgroundColor: colors.accent, color: colors.onAccent },
  secondary: { backgroundColor: colors.accentSoft, color: colors.accent },
  ghost: { backgroundColor: 'transparent', color: colors.accent },
  destructive: { backgroundColor: colors.dangerSoft, color: colors.expense },
} as const;

export function AppButton({
  title,
  variant = 'primary',
  loading = false,
  disabled = false,
  onPress,
  style,
}: {
  title: string;
  variant?: keyof typeof variants;
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 48,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.lg,
          backgroundColor: palette.backgroundColor,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={palette.color} /> : <AppText variant="headline" style={{ color: palette.color }}>{title}</AppText>}
    </Pressable>
  );
}
