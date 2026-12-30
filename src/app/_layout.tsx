import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from '@expo-google-fonts/geist';
import { Stack, router, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type Dispatch, type PropsWithChildren, type SetStateAction } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { FeedbackHost } from '@/components/feedback-host';
import { PressableScale } from '@/components/pressable-scale';
import { StartupErrorScreen } from '@/components/startup-error-screen';
import { migrateDatabase } from '@/database/migrations';
import { AppBootstrap } from '@/providers/app-bootstrap';
import {
  DEFAULT_DATABASE_NAME,
  acquireWebSqliteLock,
  clearWebSqliteReloadGuard,
  consumeWebSqliteAutoReloadBudget,
  createWebTabCoordinator,
  isWebSqliteStandby,
  reloadWebApp,
  resetLocalDeviceData,
  setWebSqliteStandby,
  shouldReloadForDatabaseRetry,
} from '@/services/local-data-reset-service';
import { ensureNotificationHandler, extractNotificationRoute } from '@/services/notification-service';
import { useAppStore } from '@/stores/app-store';
import { showConfirm } from '@/stores/feedback-store';
import { useNotificationStore } from '@/stores/notification-store';
import { applyThemeMode, font, radius, spacing, useResolvedTheme } from '@/theme';
import { EXIT_SOFT } from '@/theme/motion';

const DATABASE_NAME = DEFAULT_DATABASE_NAME;

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <StartupErrorScreen error={error} onRetry={retry} />;
}

function StartupLoadingScreen({ overlay = false }: { overlay?: boolean }) {
  const { palette } = useResolvedTheme();
  const Container = overlay ? Animated.View : View;
  return (
    <Container
      {...(overlay ? { exiting: EXIT_SOFT } : {})}
      style={[
        { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.canvas },
        overlay && { position: 'absolute', inset: 0, zIndex: 300 },
      ]}
    >
      <View style={{ width: 44, height: 44, borderRadius: 12, borderCurve: 'continuous', backgroundColor: palette.surfacePrimary, borderWidth: 1, borderColor: palette.borderSubtle, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <Text style={{ color: palette.textPrimary, fontSize: 19, fontWeight: '700' }}>A</Text>
      </View>
      <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: 'sans-serif', fontSize: 22, fontWeight: '700', letterSpacing: -0.4 }}>
        Arus
      </Text>
      <Text style={{ marginTop: 6, color: palette.textSecondary, fontFamily: 'sans-serif', fontSize: 13 }}>
        Menyiapkan data lokal…
      </Text>
    </Container>
  );
}

function DatabaseReady({ children, setReady }: PropsWithChildren<{ setReady: Dispatch<SetStateAction<boolean>> }>) {
  useEffect(() => { setReady(true); }, [setReady]);
  return children;
}

function StackHeader({
  options,
  back,
  navigation,
}: {
  options: { title?: string; headerTitle?: unknown };
  back?: { title?: string };
  navigation: { goBack: () => void; canGoBack?: () => boolean };
}) {
  const { palette } = useResolvedTheme();
  const insets = useSafeAreaInsets();
  const title = typeof options.headerTitle === 'string' ? options.headerTitle : options.title ?? '';

  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: palette.surfacePrimary,
        borderBottomWidth: 1,
        borderBottomColor: palette.borderSubtle,
      }}
    >
      <View
        style={{
          height: 52,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: spacing.sm,
          gap: spacing.xs,
        }}
      >
        {back ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            scaleTo={0.9}
            hitSlop={8}
            onPress={() => {
              if (navigation.canGoBack && !navigation.canGoBack()) {
                router.replace('/(tabs)/dashboard');
                return;
              }
              navigation.goBack();
            }}
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppIcon name="chevron-left" size={22} color={palette.textPrimary} />
          </PressableScale>
        ) : null}
        <AppText
          variant="headline"
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: 16,
            fontFamily: font.semibold,
            color: palette.textPrimary,
          }}
        >
          {title}
        </AppText>
      </View>
    </View>
  );
}

// SQLiteProvider memoizes its children. Subscribe inside the provider so
// unlocking, onboarding and theme changes update the navigator immediately.
function AppNavigator() {
  const { dark, palette } = useResolvedTheme();
  const initialized = useAppStore((state) => state.initialized);
  const locked = useAppStore((state) => state.locked);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const stackState = !initialized ? 'startup' : !onboardingComplete ? 'onboarding' : locked ? 'locked' : 'app';
  const sheetOptions =
    process.env.EXPO_OS === 'ios'
      ? { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetCornerRadius: 26, contentStyle: { backgroundColor: 'transparent' } }
      : { presentation: 'modal' as const, animation: 'slide_from_bottom' as const, animationDuration: 240, contentStyle: { backgroundColor: palette.canvas } };

  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme.colors : DefaultTheme.colors),
      background: palette.canvas,
      card: palette.surfacePrimary,
      text: palette.textPrimary,
      border: palette.borderSubtle,
      primary: palette.accentPrimary,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <Stack
        key={stackState}
        screenOptions={{
          headerShown: false,
          animation: process.env.EXPO_OS === 'ios' ? 'default' : 'fade_from_bottom',
          animationDuration: 210,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTransparent: false,
          statusBarStyle: dark ? 'light' : 'dark',
          headerStyle: { backgroundColor: palette.surfacePrimary },
          headerTitleStyle: { fontFamily: 'Geist_600SemiBold', fontSize: 16, color: palette.textPrimary },
          headerTintColor: palette.textPrimary,
          ...(process.env.EXPO_OS !== 'ios' ? { header: (props) => <StackHeader {...props} /> } : {}),
          contentStyle: { backgroundColor: palette.canvas },
        }}
      >
        <Stack.Protected guard={stackState === 'startup'}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={stackState === 'onboarding'}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={stackState === 'locked'}>
          <Stack.Screen name="unlock" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={stackState === 'app'}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="pin-setup" options={{ headerShown: true, title: 'Atur PIN', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.65, 0.9] as [number, number] } : {}) }} />
          <Stack.Screen name="accounts" options={{ headerShown: true, title: 'Rekening & saldo', header: (props) => <StackHeader {...props} /> }} />
          <Stack.Screen name="add-account" options={{ headerShown: true, title: 'Tambah rekening', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.78, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="account/[id]" options={{ headerShown: true, title: 'Atur rekening', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="analysis" options={{ headerShown: true, title: 'Analisis', header: (props) => <StackHeader {...props} /> }} />
          <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Notifikasi', header: (props) => <StackHeader {...props} /> }} />
          <Stack.Screen name="add-transaction" options={{ headerShown: true, title: 'Transaksi baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="add-debt" options={{ headerShown: true, title: 'Catatan baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.85, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="debt/[id]" options={{ headerShown: true, title: 'Rincian', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="add-savings" options={{ headerShown: true, title: 'Target baru', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.8, 1] as [number, number] } : {}) }} />
          <Stack.Screen name="savings/[id]" options={{ headerShown: true, title: 'Target tabungan', ...sheetOptions, ...(process.env.EXPO_OS === 'ios' ? { sheetAllowedDetents: [0.9, 1] as [number, number] } : {}) }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const { dark } = useResolvedTheme();
  const initialized = useAppStore((state) => state.initialized);
  const locked = useAppStore((state) => state.locked);
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const [databaseAttempt, setDatabaseAttempt] = useState(0);
  const [databaseError, setDatabaseError] = useState<Error | null>(null);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [webStandby, setWebStandby] = useState(() => Platform.OS === 'web' && isWebSqliteStandby());
  const [webLockReady, setWebLockReady] = useState(Platform.OS !== 'web');
  const [resetting, setResetting] = useState(false);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webLockReleaseRef = useRef<(() => void) | null>(null);
  const webLockHeldRef = useRef(false);

  useEffect(() => {
    if (databaseReady) {
      clearWebSqliteReloadGuard();
      setWebSqliteStandby(false);
    }
  }, [databaseReady]);

  useEffect(() => {
    if (Platform.OS !== 'web' || webStandby) return undefined;
    let active = true;
    webLockHeldRef.current = false;
    setWebLockReady(false);

    const coordinator = createWebTabCoordinator({
      hasLock: () => webLockHeldRef.current,
      onYieldRequested: () => {
        if (!active) return;
        active = false;
        // `AccessHandlePoolVFS` menahan file handle OPFS di Web Worker sampai halaman/worker
        // benar-benar berhenti. Simpan mode standby lalu reload agar worker lama mati dan
        // melepas OPFS sekaligus Web Lock secara atomik ke tab baru yang mengambil alih.
        setWebSqliteStandby(true);
        reloadWebApp();
      },
    });

    const onPageHide = () => {
      webLockHeldRef.current = false;
      webLockReleaseRef.current?.();
      webLockReleaseRef.current = null;
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onPageHide);
    }

    coordinator.claimOwnership();

    void acquireWebSqliteLock({ timeoutMs: 4000 }).then(({ acquired, release }) => {
      if (!active) {
        release();
        return;
      }
      webLockReleaseRef.current = release;
      if (acquired) {
        webLockHeldRef.current = true;
        setWebLockReady(true);
      } else {
        setDatabaseError((current) =>
          current ?? new Error('Database SQLite web sedang dipakai oleh tab Arus lain.'),
        );
      }
    });

    return () => {
      active = false;
      webLockHeldRef.current = false;
      coordinator.close();
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onPageHide);
      }
      webLockReleaseRef.current?.();
      webLockReleaseRef.current = null;
    };
  }, [databaseAttempt, webStandby]);

  useEffect(() => () => {
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
  }, []);

  const handleDatabaseError = useCallback((error: Error) => {
    // Di Web, jika VFS/AccessHandle worker terlanjur gagal, remount in-process akan
    // memakai worker yang sama dan selalu melempar `Invalid VFS state`. Satu reload
    // bersih menggantikan worker; bila tetap gagal berarti tab lain memang terbuka.
    if (shouldReloadForDatabaseRetry(error) && consumeWebSqliteAutoReloadBudget()) {
      webLockReleaseRef.current?.();
      webLockReleaseRef.current = null;
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = setTimeout(() => {
        reloadWebApp();
      }, 550);
      return;
    }
    setTimeout(() => setDatabaseError((current) => current ?? error), 0);
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontError, fontsLoaded]);

  const pendingNotification = useRef<Href | null>(null);
  const navigationReady = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ensureNotificationHandler();
    const handleResponse = (response: Notifications.NotificationResponse | null) => {
      const target = extractNotificationRoute(response);
      if (!target) return;
      Notifications.clearLastNotificationResponse();
      const state = useAppStore.getState();
      if (navigationReady.current && state.initialized && state.onboardingComplete && !state.locked) {
        router.push(target as Href);
      } else {
        pendingNotification.current = target as Href;
      }
    };
    handleResponse(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => subscription.remove();
  }, []);

  const backgroundedAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background') {
        backgroundedAtRef.current = Date.now();
        return;
      }
      if (nextState === 'active') {
        const backgroundedAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        const state = useAppStore.getState();
        if (backgroundedAt && Date.now() - backgroundedAt >= 60_000 && state.initialized && state.onboardingComplete && !state.locked) {
          if (state.pinEnabled) state.setLocked(true);
        }
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (databaseError || !databaseReady || !initialized) return;
    const timeout = setTimeout(() => {
      if (!useAppStore.getState().initialized) return;
      if (!onboardingComplete) router.replace('/onboarding');
      else if (locked) router.replace('/unlock');
      else {
        router.replace('/(tabs)/dashboard');
        navigationReady.current = true;
        if (pendingNotification.current) {
          router.push(pendingNotification.current);
          pendingNotification.current = null;
        }
      }
    }, 0);
    return () => {
      navigationReady.current = false;
      clearTimeout(timeout);
    };
  }, [databaseError, databaseReady, initialized, locked, onboardingComplete]);

  if (!fontsLoaded && !fontError) return <StartupLoadingScreen />;
  if (fontError) return <StartupErrorScreen error={fontError} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          {webStandby ? (
            <StartupErrorScreen
              error={new Error('Arus aktif di tab lain.')}
              context="standby"
              actionLabel="Gunakan di tab ini"
              message="Untuk mencegah penyimpanan SQLite browser terkunci, hanya satu tab Arus yang aktif dalam satu waktu. Kamu bisa mengambil alih lagi di tab ini kapan saja."
              onRetry={() => {
                setWebSqliteStandby(false);
                clearWebSqliteReloadGuard();
                setDatabaseReady(false);
                setDatabaseError(null);
                setWebStandby(false);
                setDatabaseAttempt((attempt) => attempt + 1);
              }}
            />
          ) : databaseError ? (
            <StartupErrorScreen
              error={databaseError}
              busy={resetting}
              context="database"
              message={
                shouldReloadForDatabaseRetry(databaseError)
                  ? 'Penyimpanan SQLite web sedang dipakai atau tidak konsisten. Tutup tab Arus lain bila ada; Coba lagi akan memuat ulang aplikasi. Reset data lokal menghapus data browser, PIN, dan konfigurasi AI di perangkat ini.'
                  : undefined
              }
              onRetry={() => {
                clearWebSqliteReloadGuard();
                webLockReleaseRef.current?.();
                webLockReleaseRef.current = null;
                if (shouldReloadForDatabaseRetry(databaseError)) {
                  reloadWebApp();
                  return;
                }
                setDatabaseReady(false);
                useAppStore.getState().setInitialized(false);
                setDatabaseError(null);
                setDatabaseAttempt((attempt) => attempt + 1);
              }}
              onResetData={() =>
                showConfirm({
                  title: 'Reset data lokal?',
                  message: 'Semua catatan keuangan, PIN, dan konfigurasi AI di perangkat ini dihapus permanen dan tidak bisa dikembalikan.',
                  confirmText: 'Reset',
                  destructive: true,
                  onConfirm: () => {
                    setResetting(true);
                    webLockReleaseRef.current?.();
                    webLockReleaseRef.current = null;
                    resetLocalDeviceData(DATABASE_NAME)
                      .then(() => {
                        applyThemeMode('dark');
                        useAppStore.setState({ initialized: false, onboardingComplete: false, locked: false, pinEnabled: false, hideAmounts: false, themeMode: 'dark' });
                        useNotificationStore.getState().reset();
                        if (Platform.OS !== 'web') {
                          void Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
                          setDatabaseReady(false);
                          setDatabaseError(null);
                          setDatabaseAttempt((attempt) => attempt + 1);
                          return;
                        }
                        clearWebSqliteReloadGuard();
                        reloadWebApp();
                      })
                      .catch((error: unknown) => setDatabaseError(error instanceof Error ? error : new Error('Reset data lokal gagal.')))
                      .finally(() => setResetting(false));
                  },
                })
              }
            />
          ) : (
            <View style={{ flex: 1 }}>
              {webLockReady ? (
                <SQLiteProvider key={databaseAttempt} databaseName={DATABASE_NAME} onInit={migrateDatabase} onError={handleDatabaseError}>
                <DatabaseReady setReady={setDatabaseReady}>
                  <AppBootstrap>
                    <AppNavigator />
                  </AppBootstrap>
                </DatabaseReady>
                </SQLiteProvider>
              ) : null}
              {!databaseReady ? <StartupLoadingScreen overlay /> : null}
            </View>
          )}
          <FeedbackHost />
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
