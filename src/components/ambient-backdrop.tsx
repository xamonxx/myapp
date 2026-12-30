import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { useResolvedTheme } from '@/theme';

/**
 * Latar belakang bersih ala shadcn/ui Zinc dengan gradien netral super halus.
 */
export function AmbientBackdrop() {
  const { dark } = useResolvedTheme();
  const topTint = dark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(9, 9, 11, 0.02)';

  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      <LinearGradient
        colors={[topTint, 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.35 }}
        style={{ position: 'absolute', inset: 0 }}
      />
    </View>
  );
}
