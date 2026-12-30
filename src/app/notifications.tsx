import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { DataLoadError } from '@/components/data-load-error';
import { NotificationSettingsSheet } from '@/components/notification-settings-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SegmentedControl } from '@/components/segmented-control';
import { Badge } from '@/components/ui';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showToast } from '@/stores/feedback-store';
import { useNotificationStore } from '@/stores/notification-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { enterStagger } from '@/theme/motion';
import {
  summarizeNotificationPrefs,
  type AppNotification,
  type NotificationCategory,
  type NotificationSeverity,
} from '@/utils/notifications';

type FilterValue = 'all' | NotificationCategory;

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'due', label: 'Jatuh Tempo' },
  { value: 'safety', label: 'Keamanan' },
  { value: 'savings', label: 'Tabungan' },
];

function severityLabel(severity: NotificationSeverity) {
  if (severity === 'urgent') return 'Mendesak';
  if (severity === 'warning') return 'Perhatian';
  return 'Pengingat';
}

function NotificationRowCard({
  item,
  index,
  hideAmounts,
  onPress,
}: {
  item: AppNotification;
  index: number;
  hideAmounts: boolean;
  onPress: () => void;
}) {
  const { dark, palette } = useResolvedTheme();

  const tone =
    item.severity === 'urgent'
      ? { accent: palette.negative, soft: palette.negativeSoft }
      : item.severity === 'warning'
        ? { accent: palette.warning, soft: palette.warningSoft }
        : item.category === 'savings'
          ? { accent: palette.info, soft: palette.infoSoft }
          : { accent: palette.accentPrimary, soft: palette.accentSoft };

  return (
    <Animated.View entering={enterStagger(index)}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${hideAmounts ? item.maskedBody : item.body}`}
        accessibilityHint={`Membuka ${item.actionLabel}`}
        scaleTo={0.985}
        dimTo={0.86}
        onPress={onPress}
      >
        <Card
          compact
          style={{
            gap: spacing.xs,
            opacity: item.read ? 0.72 : 1,
            borderColor: !item.read && item.severity === 'urgent'
              ? dark
                ? 'rgba(239, 68, 68, 0.34)'
                : 'rgba(220, 38, 38, 0.24)'
              : palette.borderSubtle,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.sm,
                borderCurve: 'continuous',
                backgroundColor: tone.soft,
                borderWidth: 1,
                borderColor: dark ? 'rgba(255, 255, 255, 0.08)' : palette.borderSubtle,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 1,
              }}
            >
              <AppIcon name={item.icon} size={17} color={tone.accent} />
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Badge
                  variant={
                    item.severity === 'urgent'
                      ? 'destructive'
                      : item.severity === 'warning'
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {severityLabel(item.severity)}
                </Badge>

                <AppText variant="micro" numberOfLines={1} style={{ flex: 1, color: palette.textTertiary }}>
                  {item.meta}
                </AppText>

                {!item.read ? (
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: radius.full,
                      backgroundColor: tone.accent,
                    }}
                  />
                ) : null}
              </View>

              <AppText variant="headline" numberOfLines={2} style={{ color: palette.textPrimary }}>
                {item.title}
              </AppText>

              <AppText variant="caption" numberOfLines={3} style={{ color: palette.textSecondary }}>
                {hideAmounts ? item.maskedBody : item.body}
              </AppText>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}>
                <AppText variant="micro" style={{ color: palette.accentPrimary, fontFamily: font.semibold }}>
                  {item.actionLabel}
                </AppText>
                <AppIcon name="chevron-right" size={13} color={palette.accentPrimary} />
              </View>
            </View>
          </View>
        </Card>
      </PressableScale>
    </Animated.View>
  );
}

export default function NotificationsScreen() {
  const { palette } = useResolvedTheme();
  const router = useRouter();
  const repository = useRepository();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const hideAmounts = useAppStore((state) => state.hideAmounts);

  const items = useNotificationStore((state) => state.items);
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const urgentCount = useNotificationStore((state) => state.urgentCount);
  const prefs = useNotificationStore((state) => state.prefs);
  const sync = useNotificationStore((state) => state.sync);
  const markRead = useNotificationStore((state) => state.markRead);
  const markAllRead = useNotificationStore((state) => state.markAllRead);
  const updatePrefs = useNotificationStore((state) => state.updatePrefs);

  const [filter, setFilter] = useState<FilterValue>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadNotifications = useCallback(() => {
    void revision;
    setLoadError(false);
    void sync(repository).catch(() => setLoadError(true));
  }, [repository, revision, sync]);

  useFocusEffect(loadNotifications);

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.category === filter)),
    [filter, items],
  );

  const heroTitle = !prefs.enabled
    ? 'Notifikasi sedang dimatikan'
    : urgentCount > 0
      ? `${urgentCount} peringatan perlu perhatian segera`
      : unreadCount > 0
        ? `${unreadCount} pengingat aktif untukmu`
        : 'Semua kondisi keuangan terkendali';

  const heroIcon = !prefs.enabled ? 'bell-off' : urgentCount > 0 ? 'bell-ring' : 'bell';
  const heroTint = !prefs.enabled
    ? palette.textTertiary
    : urgentCount > 0
      ? palette.negative
      : unreadCount > 0
        ? palette.accentPrimary
        : palette.positive;
  const heroSoft = !prefs.enabled
    ? palette.surfaceSecondary
    : urgentCount > 0
      ? palette.negativeSoft
      : unreadCount > 0
        ? palette.accentSoft
        : palette.positiveSoft;

  return (
    <ScreenScaffold topBlur={false} bottomBlur={false}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          contentStyle,
          { paddingTop: spacing.sm, paddingBottom: plainScrollPadding, gap: spacing.sm },
        ]}
      >
        {/* Ringkasan Status Notifikasi */}
        <Animated.View entering={enterStagger(0)}>
          <Card variant="highlight" compact style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: radius.sm,
                  borderCurve: 'continuous',
                  backgroundColor: heroSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppIcon name={heroIcon} size={18} color={heroTint} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AppText variant="headline">{heroTitle}</AppText>
                <AppText variant="micro" numberOfLines={2}>
                  {summarizeNotificationPrefs(prefs, hideAmounts)}
                </AppText>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  title="Atur pengingat"
                  variant="secondary"
                  size="sm"
                  icon="sliders-horizontal"
                  onPress={() => setSettingsOpen(true)}
                />
              </View>
              {unreadCount > 0 ? (
                <View style={{ flex: 1 }}>
                  <AppButton
                    title="Tandai dibaca"
                    variant="glass"
                    size="sm"
                    icon="check-check"
                    onPress={async () => {
                      await markAllRead(repository);
                      showToast('Semua notifikasi ditandai sudah dibaca.');
                    }}
                  />
                </View>
              ) : null}
            </View>
          </Card>
        </Animated.View>

        {/* Filter Kategori */}
        <SegmentedControl
          items={FILTERS}
          value={filter}
          onChange={setFilter}
          label="Filter kategori notifikasi"
          compact
        />

        {/* Daftar Notifikasi */}
        {loadError ? (
          <Card compact style={{ justifyContent: 'center' }}>
            <DataLoadError onRetry={loadNotifications} />
          </Card>
        ) : filtered.length ? (
          <View style={{ gap: spacing.xs }}>
            {filtered.map((item, index) => (
              <NotificationRowCard
                key={item.id}
                item={item}
                index={index + 1}
                hideAmounts={hideAmounts}
                onPress={() => {
                  void markRead(repository, item.id);
                  router.push(item.route);
                }}
              />
            ))}
          </View>
        ) : (
          <Animated.View entering={enterStagger(1)}>
            <Card compact style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.xs }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radius.md,
                  borderCurve: 'continuous',
                  backgroundColor: prefs.enabled ? palette.positiveSoft : palette.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: palette.borderSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppIcon
                  name={prefs.enabled ? 'check-circle' : 'bell-off'}
                  size={21}
                  color={prefs.enabled ? palette.positive : palette.textTertiary}
                />
              </View>
              <AppText variant="headline" style={{ textAlign: 'center' }}>
                {!prefs.enabled
                  ? 'Notifikasi nonaktif'
                  : filter === 'due'
                    ? 'Tidak ada utang/piutang jatuh tempo'
                    : filter === 'safety'
                      ? 'Batas keamanan saldo aman'
                      : filter === 'savings'
                        ? 'Semua target tabungan terpantau'
                        : 'Tidak ada pengingat saat ini'}
              </AppText>
              <AppText variant="caption" style={{ textAlign: 'center', color: palette.textSecondary, maxWidth: 300 }}>
                {!prefs.enabled
                  ? 'Aktifkan kembali pengingat di pengaturan agar Arus memantau jatuh tempo, saldo aman, dan tabunganmu.'
                  : 'Pengingat akan muncul otomatis saat piutang/utang mendekati jatuh tempo, saldo turun di bawah batas aman, atau tiba waktunya mengisi tabungan.'}
              </AppText>
              {!prefs.enabled ? (
                <View style={{ marginTop: spacing.xs, width: 190 }}>
                  <AppButton
                    title="Aktifkan notifikasi"
                    size="sm"
                    icon="bell"
                    onPress={() => setSettingsOpen(true)}
                  />
                </View>
              ) : null}
            </Card>
          </Animated.View>
        )}
      </ScrollView>

      <NotificationSettingsSheet
        visible={settingsOpen}
        prefs={prefs}
        onClose={() => setSettingsOpen(false)}
        onSave={async (next) => {
          await updatePrefs(repository, next);
        }}
      />
    </ScreenScaffold>
  );
}
