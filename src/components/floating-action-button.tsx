import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable } from 'react-native';

import { colors, iconSize, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { FunctionalGlass } from './functional-glass';

export function FloatingActionButton({ label = 'Tambah', onPress }: { label?: string; onPress: () => void }) {
  return <FunctionalGlass interactive strength="strong" style={{ position: 'absolute', right: spacing.lg, bottom: spacing.lg, borderRadius: radius.full }}><Pressable accessibilityLabel={label} accessibilityRole="button" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); }} style={({ pressed }) => ({ minHeight: 54, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.74 : 1 })}><MaterialCommunityIcons name="plus" size={iconSize.action} color={colors.accent as string} /><AppText variant="headline" style={{ color: colors.accent }}>{label}</AppText></Pressable></FunctionalGlass>;
}
