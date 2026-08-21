import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <NativeTabs tintColor={colors.accent} iconColor={{ default: colors.secondaryLabel, selected: colors.accent }} labelStyle={{ default: { color: colors.secondaryLabel, fontSize: 11, fontWeight: '500' }, selected: { color: colors.accent, fontSize: 11, fontWeight: '600' } }} backgroundColor={process.env.EXPO_OS === 'ios' ? 'transparent' : colors.surface} blurEffect="systemChromeMaterial" shadowColor="transparent" minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="dashboard">
        <NativeTabs.Trigger.Icon sf="rectangle.3.group.fill" md="dashboard" />
        <NativeTabs.Trigger.Label>Ringkasan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="transactions">
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle.fill" md="receipt_long" />
        <NativeTabs.Trigger.Label>Transaksi</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="debts">
        <NativeTabs.Trigger.Icon sf="arrow.left.arrow.right.circle.fill" md="swap_horiz" />
        <NativeTabs.Trigger.Label>Utang</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="savings">
        <NativeTabs.Trigger.Icon sf="target" md="savings" />
        <NativeTabs.Trigger.Label>Tabungan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
        <NativeTabs.Trigger.Label>Pengaturan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
