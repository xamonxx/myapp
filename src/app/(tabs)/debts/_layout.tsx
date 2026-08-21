import { Stack } from 'expo-router/stack';

export default function Layout() {
  return <Stack screenOptions={{ headerLargeTitle: true, headerTransparent: true, headerShadowVisible: false, headerBlurEffect: 'regular' }}><Stack.Screen name="index" options={{ title: 'Utang & piutang' }} /></Stack>;
}
