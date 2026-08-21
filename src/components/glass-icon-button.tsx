import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, type ColorValue } from 'react-native';

import { iconSize, radius } from '@/theme';
import { FunctionalGlass } from './functional-glass';

export function GlassIconButton({ icon, color, label, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: ColorValue; label: string; onPress: () => void }) {
  return <FunctionalGlass interactive style={{ width: 46, height: 46, borderRadius: radius.full }}><Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={6} onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }], opacity: pressed ? 0.68 : 1 })}><MaterialCommunityIcons name={icon} size={iconSize.control} color={color} /></Pressable></FunctionalGlass>;
}
