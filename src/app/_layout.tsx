import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router/stack';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { migrateDatabase } from '@/database/migrations';
import { AppBootstrap } from '@/providers/app-bootstrap';

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SQLiteProvider databaseName="arus.db" onInit={migrateDatabase}>
      <AppBootstrap>
        <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false, headerTransparent: true, headerBlurEffect: 'regular' }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="unlock" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="pin-setup" options={{ title: 'Atur PIN', presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.65, 0.9] }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="add-transaction" options={{ title: 'Transaksi baru', presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.9, 1] }} />
            <Stack.Screen name="add-debt" options={{ title: 'Catatan baru', presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.85, 1] }} />
            <Stack.Screen name="debt/[id]" options={{ title: 'Rincian', presentation: 'modal' }} />
            <Stack.Screen name="add-savings" options={{ title: 'Target baru', presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.8, 1] }} />
            <Stack.Screen name="savings/[id]" options={{ title: 'Target tabungan', presentation: 'modal' }} />
          </Stack>
        </ThemeProvider>
      </AppBootstrap>
    </SQLiteProvider>
  );
}
