import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

export function DataLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl }}>
      <View style={{ width: 56, height: 56, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name="cloud-off-outline" size={26} color={colors.warning} />
      </View>
      <AppText variant="section" style={{ textAlign: 'center' }}>Data belum dapat dimuat</AppText>
      <AppText variant="subhead" style={{ textAlign: 'center' }}>Catatan tetap aman. Coba muat ulang halaman.</AppText>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Muat ulang"
        scaleTo={0.95}
        onPress={onRetry}
        style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.full, backgroundColor: colors.accentSoft }}
      >
        <AppText variant="headline" style={{ color: colors.accent }}>Muat ulang</AppText>
      </PressableScale>
    </View>
  );
}
