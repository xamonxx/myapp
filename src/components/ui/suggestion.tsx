import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Glyph } from '@/theme/icons';
import { Button } from './button';

/**
 * Daftar prompt siap klik gaya `ui.shadcn.com/docs/ai-elements/base/suggestion`.
 */
export function Suggestions({
  horizontal = false,
  style,
  children,
}: {
  horizontal?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  if (horizontal) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        style={style}
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }, style]}>
      {children}
    </View>
  );
}

export function Suggestion({
  label,
  icon,
  onPress,
  fullWidth = false,
}: {
  label: string;
  icon?: Glyph;
  onPress: () => void;
  fullWidth?: boolean;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      icon={icon}
      rounded={!fullWidth}
      accessibilityLabel={label}
      onPress={onPress}
      containerStyle={fullWidth ? { width: '100%' } : undefined}
      style={fullWidth ? { justifyContent: 'flex-start', paddingHorizontal: 14, minHeight: 40 } : { paddingHorizontal: 12 }}
    >
      {label}
    </Button>
  );
}
