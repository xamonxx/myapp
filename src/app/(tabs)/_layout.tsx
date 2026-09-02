import { Tabs } from 'expo-router';
import { Easing } from 'react-native';

import { LiquidTabBar } from '@/components/liquid-tab-bar';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
      <Tabs
        backBehavior="history"
        tabBar={(props) => <LiquidTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          // Perpindahan tab menggeser scene sedikit ke arah tab tujuan, jadi
          // arah navigasinya terbaca. Sebelumnya `'none'`: layar berganti
          // seketika dan tidak ada yang menghubungkan tab yang ditekan dengan
          // isi yang muncul.
          animation: 'shift',
          transitionSpec: { animation: 'timing', config: { duration: 180, easing: Easing.out(Easing.cubic) } },
          sceneStyle: { backgroundColor: colors.background },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen name="dashboard" options={{ title: 'Ringkasan' }} />
        <Tabs.Screen name="transactions" options={{ title: 'Transaksi' }} />
        <Tabs.Screen name="debts" options={{ title: 'Utang' }} />
        <Tabs.Screen name="savings" options={{ title: 'Tabungan' }} />
        <Tabs.Screen name="settings" options={{ title: 'Pengaturan' }} />
      </Tabs>
  );
}
