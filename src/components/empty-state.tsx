import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

import { colors, spacing } from '@/theme';
import { AppText } from './app-text';

export function EmptyState({ icon, title, message }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; message: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm }}>
      <MaterialCommunityIcons name={icon} size={34} color={colors.secondaryLabel} />
      <AppText variant="headline" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText variant="subhead" style={{ textAlign: 'center' }}>{message}</AppText>
    </View>
  );
}
