import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { AppButton } from '@/components/app-button';
import { Card } from '@/components/card';
import { CategorySheet } from '@/components/category-sheet';
import { ChoiceChips } from '@/components/choice-chips';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { PressableScale } from '@/components/pressable-scale';
import { SectionHeading } from '@/components/section-heading';
import type { Category, TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { hasPin, removePin } from '@/security/pin-service';
import { pickAndRestoreBackup, shareBackup } from '@/services/backup-service';
import { persistAmountPrivacy } from '@/services/privacy-service';
import { useAppStore } from '@/stores/app-store';
import { showConfirm, showError, showToast } from '@/stores/feedback-store';
import { colors, font, radius, spacing } from '@/theme';


function SettingRow({ icon, title, subtitle, onPress, destructive = false }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle: string; onPress: () => void; destructive?: boolean }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      scaleTo={0.99}
      dimTo={0.7}
      haptic="light"
      onPress={onPress}
      style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}
    >
      <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name={icon} size={21} color={destructive ? colors.expense : colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline" style={{ color: destructive ? colors.expense : colors.label }}>{title}</AppText>
        <AppText variant="caption">{subtitle}</AppText>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={22} color={colors.secondaryLabel} />
    </PressableScale>
  );
}

function ToggleRow({ icon, title, subtitle, value, onValueChange, disabled = false }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle: string; value: boolean; onValueChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name={icon} size={21} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="caption">{subtitle}</AppText>
      </View>
      <Switch accessibilityLabel={title} disabled={disabled} value={value} onValueChange={onValueChange} trackColor={{ true: colors.accent }} />
    </View>
  );
}

export default function SettingsScreen() {
  const repository = useRepository();
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const refresh = useAppStore((state) => state.refresh);
  const setLocked = useAppStore((state) => state.setLocked);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const setHideAmounts = useAppStore((state) => state.setHideAmounts);
  const privacySaving = useAppStore((state) => state.privacySaving);
  const [pinEnabled, setPinEnabled] = useState(false);
  const securityBusy = useRef(false);
  const [securityReady, setSecurityReady] = useState(false);
  const dataBusy = useRef(false);
  const [categoryError, setCategoryError] = useState(false);
  const categoryRequest = useRef(0);
  const [categoryType, setCategoryType] = useState<TransactionType>('EXPENSE');
  const [categories, setCategories] = useState<Category[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadCategories = useCallback(() => {
    const request = ++categoryRequest.current;
    setCategoryError(false);
    repository.listCategories(categoryType)
      .then((rows) => { if (request === categoryRequest.current) setCategories(rows); })
      .catch(() => { if (request === categoryRequest.current) setCategoryError(true); });
  }, [categoryType, repository]);

  useFocusEffect(useCallback(() => {
    let active = true;
    setSecurityReady(false);
    hasPin()
      .then((pin) => {
        if (!active) return;
        setPinEnabled(pin);
        setSecurityReady(true);
      })
      .catch(() => { if (active) showError('Pengaturan keamanan belum terbaca', 'Coba buka ulang halaman.'); });
    loadCategories();
    return () => { active = false; categoryRequest.current += 1; };
  }, [loadCategories]));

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
            const restoredPrivacy = await repository.getSetting('hide_amounts').catch(() => 'true');
            setHideAmounts(restoredPrivacy === 'true');
            refresh();
            loadCategories();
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
      <PageHeader eyebrow="Aplikasi" title="Pengaturan" subtitle="Kelola rekening, kategori, privasi, data, dan preferensi." />

      <ScrollView
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingBottom: plainScrollPadding, gap: spacing.lg }]}
      >
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Rekening & saldo" />
          <Card variant="flat">
            <SettingRow
              icon="wallet-outline"
              title="Kelola semua rekening"
              subtitle="Atur saldo tiap rekening atau tambah yang baru."
              onPress={() => router.push('/accounts')}
            />
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Kategori" />
          <Card variant="flat">
            <ChoiceChips
              items={[{ value: 'EXPENSE', label: 'Pengeluaran' }, { value: 'INCOME', label: 'Pemasukan' }]}
              value={categoryType}
              onChange={setCategoryType}
            />
            <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
              {categoryError ? <AppButton title="Muat ulang kategori" variant="secondary" onPress={loadCategories} /> : null}
              {categories.map((category) => (
                <View key={category.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 }}>
                  <View style={{ width: 34, height: 34, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: `${category.color}22`, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name={category.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={18} color={category.color} />
                  </View>
                  <AppText variant="headline" numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>{category.name}</AppText>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Arsipkan ${category.name}`}
                    scaleTo={0.88}
                    hitSlop={10}
                    onPress={() => confirmArchive(category)}
                    style={{ width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <MaterialCommunityIcons name="archive-arrow-down-outline" size={19} color={colors.secondaryLabel} />
                  </PressableScale>
                </View>
              ))}
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Buat kategori baru"
              scaleTo={0.98}
              onPress={() => setSheetOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.separator }}
            >
              <MaterialCommunityIcons name="plus" size={20} color={colors.accent} />
              <AppText variant="subhead" style={{ color: colors.accent, fontFamily: font.semibold }}>Kategori baru</AppText>
            </PressableScale>
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Data" />
          <Card variant="flat">
            <SettingRow
              icon="database-export-outline"
              title="Export backup"
              subtitle="Buat JSON lengkap lalu simpan lewat Share Sheet."
              onPress={async () => {
                if (dataBusy.current) return;
                dataBusy.current = true;
                try { await shareBackup(repository); }
                catch (error) { showError('Backup gagal', error instanceof Error ? error.message : 'Tidak dapat membuat backup.'); }
                finally { dataBusy.current = false; }
              }}
            />
            <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
            <SettingRow icon="database-import-outline" title="Restore backup" subtitle="Validasi file sebelum mengganti data lokal." onPress={restore} destructive />
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Privasi & keamanan" />
          <Card variant="flat">
            <ToggleRow
              icon="eye-off-outline"
              title="Sembunyikan nominal"
              subtitle="Samarkan angka keuangan di semua ringkasan."
              value={hideAmounts}
              disabled={privacySaving}
              onValueChange={(value) => {
                void persistAmountPrivacy(repository, value).catch(() => {
                  showError('Pengaturan belum tersimpan', 'Coba lagi.');
                });
              }}
            />
            <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
            <ToggleRow icon="lock-outline" title="Kunci PIN lokal" subtitle="Disimpan terenkripsi di Keychain/Keystore." value={pinEnabled} onValueChange={togglePin} disabled={!securityReady} />
          </Card>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Tentang Arus" />
          <Card variant="flat" style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
              <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="chart-timeline-variant" size={21} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">Arus</AppText>
                <AppText variant="caption">Aplikasi pengelola kesehatan keuangan pribadi. Mencatat pemasukan, pengeluaran, utang, dan tabungan sepenuhnya di perangkatmu.</AppText>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
              <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.incomeSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="shield-lock-outline" size={21} color={colors.income} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">Offline sepenuhnya</AppText>
                <AppText variant="caption">Tanpa akun, server, analytics, atau sinkronisasi tersembunyi.</AppText>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
              <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.savingsSoft, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="account-outline" size={21} color={colors.savings} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">Pengembang</AppText>
                <AppText variant="caption">Dirancang dan dikembangkan oleh Ramon.</AppText>
              </View>
            </View>
          </Card>
        </View>

        <View style={{ gap: spacing.md }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Kunci aplikasi sekarang"
            disabled={!pinEnabled}
            scaleTo={0.98}
            onPress={() => setLocked(true)}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <AppText variant="subhead" style={{ textAlign: 'center', color: pinEnabled ? colors.accent : colors.tertiaryLabel, fontFamily: font.semibold }}>
              Kunci aplikasi sekarang
            </AppText>
          </PressableScale>
          <AppText variant="caption" style={{ textAlign: 'center' }}>Arus 1.0 · © 2026 Ramon · Data milikmu, tetap di perangkatmu.</AppText>
        </View>
      </ScrollView>

      <CategorySheet
        visible={sheetOpen}
        transactionType={categoryType}
        onClose={() => setSheetOpen(false)}
        onCreated={() => { setSheetOpen(false); loadCategories(); refresh(); }}
      />
    </ScreenScaffold>
  );
}
