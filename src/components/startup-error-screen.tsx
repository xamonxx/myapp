import { Pressable, ScrollView, View } from 'react-native';

import { radius, spacing, useResolvedTheme } from '@/theme';
import { AppText } from './app-text';

type StartupErrorScreenProps = {
  error: Error;
  busy?: boolean;
  context?: 'app' | 'database' | 'startup' | 'standby';
  message?: string;
  actionLabel?: string;
  onRetry?: () => void;
  onResetData?: () => void;
};

export function StartupErrorScreen({
  error,
  busy = false,
  context = 'app',
  message,
  actionLabel = 'Coba lagi',
  onRetry,
  onResetData,
}: StartupErrorScreenProps) {
  const { colors } = useResolvedTheme();
  const title =
    context === 'standby'
      ? 'Arus aktif di tab lain'
      : context === 'startup'
        ? 'Pengaturan lokal belum terbaca'
        : context === 'database'
          ? 'Arus gagal menyiapkan data lokal'
          : 'Arus mengalami kesalahan tampilan';

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      bounces={false}
      overScrollMode="never"
    >
      <View
        style={{
          width: '100%',
          maxWidth: 440,
          alignSelf: 'center',
          gap: spacing.lg,
          padding: spacing.xl,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
        }}
      >
        <View style={{ gap: spacing.xs }}>
          <AppText variant="title">{title}</AppText>
          <AppText variant="body">{message ?? 'Data keuangan tidak dihapus. Coba muat ulang aplikasi.'}</AppText>
        </View>
        {context !== 'standby' ? (
          <AppText selectable variant="caption" style={{ color: colors.expense }}>
            {error.message || 'Kesalahan startup tidak dikenal.'}
          </AppText>
        ) : null}
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onRetry}
            style={({ pressed }) => ({ minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.accent, opacity: busy ? 0.5 : pressed ? 0.78 : 1 })}
          >
            <AppText variant="headline" style={{ color: colors.onAccent }}>{busy ? 'Memproses…' : actionLabel}</AppText>
          </Pressable>
        ) : null}
        {onResetData ? (
          <Pressable accessibilityRole="button" disabled={busy} onPress={onResetData} style={({ pressed }) => ({ padding: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
            <AppText variant="subhead" style={{ textAlign: 'center', color: colors.expense }}>Reset data lokal</AppText>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}
