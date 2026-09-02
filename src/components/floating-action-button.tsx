import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { colors, iconSize, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';
import { useScreenInsets } from './screen-scaffold';

type FloatingActionButtonProps = {
  label?: string;
  onPress: () => void;
};

export function FloatingActionButton({ label = 'Tambah', onPress }: FloatingActionButtonProps) {
  const { fabBottom } = useScreenInsets();

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', zIndex: 20, right: spacing.lg, bottom: fabBottom }}
    >
      <View style={{ borderRadius: radius.md, backgroundColor: colors.accentPrimary, overflow: 'hidden' }}>
        <PressableScale
          accessibilityLabel={`${label} baru`}
          accessibilityHint="Membuka formulir pencatatan"
          accessibilityRole="button"
          haptic="light"
          debounceMs={700}
          scaleTo={0.96}
          onPress={onPress}
          style={{ minHeight: 56, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs }}
        >
          <View style={{ width: 30, height: 30, borderRadius: radius.sm, backgroundColor: 'rgba(13,16,20,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="plus" size={iconSize.control} color={colors.onAccent} />
          </View>
          <AppText variant="headline" style={{ color: colors.onAccent }}>{label}</AppText>
        </PressableScale>
      </View>
    </View>
  );
}
