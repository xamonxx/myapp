import { Pressable, ScrollView, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { AppText } from './app-text';

type StartupErrorScreenProps = {
  error: Error;
  busy?: boolean;
  context?: 'app' | 'database' | 'startup';
  onRetry?: () => void;
  onResetData?: () => void;
};

export function StartupErrorScreen({ error, busy = false, context = 'app', onRetry, onResetData }: StartupErrorScreenProps) {
  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      bounces={false}
      overScrollMode="never"
    >
      <View style={{ gap: spacing.lg, padding: spacing.xl, borderRadius: radius.xl, backgroundColor: colors.surface }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="title">{context === 'startup' ? 'Pengaturan lokal belum terbaca' : context === 'database' ? 'Arus gagal menyiapkan data lokal' : 'Arus mengalami kesalahan tampilan'}</AppText>
          <AppText variant="body">Data keuangan tidak dihapus. Coba muat ulang aplikasi.</AppText>
        </View>
        <AppText selectable variant="caption" style={{ color: colors.expense }}>
          {error.message || 'Kesalahan startup tidak dikenal.'}
        </AppText>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onRetry}
            style={({ pressed }) => ({ minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.accent, opacity: busy ? 0.5 : pressed ? 0.75 : 1 })}
          >
            <AppText variant="headline" style={{ color: colors.onAccent }}>{busy ? 'Memproses…' : 'Coba lagi'}</AppText>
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
