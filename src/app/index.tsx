import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { useResolvedTheme } from '@/theme';

export default function IndexRoute() {
  const { palette } = useResolvedTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.canvas }}>
      <AppText variant="subhead" style={{ color: palette.textSecondary }}>Menyiapkan Arus…</AppText>
    </View>
  );
}
