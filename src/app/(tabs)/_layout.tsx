import { Redirect, Tabs } from 'expo-router';
import { Easing } from 'react-native';

import { LiquidTabBar } from '@/components/liquid-tab-bar';
import { useAppStore } from '@/stores/app-store';
import { useResolvedTheme } from '@/theme';

export default function TabsLayout() {
  const { palette } = useResolvedTheme();
  const initialized = useAppStore((state) => state.initialized);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const locked = useAppStore((state) => state.locked);

  if (!initialized) return <Redirect href="/" />;
  if (!onboardingComplete) return <Redirect href="/onboarding" />;
  if (locked) return <Redirect href="/unlock" />;

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <LiquidTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: 150, easing: Easing.bezier(0.22, 1, 0.36, 1) } },
        sceneStyle: { backgroundColor: palette.canvas },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Ringkasan' }} />
      <Tabs.Screen name="transactions" options={{ title: 'Transaksi' }} />
      <Tabs.Screen name="debts" options={{ title: 'Utang' }} />
      <Tabs.Screen name="savings" options={{ title: 'Tabungan' }} />
      <Tabs.Screen name="assistant" options={{ title: 'Asisten' }} />
      <Tabs.Screen name="settings" options={{ title: 'Pengaturan' }} />
    </Tabs>
  );
}
