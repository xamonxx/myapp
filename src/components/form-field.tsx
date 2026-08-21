import { TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, spacing, type } from '@/theme';
import { AppText } from './app-text';

export function FormField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</AppText>
      <TextInput
        placeholderTextColor={colors.secondaryLabel}
        selectionColor={colors.accent}
        style={[
          type.body,
          {
            minHeight: 50,
            borderWidth: 0,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            backgroundColor: colors.surfaceElevated,
            paddingHorizontal: spacing.md,
          },
        ]}
        {...props}
      />
    </View>
  );
}
