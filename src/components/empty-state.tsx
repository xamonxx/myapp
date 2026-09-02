import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';

export function EmptyState({ icon, title, message }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; message: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.md, gap: spacing.xs }}>
      <View style={{ width: 72, height: 72, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(73,197,161,0.2)', transform: [{ rotate: '-4deg' }] }}>
        <View style={{ width: 50, height: 50, borderRadius: radius.lg, backgroundColor: 'rgba(73,197,161,0.12)', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '4deg' }] }}>
          <MaterialCommunityIcons name={icon} size={28} color={colors.accent} />
        </View>
      </View>
      <AppText variant="section" style={{ textAlign: 'center', marginTop: spacing.xs }}>{title}</AppText>
      <AppText variant="subhead" style={{ textAlign: 'center', maxWidth: 300 }}>{message}</AppText>
    </View>
  );
}
