import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { FinanceRepository } from '@/database/repository';
import { localTodayIso } from '@/utils/date';
import {
  DEFAULT_NOTIFICATION_PREFS,
  evaluateNotifications,
  normalizeNotificationPrefs,
  type AppNotification,
  type NotificationPrefs,
} from '@/utils/notifications';

const PREFS_KEY = 'notification_prefs_v1';
const READ_IDS_KEY = 'notification_read_v1';
const ANDROID_CHANNEL_ID = 'arus-reminders';

let handlerConfigured = false;
let scheduleQueue: Promise<void> = Promise.resolve();

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Pengingat Keuangan Arus',
    description: 'Pengingat piutang jatuh tempo, batas keamanan saldo, dan jadwal tabungan.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: '#0070F3',
  }).catch(() => undefined);
}

export function ensureNotificationHandler() {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function loadNotificationPrefs(repository: FinanceRepository): Promise<NotificationPrefs> {
  const raw = await repository.getSetting(PREFS_KEY);
  if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
  try {
    return normalizeNotificationPrefs(JSON.parse(raw) as Partial<NotificationPrefs>);
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export async function saveNotificationPrefs(repository: FinanceRepository, prefs: NotificationPrefs) {
  const normalized = normalizeNotificationPrefs(prefs);
  await repository.setSetting(PREFS_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function loadReadNotificationIds(repository: FinanceRepository): Promise<Set<string>> {
  const raw = await repository.getSetting(READ_IDS_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((entry): entry is string => typeof entry === 'string'));
  } catch {
    return new Set();
  }
}

export async function persistReadNotificationIds(repository: FinanceRepository, ids: Iterable<string>) {
  const unique = Array.from(new Set(ids)).slice(-500);
  await repository.setSetting(READ_IDS_KEY, JSON.stringify(unique));
  return new Set(unique);
}

export async function getOsNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return 'unsupported';
    if (window.Notification.permission === 'granted') return 'granted';
    if (window.Notification.permission === 'denied') return 'denied';
    return 'undetermined';
  }
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted || permission.status === 'granted') return 'granted';
    if (permission.status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unsupported';
  }
}

export async function requestOsNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return false;
    if (window.Notification.permission === 'granted') return true;
    try {
      const result = await window.Notification.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }

  ensureNotificationHandler();
  await ensureAndroidChannel();

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted || existing.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.status === 'granted';
}

export async function computeActiveNotifications(repository: FinanceRepository) {
  const today = localTodayIso();
  const [debts, savings, lastSavingsDepositByGoal, budgetHealth, prefs, readIds] = await Promise.all([
    repository.listDebts(),
    repository.listSavings(),
    repository.getSavingsLastDepositMap(),
    repository.getBudgetHealth(today),
    loadNotificationPrefs(repository),
    loadReadNotificationIds(repository),
  ]);

  const items = evaluateNotifications({
    today,
    debts,
    savings,
    lastSavingsDepositByGoal,
    budgetHealth,
    prefs,
    readIds,
  });

  const unreadCount = items.reduce((count, item) => count + (item.read ? 0 : 1), 0);
  const urgentCount = items.reduce((count, item) => count + (!item.read && item.severity === 'urgent' ? 1 : 0), 0);

  return { items, unreadCount, urgentCount, prefs, readIds, debts, savings };
}

function buildScheduledDate(isoDate: string, hour: number) {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day, hour, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function syncScheduledOsNotifications({
  debts,
  savings,
  prefs,
  hideAmounts,
}: {
  debts: Awaited<ReturnType<FinanceRepository['listDebts']>>;
  savings: Awaited<ReturnType<FinanceRepository['listSavings']>>;
  prefs: NotificationPrefs;
  hideAmounts: boolean;
}): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(true);

  const task = scheduleQueue.catch(() => undefined).then(async () => {
    ensureNotificationHandler();
    await ensureAndroidChannel();

    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!prefs.enabled || !prefs.osPushEnabled) return true;

      const status = await getOsNotificationPermissionStatus();
      if (status !== 'granted') return false;

      const nowMs = Date.now();

      // Saring jatuh tempo yang masih akan datang SEBELUM membatasi 20 item
      // agar utang overdue lama tidak menggusur jadwal pengingat mendatang.
      if (prefs.dueReminders) {
        const upcoming = debts
          .filter((debt) => {
            if (debt.remaining_amount <= 0 || !debt.due_date) return false;
            const dueAt = buildScheduledDate(debt.due_date, prefs.reminderHour);
            return Boolean(dueAt && dueAt.getTime() > nowMs + 60_000);
          })
          .slice(0, 20);

        for (const debt of upcoming) {
          if (!debt.due_date) continue;
          const dueAt = buildScheduledDate(debt.due_date, prefs.reminderHour);
          if (!dueAt) continue;
          const roleLabel = debt.type === 'RECEIVABLE' ? 'Piutang' : 'Utang';
          const personPhrase = debt.type === 'RECEIVABLE' ? `dari ${debt.person_name}` : `ke ${debt.person_name}`;
          const body = hideAmounts
            ? `Periksa rincian ${roleLabel.toLowerCase()} ${personPhrase} di Arus.`
            : `Sisa Rp ${debt.remaining_amount.toLocaleString('id-ID')} · ketuk untuk membuka rincian.`;

          if (dueAt.getTime() > nowMs + 60_000) {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: `${roleLabel} ${personPhrase} jatuh tempo hari ini`,
                body,
                data: { route: `/debt/${debt.id}` },
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: dueAt,
                channelId: ANDROID_CHANNEL_ID,
              },
            });
          }

          if (prefs.dueLeadDays > 0) {
            const leadAt = new Date(dueAt.getTime() - prefs.dueLeadDays * 86_400_000);
            if (leadAt.getTime() > nowMs + 60_000) {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title: `${roleLabel} ${personPhrase} jatuh tempo ${prefs.dueLeadDays} hari lagi`,
                  body,
                  data: { route: `/debt/${debt.id}` },
                },
                trigger: {
                  type: Notifications.SchedulableTriggerInputTypes.DATE,
                  date: leadAt,
                  channelId: ANDROID_CHANNEL_ID,
                },
              });
            }
          }
        }
      }

      // Jadwalkan pengingat rutin mengisi tabungan bila ada target aktif
      if (prefs.savingsReminders) {
        const activeGoals = savings.filter((goal) => goal.current_amount < goal.target_amount);
        if (activeGoals.length > 0) {
          const primary = activeGoals[0];
          const body =
            activeGoals.length === 1
              ? `Sisihkan sedikit untuk target ${primary.name} agar progresmu tetap jalan.`
              : `Kamu punya ${activeGoals.length} target tabungan aktif, termasuk ${primary.name}.`;

          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Waktunya mengisi tabungan',
              body,
              data: { route: '/(tabs)/savings' },
            },
            trigger:
              prefs.savingsCadenceDays === 7
                ? {
                    type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                    weekday: 1, // Minggu pagi/malam sesuai jam pilihan
                    hour: prefs.reminderHour,
                    minute: 0,
                    channelId: ANDROID_CHANNEL_ID,
                  }
                : {
                    type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                    seconds: prefs.savingsCadenceDays * 86_400,
                    repeats: true,
                    channelId: ANDROID_CHANNEL_ID,
                  },
          });
        }
      }
      return true;
    } catch {
      // Penjadwalan OS bersifat best-effort agar tidak mengganggu operasi ledger lokal.
      return false;
    }
  });

  scheduleQueue = task.then(() => undefined, () => undefined);
  return task;
}

export async function sendTestNotification(hideAmounts: boolean): Promise<'os' | 'web' | 'in-app'> {
  const title = 'Pengingat Arus aktif';
  const body = hideAmounts
    ? 'Notifikasi jatuh tempo, batas keamanan, dan tabungan siap berjalan.'
    : 'Pengingat piutang jatuh tempo, batas aman Rp 500 rb, dan tabungan sudah aktif.';

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.Notification !== 'undefined') {
      if (window.Notification.permission === 'granted') {
        try {
          new window.Notification(title, { body });
          return 'web';
        } catch {
          return 'in-app';
        }
      }
    }
    return 'in-app';
  }

  const granted = await requestOsNotificationPermission();
  if (!granted) return 'in-app';

  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { route: '/notifications' } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
      channelId: ANDROID_CHANNEL_ID,
    },
  });
  return 'os';
}

export function extractNotificationRoute(response: Notifications.NotificationResponse | null | undefined): string | null {
  const raw = response?.notification?.request?.content?.data?.route;
  if (raw === '/notifications' || raw === '/(tabs)/savings') return raw;
  return typeof raw === 'string' && /^\/debt\/[A-Za-z0-9_-]+$/.test(raw) ? raw : null;
}

export type { AppNotification };
