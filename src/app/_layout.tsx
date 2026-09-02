import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from '@expo-google-fonts/geist';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { deleteDatabaseAsync, SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type Dispatch, type PropsWithChildren, type SetStateAction } from 'react';
import { Text, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { FeedbackHost } from '@/components/feedback-host';
import { StartupErrorScreen } from '@/components/startup-error-screen';
import { migrateDatabase } from '@/database/migrations';
import { AppBootstrap } from '@/providers/app-bootstrap';
import { removePin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { showConfirm } from '@/stores/feedback-store';
import { colors } from '@/theme';

const DATABASE_NAME = 'arus.db';

// Must run before the first React view mounts. Otherwise the native splash can
// disappear while bundled fonts are still loading and expose a blank window.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <StartupErrorScreen error={error} onRetry={retry} />;
}

function StartupLoadingScreen({ overlay = false }: { overlay?: boolean }) {
  return (
    <View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#173B30' }, overlay && { position: 'absolute', inset: 0, zIndex: 300 }]}>
      <Text accessibilityRole="header" style={{ color: '#FFFFFF', fontFamily: 'sans-serif', fontSize: 28, fontWeight: '700' }}>Arus</Text>
      <Text style={{ marginTop: 8, color: 'rgba(255,255,255,0.72)', fontFamily: 'sans-serif', fontSize: 14 }}>Menyiapkan data lokal…</Text>
    </View>
  );
}

function DatabaseReady({ children, setReady }: PropsWithChildren<{ setReady: Dispatch<SetStateAction<boolean>> }>) {
  useEffect(() => { setReady(true); }, [setReady]);
  return children;
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const initialized = useAppStore((state) => state.initialized);
  const locked = useAppStore((state) => state.locked);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const [databaseAttempt, setDatabaseAttempt] = useState(0);
  const [databaseError, setDatabaseError] = useState<Error | null>(null);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [resetting, setResetting] = useState(false);
  const handleDatabaseError = useCallback((error: Error) => {
    // expo-sqlite invokes onError while SQLiteProviderNonSuspense is rendering.
    // Defer the parent update so React never receives a cross-render setState.
    setTimeout(() => setDatabaseError((current) => current ?? error), 0);
  }, []);
  const sheetOptions = process.env.EXPO_OS === 'ios'
    ? { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetCornerRadius: 28, contentStyle: { backgroundColor: 'transparent' } }
    : { presentation: 'modal' as const, animation: 'slide_from_bottom' as const, animationDuration: 220, contentStyle: { backgroundColor: colors.background } };
  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontError, fontsLoaded]);
  if (!fontsLoaded && !fontError) {
    return <StartupLoadingScreen />;
  }
  if (fontError) {
    return <StartupErrorScreen error={fontError} />;
  }
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} translucent backgroundColor="transparent" />
        {databaseError ? (
          <StartupErrorScreen
            error={databaseError}
            busy={resetting}
            context="database"
            onRetry={() => {
              setDatabaseReady(false);
              useAppStore.getState().setInitialized(false);
              setDatabaseError(null);
              setDatabaseAttempt((attempt) => attempt + 1);
            }}
            onResetData={() => showConfirm({
              title: 'Reset data lokal?',
              message: 'Semua catatan keuangan dan PIN di perangkat ini dihapus permanen dan tidak bisa dikembalikan.',
              confirmText: 'Reset',
              destructive: true,
              onConfirm: () => {
                    setResetting(true);
                    Promise.all([deleteDatabaseAsync(DATABASE_NAME), removePin()])
                      .then(() => {
                        useAppStore.setState({ initialized: false, onboardingComplete: false, locked: false, hideAmounts: false });
                        setDatabaseReady(false);
                        setDatabaseError(null);
                        setDatabaseAttempt((attempt) => attempt + 1);
                      })
                      .catch((error: unknown) => setDatabaseError(error instanceof Error ? error : new Error('Reset data lokal gagal.')))
                      .finally(() => setResetting(false));
              },
            })}
          />
        ) : (
        <View style={{ flex: 1 }}>
        <SQLiteProvider key={databaseAttempt} databaseName={DATABASE_NAME} onInit={migrateDatabase} onError={handleDatabaseError}>
          <DatabaseReady setReady={setDatabaseReady}>
          <AppBootstrap>
            <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
              <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false, headerTransparent: false, headerStyle: { backgroundColor: colors.surfacePrimary }, headerTitleStyle: { fontFamily: 'Geist_600SemiBold' }, headerTintColor: colors.textPrimary, contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Protected guard={!initialized}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                </Stack.Protected>
                <Stack.Protected guard={initialized && !onboardingComplete}>
                <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
                </Stack.Protected>
                <Stack.Protected guard={initialized && onboardingComplete && locked}>
                <Stack.Screen name="unlock" options={{ headerShown: false, gestureEnabled: false }} />
                </Stack.Protected>
                <Stack.Protected guard={initialized && onboardingComplete && !locked}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="pin-setup" options={{ title: 'Atur PIN', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.65, 0.9] as [number, number] } : {}) }} />
                <Stack.Screen name="accounts" options={{ title: 'Rekening & saldo' }} />
                <Stack.Screen name="add-account" options={{ title: 'Tambah rekening', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.78, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="account/[id]" options={{ title: 'Atur rekening', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="analysis" options={{ title: 'Analisis' }} />
                <Stack.Screen name="add-transaction" options={{ title: 'Transaksi baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="add-debt" options={{ title: 'Catatan baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.85, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="debt/[id]" options={{ title: 'Rincian', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="add-savings" options={{ title: 'Target baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.8, 1] as [number, number] } : {}) }} />
                <Stack.Screen name="savings/[id]" options={{ title: 'Target tabungan', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
                </Stack.Protected>
              </Stack>
            </ThemeProvider>
          </AppBootstrap>
          </DatabaseReady>
        </SQLiteProvider>
        {!databaseReady ? <StartupLoadingScreen overlay /> : null}
        </View>
        )}
        <FeedbackHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
