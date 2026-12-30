import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { AiProviderConfig } from '@/ai/types';
import { AiProviderSheet } from '@/components/ai-provider-sheet';
import { AppButton } from '@/components/app-button';
import { AppIcon } from '@/components/app-icon';
import { AppSwitch } from '@/components/app-switch';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { CategorySheet } from '@/components/category-sheet';
import { ChoiceChips } from '@/components/choice-chips';
import { NotificationSettingsSheet } from '@/components/notification-settings-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SectionHeading } from '@/components/section-heading';
import { SegmentedControl } from '@/components/segmented-control';
import type { Category, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { hasPin, removePin } from '@/security/pin-service';
import { getAiProviderConfig, removeAiProviderConfig, saveAiProviderConfig } from '@/services/ai-provider-service';
import { pickAndRestoreBackup, shareBackup } from '@/services/backup-service';
import { persistAmountPrivacy } from '@/services/privacy-service';
import { useAppStore } from '@/stores/app-store';
import { showConfirm, showError, showToast } from '@/stores/feedback-store';
import { useNotificationStore } from '@/stores/notification-store';
import { applyThemeMode, font, radius, spacing, useResolvedTheme, type ThemeMode } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { summarizeNotificationPrefs } from '@/utils/notifications';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Gelap' },
  { value: 'light', label: 'Terang' },
  { value: 'system', label: 'Sistem' },
];

function SettingRow({
  icon,
  title,
  subtitle,
  onPress,
  destructive = false,
}: {
  icon: Glyph;
  title: string;
  subtitle: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const { colors } = useResolvedTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      scaleTo={0.99}
      dimTo={0.75}
      haptic="light"
      onPress={onPress}
      style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: radius.sm,
          backgroundColor: destructive ? colors.negativeSoft : colors.surfaceSecondary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppIcon name={icon} size={17} color={destructive ? colors.negative : colors.accentPrimary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="headline" style={{ color: destructive ? colors.negative : colors.textPrimary }}>{title}</AppText>
        <AppText variant="micro" numberOfLines={2}>{subtitle}</AppText>
      </View>
      <AppIcon name="chevron-right" size={16} color={colors.textTertiary} />
    </PressableScale>
  );
}

function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
}: {
  icon: Glyph;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useResolvedTheme();
  return (
    <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}>
      <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' }}>
        <AppIcon name={icon} size={17} color={colors.accentPrimary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="micro" numberOfLines={2}>{subtitle}</AppText>
      </View>
      <AppSwitch accessibilityLabel={title} disabled={disabled} value={value} onValueChange={onValueChange} />
    </View>
  );
}

export default function SettingsScreen() {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const refresh = useAppStore((state) => state.refresh);
  const setLocked = useAppStore((state) => state.setLocked);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const setHideAmounts = useAppStore((state) => state.setHideAmounts);
  const privacySaving = useAppStore((state) => state.privacySaving);
  const themeMode = useAppStore((state) => state.themeMode);
  const setThemeMode = useAppStore((state) => state.setThemeMode);

  const [pinEnabled, setPinEnabled] = useState(false);
  const securityBusy = useRef(false);
  const [securityReady, setSecurityReady] = useState(false);
  const dataBusy = useRef(false);
  const [categoryError, setCategoryError] = useState(false);
  const categoryRequest = useRef(0);
  const [categoryType, setCategoryType] = useState<TransactionType>('EXPENSE');
  const [categories, setCategories] = useState<Category[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiProviderConfig | null>(null);
  const [aiProviderOpen, setAiProviderOpen] = useState(false);
  const [aiProviderSaving, setAiProviderSaving] = useState(false);
  const [notifSettingsOpen, setNotifSettingsOpen] = useState(false);
  const notifPrefs = useNotificationStore((state) => state.prefs);
  const syncNotifications = useNotificationStore((state) => state.sync);
  const updateNotificationPrefs = useNotificationStore((state) => state.updatePrefs);

  const loadCategories = useCallback(() => {
    const request = ++categoryRequest.current;
    setCategoryError(false);
    repository.listCategories(categoryType)
      .then((rows) => { if (request === categoryRequest.current) setCategories(rows); })
      .catch(() => { if (request === categoryRequest.current) setCategoryError(true); });
  }, [categoryType, repository]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setSecurityReady(false);
      hasPin()
        .then((pin) => {
          if (!active) return;
          setPinEnabled(pin);
          setSecurityReady(true);
        })
        .catch(() => { if (active) showError('Pengaturan keamanan belum terbaca', 'Coba buka ulang halaman.'); });
      getAiProviderConfig()
        .then((config) => { if (active) setAiConfig(config); })
        .catch(() => { if (active) showError('Provider AI belum terbaca', 'Coba buka ulang halaman.'); });
      void syncNotifications(repository).catch(() => undefined);
      loadCategories();
      return () => { active = false; categoryRequest.current += 1; };
    }, [loadCategories, repository, syncNotifications]),
  );

  const handleThemeChange = useCallback(
    (next: ThemeMode) => {
      applyThemeMode(next);
      setThemeMode(next);
      void repository.setSetting('theme_mode', next).catch(() => undefined);
    },
    [repository, setThemeMode],
  );

  const saveProvider = useCallback(async (next: AiProviderConfig) => {
    setAiProviderSaving(true);
    try {
      await saveAiProviderConfig(next);
      setAiConfig(next);
      setAiProviderOpen(false);
      showToast('Provider AI tersimpan.');
    } catch (error) {
      showError('Provider belum tersimpan', error instanceof Error ? error.message : 'Coba lagi.');
    } finally {
      setAiProviderSaving(false);
    }
  }, []);

  const removeProvider = useCallback(async () => {
    setAiProviderSaving(true);
    try {
      await removeAiProviderConfig();
      setAiConfig(null);
      setAiProviderOpen(false);
      showToast('Provider AI dihapus.', 'info');
    } catch {
      showError('Provider belum dihapus', 'Coba lagi.');
    } finally {
      setAiProviderSaving(false);
    }
  }, []);

  function confirmArchive(category: Category) {
    showConfirm({
      title: `Arsipkan ${category.name}?`,
      message: 'Kategori tidak lagi muncul saat mencatat, tapi transaksi lama tetap utuh.',
      confirmText: 'Arsipkan',
      destructive: true,
      onConfirm: async () => {
        try {
          await repository.archiveCategory(category.id);
          loadCategories();
          refresh();
          showToast(`${category.name} diarsipkan.`);
        } catch (error) {
          showError('Belum dapat diarsipkan', error instanceof Error ? error.message : 'Coba lagi.');
        }
      },
    });
  }

  async function restore() {
    showConfirm({
      title: 'Ganti seluruh data?',
      message: 'Restore mengganti seluruh data Arus di perangkat ini dan tidak bisa dibatalkan. Buat backup dulu bila perlu.',
      confirmText: 'Pilih backup',
      destructive: true,
      onConfirm: async () => {
        if (dataBusy.current || useAppStore.getState().privacySaving) return;
        dataBusy.current = true;
        try {
          if (await pickAndRestoreBackup(repository)) {
            setHideAmounts(true);
            const [restoredPrivacy, restoredTheme] = await Promise.all([
              repository.getSetting('hide_amounts').catch(() => 'true'),
              repository.getSetting('theme_mode').catch(() => null),
            ]);
            setHideAmounts(restoredPrivacy === 'true');
            const nextTheme: ThemeMode =
              restoredTheme === 'dark' || restoredTheme === 'light' || restoredTheme === 'system'
                ? restoredTheme
                : 'dark';
            applyThemeMode(nextTheme);
            setThemeMode(nextTheme);
            refresh();
            loadCategories();
            void syncNotifications(repository).catch(() => undefined);
            showToast('Restore selesai. Semua data historis sudah tersedia.');
          }
        } catch (error) {
          showError('Restore gagal', error instanceof Error ? error.message : 'File tidak dapat dipulihkan.');
        } finally {
          dataBusy.current = false;
        }
      },
    });
  }

  async function togglePin(value: boolean) {
    if (!securityReady || securityBusy.current) return;
    if (value) { router.push('/pin-setup'); return; }
    showConfirm({
      title: 'Matikan PIN?',
      message: 'Aplikasi tidak lagi terkunci saat dibuka.',
      confirmText: 'Matikan',
      destructive: true,
      onConfirm: async () => {
        if (securityBusy.current) return;
        securityBusy.current = true;
        try {
          await removePin();
          useAppStore.setState({ pinEnabled: false });
          setPinEnabled(false);
          setLocked(false);
          showToast('PIN dimatikan.', 'info');
        } catch {
          showError('PIN belum dimatikan', 'Coba lagi.');
        } finally {
          securityBusy.current = false;
        }
      },
    });
  }

  return (
    <ScreenScaffold>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingBottom: plainScrollPadding, gap: spacing.md }]}
      >
        <PageHeader embedded eyebrow="Aplikasi" title="Pengaturan" subtitle="Kelola tampilan, rekening, kategori, keamanan, dan data." />

        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Tampilan" />
          <Card compact style={{ gap: spacing.xs }}>
            <AppText variant="micro">Tema antarmuka (shadcn Dark default)</AppText>
            <SegmentedControl items={THEME_OPTIONS} value={themeMode} onChange={handleThemeChange} label="Tema tampilan" compact />
          </Card>
        </View>

        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Keuangan & analisis" />
          <Card compact style={{ paddingVertical: 4 }}>
            <SettingRow
              icon="wallet"
              title="Kelola semua rekening"
              subtitle="Atur saldo tiap rekening atau tambah yang baru."
              onPress={() => router.push('/accounts')}
            />
            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
            <SettingRow
              icon="chart-bar"
              title="Grafik & analisis lengkap"
              subtitle="Arus kas, Pareto 80/20, Treemap, Donut, dan Heatmap harian."
              onPress={() => router.push('/analysis')}
            />
            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
            <SettingRow
              icon={notifPrefs.enabled ? 'bell' : 'bell-off'}
              title="Notifikasi & pengingat"
              subtitle={summarizeNotificationPrefs(notifPrefs)}
              onPress={() => setNotifSettingsOpen(true)}
            />
          </Card>
        </View>

        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Kategori" />
          <Card compact style={{ gap: spacing.sm }}>
            <ChoiceChips
              items={[{ value: 'EXPENSE', label: 'Pengeluaran' }, { value: 'INCOME', label: 'Pemasukan' }]}
              value={categoryType}
              onChange={setCategoryType}
            />
            {categoryError ? <AppButton title="Muat ulang kategori" variant="secondary" size="sm" onPress={loadCategories} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {categories.map((category) => (
                <View
                  key={category.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingLeft: 8,
                    paddingRight: 4,
                    minHeight: 36,
                    borderRadius: radius.sm,
                    backgroundColor: colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: colors.borderSubtle,
                  }}
                >
                  <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: `${category.color}24`, alignItems: 'center', justifyContent: 'center' }}>
                    <AppIcon name={category.icon} size={13} color={category.color} />
                  </View>
                  <AppText variant="caption" numberOfLines={1} style={{ color: colors.textPrimary, fontFamily: font.medium }}>
                    {category.name}
                  </AppText>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Arsipkan ${category.name}`}
                    scaleTo={0.88}
                    hitSlop={6}
                    onPress={() => confirmArchive(category)}
                    style={{ width: 26, height: 26, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <AppIcon name="archive" size={13} color={colors.textTertiary} />
                  </PressableScale>
                </View>
              ))}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Buat kategori baru"
                scaleTo={0.96}
                onPress={() => setSheetOpen(true)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  minHeight: 36,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.sm,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: colors.accentPrimary,
                }}
              >
                <AppIcon name="plus" size={14} color={colors.accentPrimary} />
                <AppText variant="caption" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Baru</AppText>
              </PressableScale>
            </View>
          </Card>
        </View>

        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Privasi & keamanan" />
          <Card compact style={{ paddingVertical: 4 }}>
            <ToggleRow
              icon={hideAmounts ? 'hidden' : 'visible'}
              title="Sembunyikan nominal"
              subtitle="Menyamarkan angka saldo dan transaksi di seluruh layar."
              value={hideAmounts}
              disabled={privacySaving}
              onValueChange={(next) => {
                void persistAmountPrivacy(repository, next).catch(() => {
                  showError('Pengaturan belum tersimpan', 'Coba lagi.');
                });
              }}
            />
            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
            <ToggleRow
              icon="lock"
              title="Kunci PIN lokal"
              subtitle={pinEnabled ? 'Aplikasi terkunci dengan PIN saat dibuka.' : 'Tambahkan lapisan kunci PIN 4–6 angka.'}
              value={pinEnabled}
              disabled={!securityReady}
              onValueChange={togglePin}
            />
            {pinEnabled ? (
              <>
                <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
                <SettingRow
                  icon="shield"
                  title="Ubah PIN"
                  subtitle="Ganti PIN lokal yang aktif di perangkat ini."
                  onPress={() => router.push('/pin-setup')}
                />
              </>
            ) : null}
          </Card>
        </View>

        <View style={{ gap: spacing.xs }}>
          <SectionHeading title="Asisten AI & data" />
          <Card compact style={{ paddingVertical: 4 }}>
            <SettingRow
              icon="bot"
              title="Provider AI"
              subtitle={aiConfig ? `${aiConfig.chatModel} · tersimpan di perangkat ini` : 'Atur OpenAI-compatible API key untuk tab Asisten.'}
              onPress={() => setAiProviderOpen(true)}
            />
            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
            <SettingRow
              icon="export"
              title="Export backup"
              subtitle="Buat JSON lengkap lalu simpan lewat Share Sheet."
              onPress={async () => {
                if (dataBusy.current) return;
                dataBusy.current = true;
                try {
                  await shareBackup(repository);
                } catch (error) {
                  showError('Backup gagal', error instanceof Error ? error.message : 'Tidak dapat membuat backup.');
                } finally {
                  dataBusy.current = false;
                }
              }}
            />
            <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 46 }} />
            <SettingRow
              icon="import"
              title="Restore backup"
              subtitle="Validasi file sebelum mengganti data lokal."
              onPress={restore}
              destructive
            />
          </Card>
        </View>

        <AppText variant="micro" style={{ textAlign: 'center', marginTop: 4 }}>
          Arus · Pengelola keuangan pribadi offline-first
        </AppText>
      </ScrollView>

      <CategorySheet
        visible={sheetOpen}
        transactionType={categoryType}
        onClose={() => setSheetOpen(false)}
        onCreated={() => {
          setSheetOpen(false);
          loadCategories();
          refresh();
          showToast('Kategori baru ditambahkan.');
        }}
      />

      <AiProviderSheet
        visible={aiProviderOpen}
        initialConfig={aiConfig}
        saving={aiProviderSaving}
        onClose={() => setAiProviderOpen(false)}
        onSave={saveProvider}
        onRemove={removeProvider}
      />

      <NotificationSettingsSheet
        visible={notifSettingsOpen}
        prefs={notifPrefs}
        onClose={() => setNotifSettingsOpen(false)}
        onSave={async (next) => {
          await updateNotificationPrefs(repository, next);
        }}
      />
    </ScreenScaffold>
  );
}
