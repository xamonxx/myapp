import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAppStore } from '@/stores/app-store';
import { colors } from '@/theme';

export default function IndexRoute() {
  const initialized = useAppStore((state) => state.initialized);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const locked = useAppStore((state) => state.locked);
  if (!initialized) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.accent} /></View>;
  if (!onboardingComplete) return <Redirect href="/onboarding" />;
  if (locked) return <Redirect href="/unlock" />;
  return <Redirect href="/(tabs)/dashboard" />;
}
