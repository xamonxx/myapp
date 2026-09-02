import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View, type ColorValue } from 'react-native';

import { colors, iconSize, radius } from '@/theme';
import { PressableScale } from './pressable-scale';

export function GlassIconButton({ icon, color, label, onPress, disabled = false }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: ColorValue; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <View style={{ width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle }}>
      <PressableScale
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        scaleTo={0.9}
        dimTo={0.66}
        onPress={onPress}
        containerStyle={{ flex: 1 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <MaterialCommunityIcons name={icon} size={iconSize.control} color={color} />
      </PressableScale>
    </View>
  );
}
