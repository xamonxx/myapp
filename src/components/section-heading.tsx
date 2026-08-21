import { View } from 'react-native';

import { spacing } from '@/theme';
import { AppText } from './app-text';

export function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
      <AppText variant="section">{title}</AppText>
      {action}
    </View>
  );
}
