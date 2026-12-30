import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import {
  getOsNotificationPermissionStatus,
  requestOsNotificationPermission,
  sendTestNotification,
} from '@/services/notification-service';
import { useAppStore } from '@/stores/app-store';
import { showError, showToast } from '@/stores/feedback-store';
import { radius, spacing, useResolvedTheme } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { digitsOnly, parseMoney } from '@/utils/currency';
import type { NotificationPrefs } from '@/utils/notifications';
import { AppButton } from './app-button';
import { AppIcon } from './app-icon';
import { AppSwitch } from './app-switch';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { ChoiceChips } from './choice-chips';
import { CollapsibleContent } from './collapsible';
import { MoneyInput } from './money-input';

const LEAD_OPTIONS: { value: '1' | '3' | '7'; label: string }[] = [
  { value: '1', label: 'H-1' },
  { value: '3', label: 'H-3' },
  { value: '7', label: 'H-7' },
];

const RUNWAY_OPTIONS: { value: '7' | '14' | '30'; label: string }[] = [
  { value: '7', label: '7 hari' },
  { value: '14', label: '14 hari' },
  { value: '30', label: '30 hari' },
];

const CADENCE_OPTIONS: { value: '3' | '7' | '14' | '30'; label: string }[] = [
  { value: '3', label: '3 hari' },
  { value: '7', label: 'Mingguan' },
  { value: '14', label: '2 Minggu' },
  { value: '30', label: 'Bulanan' },
];

const HOUR_OPTIONS: { value: '8' | '9' | '19' | '20'; label: string }[] = [
  { value: '8', label: '08:00' },
  { value: '9', label: '09:00' },
  { value: '19', label: '19:00' },
  { value: '20', label: '20:00' },
];

function SectionToggle({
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
  const { palette } = useResolvedTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.xs,
          backgroundColor: palette.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppIcon name={icon} size={16} color={palette.accentPrimary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="micro" numberOfLines={2}>
          {subtitle}
        </AppText>
      </View>
      <AppSwitch
        accessibilityLabel={title}
        disabled={disabled}
        value={value}
        onValueChange={onValueChange}
      />
    </View>
  );
}

export function NotificationSettingsSheet({
  visible,
  prefs,
  onClose,
  onSave,
}: {
  visible: boolean;
  prefs: NotificationPrefs;
  onClose: () => void;
  onSave: (next: NotificationPrefs) => Promise<void>;
}) {
  const { palette } = useResolvedTheme();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const [draft, setDraft] = useState<NotificationPrefs>(prefs);
  const [safeBalanceText, setSafeBalanceText] = useState(prefs.minSafeBalance > 0 ? String(prefs.minSafeBalance) : '');
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined' | 'unsupported'>('undetermined');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const wasVisibleRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const opening = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (!opening) return;
    setDraft(prefs);
    setSafeBalanceText(prefs.minSafeBalance > 0 ? String(prefs.minSafeBalance) : '');
    void getOsNotificationPermissionStatus().then((status) => {
      if (mountedRef.current) setPermission(status);
    });
  }, [prefs, visible]);

  async function toggleOsPush(next: boolean) {
    if (!next) {
      setDraft((prev) => ({ ...prev, osPushEnabled: false }));
      return;
    }
    if (requestingPerm || saving || testing) return;
    setRequestingPerm(true);
    try {
      const granted = await requestOsNotificationPermission();
      const updated = await getOsNotificationPermissionStatus();
      if (!mountedRef.current) return;
      setPermission(updated);
      if (!granted) {
        showError(
          'Izin notifikasi belum aktif',
          Platform.OS === 'web'
            ? 'Browser memblokir notifikasi. Pusat Notifikasi di dalam Arus tetap aktif.'
            : 'Aktifkan izin notifikasi untuk Arus di pengaturan perangkat.',
        );
        setDraft((prev) => ({ ...prev, osPushEnabled: false }));
        return;
      }
      setDraft((prev) => ({ ...prev, osPushEnabled: true }));
      showToast('Izin notifikasi perangkat aktif.');
    } catch (error) {
      if (mountedRef.current) {
        setDraft((prev) => ({ ...prev, osPushEnabled: false }));
        showError('Gagal memeriksa izin notifikasi', error instanceof Error ? error.message : 'Coba lagi.');
      }
    } finally {
      if (mountedRef.current) setRequestingPerm(false);
    }
  }

  async function handleSave() {
    if (saving || testing || requestingPerm) return;
    setSaving(true);
    try {
      await onSave({
        ...draft,
        minSafeBalance: parseMoney(safeBalanceText),
      });
      if (!mountedRef.current) return;
      showToast('Pengaturan notifikasi disimpan.');
      onClose();
    } catch (error) {
      if (mountedRef.current) {
        showError('Gagal menyimpan', error instanceof Error ? error.message : 'Coba lagi.');
      }
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }

  async function handleTest() {
    if (testing || saving || requestingPerm) return;
    setTesting(true);
    try {
      const mode = await sendTestNotification(hideAmounts);
      if (!mountedRef.current) return;
      if (mode === 'os') showToast('Notifikasi uji dijadwalkan (1 detik).');
      else if (mode === 'web') showToast('Notifikasi browser terkirim.');
      else showToast('Pengingat Arus aktif: piutang, batas aman, & tabungan siap dipantau.');
    } catch (error) {
      if (mountedRef.current) {
        showError('Notifikasi uji gagal', error instanceof Error ? error.message : 'Coba lagi.');
      }
    } finally {
      if (mountedRef.current) setTesting(false);
    }
  }

  const sectionBox = {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous' as const,
    backgroundColor: palette.surfaceSecondary,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    gap: spacing.xs,
  };

  const permissionNote =
    permission === 'granted'
      ? 'Izin perangkat aktif.'
      : permission === 'denied'
        ? 'Izin ditolak di perangkat; pengingat in-app tetap aktif.'
        : Platform.OS === 'web'
          ? 'Opsional di browser; Pusat Notifikasi in-app selalu aktif.'
          : 'Kirim pengingat terjadwal langsung ke perangkat.';

  const busy = saving || testing || requestingPerm;

  return (
    <BottomSheet visible={visible} title="Pengaturan notifikasi" dismissible={!busy} onClose={onClose} avoidKeyboard>
      <View style={sectionBox}>
        <SectionToggle
          icon="bell"
          title="Aktifkan pengingat"
          subtitle="Pantau jatuh tempo, batas aman, dan jadwal tabungan secara lokal."
          value={draft.enabled}
          onValueChange={(enabled) => setDraft((prev) => ({ ...prev, enabled }))}
        />

        <CollapsibleContent open={draft.enabled}>
          <View style={{ paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: palette.borderSubtle }}>
            <SectionToggle
              icon="bell-ring"
              title="Notifikasi perangkat (OS)"
              subtitle={permissionNote}
              value={draft.osPushEnabled}
              onValueChange={(next) => {
                void toggleOsPush(next);
              }}
            />
          </View>
        </CollapsibleContent>
      </View>

      <CollapsibleContent open={draft.enabled}>
        <View style={{ gap: spacing.sm }}>
          {/* 1. Utang & Piutang Jatuh Tempo */}
          <View style={sectionBox}>
            <SectionToggle
              icon="debts"
              title="Piutang & utang jatuh tempo"
              subtitle="Ingatkan sebelum dan saat tanggal jatuh tempo tiba."
              value={draft.dueReminders}
              onValueChange={(dueReminders) => setDraft((prev) => ({ ...prev, dueReminders }))}
            />
            <CollapsibleContent open={draft.dueReminders}>
              <View style={{ gap: 6, paddingTop: 4 }}>
                <AppText variant="micro">Ingatkan lebih awal</AppText>
                <ChoiceChips
                  items={LEAD_OPTIONS}
                  value={String(draft.dueLeadDays) as '1' | '3' | '7'}
                  onChange={(value) => setDraft((prev) => ({ ...prev, dueLeadDays: Number(value) as 1 | 3 | 7 }))}
                />
              </View>
            </CollapsibleContent>
          </View>

          {/* 2. Batas Keamanan Keuangan */}
          <View style={sectionBox}>
            <SectionToggle
              icon="shield"
              title="Batas keamanan keuangan"
              subtitle="Peringatan jika saldo atau daya tahan turun di bawah batas aman."
              value={draft.safetyAlerts}
              onValueChange={(safetyAlerts) => setDraft((prev) => ({ ...prev, safetyAlerts }))}
            />
            <CollapsibleContent open={draft.safetyAlerts}>
              <View style={{ gap: spacing.xs, paddingTop: 4 }}>
                <MoneyInput
                  label="Batas saldo aman (kosongkan untuk nonaktif)"
                  value={safeBalanceText}
                  onChangeText={(value) => setSafeBalanceText(digitsOnly(value))}
                />
                <View style={{ gap: 5 }}>
                  <AppText variant="micro">Ambang daya tahan saldo (runway)</AppText>
                  <ChoiceChips
                    items={RUNWAY_OPTIONS}
                    value={String(draft.minRunwayDays) as '7' | '14' | '30'}
                    onChange={(value) => setDraft((prev) => ({ ...prev, minRunwayDays: Number(value) as 7 | 14 | 30 }))}
                  />
                </View>
              </View>
            </CollapsibleContent>
          </View>

          {/* 3. Pengingat Mengisi Tabungan */}
          <View style={sectionBox}>
            <SectionToggle
              icon="savings"
              title="Pengingat isi tabungan"
              subtitle="Ingatkan saat target aktif belum diisi melewati ritme pilihan."
              value={draft.savingsReminders}
              onValueChange={(savingsReminders) => setDraft((prev) => ({ ...prev, savingsReminders }))}
            />
            <CollapsibleContent open={draft.savingsReminders}>
              <View style={{ gap: 6, paddingTop: 4 }}>
                <AppText variant="micro">Ritme pengingat</AppText>
                <ChoiceChips
                  items={CADENCE_OPTIONS}
                  value={String(draft.savingsCadenceDays) as '3' | '7' | '14' | '30'}
                  onChange={(value) =>
                    setDraft((prev) => ({ ...prev, savingsCadenceDays: Number(value) as 3 | 7 | 14 | 30 }))
                  }
                />
              </View>
            </CollapsibleContent>
          </View>

          {/* Jam Pengingat */}
          <View style={sectionBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <AppIcon name="clock" size={14} color={palette.accentPrimary} />
              <AppText variant="caption" style={{ color: palette.textPrimary }}>
                Jam pengingat lokal
              </AppText>
            </View>
            <ChoiceChips
              items={HOUR_OPTIONS}
              value={String(draft.reminderHour) as '8' | '9' | '19' | '20'}
              onChange={(value) => setDraft((prev) => ({ ...prev, reminderHour: Number(value) as 8 | 9 | 19 | 20 }))}
            />
          </View>
        </View>
      </CollapsibleContent>

      <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
        <AppButton title="Simpan pengaturan" icon="check" loading={saving} disabled={testing || requestingPerm} onPress={handleSave} />
        <AppButton
          title="Uji notifikasi sekarang"
          variant="secondary"
          size="sm"
          icon="bell-ring"
          loading={testing}
          disabled={!draft.enabled || saving || requestingPerm}
          onPress={handleTest}
        />
      </View>
    </BottomSheet>
  );
}
