import { create } from 'zustand';

import type { FinanceRepository } from '@/database/repository';
import {
  computeActiveNotifications,
  getOsNotificationPermissionStatus,
  loadNotificationPrefs,
  loadReadNotificationIds,
  persistReadNotificationIds,
  saveNotificationPrefs,
  syncScheduledOsNotifications,
} from '@/services/notification-service';
import { useAppStore } from '@/stores/app-store';
import {
  DEFAULT_NOTIFICATION_PREFS,
  type AppNotification,
  type NotificationPrefs,
} from '@/utils/notifications';

type NotificationState = {
  ready: boolean;
  items: AppNotification[];
  unreadCount: number;
  urgentCount: number;
  prefs: NotificationPrefs;
  readIds: string[];
  lastScheduledSignature: string | null;
  sync: (repository: FinanceRepository) => Promise<void>;
  markRead: (repository: FinanceRepository, id: string) => Promise<void>;
  markAllRead: (repository: FinanceRepository) => Promise<void>;
  updatePrefs: (repository: FinanceRepository, next: Partial<NotificationPrefs>) => Promise<NotificationPrefs>;
  reset: () => void;
};

function buildScheduleSignature({
  debts,
  savings,
  prefs,
  hideAmounts,
  permission,
}: {
  debts: { id: string; due_date: string | null; remaining_amount: number }[];
  savings: { id: string; name: string; current_amount: number; target_amount: number }[];
  prefs: NotificationPrefs;
  hideAmounts: boolean;
  permission: string;
}) {
  const debtSig = debts
    .filter((item) => item.remaining_amount > 0 && Boolean(item.due_date))
    .slice(0, 20)
    .map((item) => `${item.id}:${item.due_date}:${item.remaining_amount}`)
    .join(',');
  const savingsSig = savings
    .filter((item) => item.current_amount < item.target_amount)
    .map((item) => `${item.id}:${item.name}`)
    .join(',');
  return JSON.stringify({
    enabled: prefs.enabled,
    osPushEnabled: prefs.osPushEnabled,
    dueReminders: prefs.dueReminders,
    dueLeadDays: prefs.dueLeadDays,
    savingsReminders: prefs.savingsReminders,
    savingsCadenceDays: prefs.savingsCadenceDays,
    reminderHour: prefs.reminderHour,
    hideAmounts,
    permission,
    debtSig,
    savingsSig,
  });
}

let syncSeq = 0;
let writeQueue: Promise<unknown> = Promise.resolve();

export const useNotificationStore = create<NotificationState>((set, get) => ({
  ready: false,
  items: [],
  unreadCount: 0,
  urgentCount: 0,
  prefs: { ...DEFAULT_NOTIFICATION_PREFS },
  readIds: [],
  lastScheduledSignature: null,

  sync: async (repository) => {
    const requestId = (syncSeq += 1);
    const [result, permission] = await Promise.all([
      computeActiveNotifications(repository),
      getOsNotificationPermissionStatus(),
    ]);
    if (requestId !== syncSeq) return;

    const hideAmounts = useAppStore.getState().hideAmounts;
    const signature = buildScheduleSignature({
      debts: result.debts,
      savings: result.savings,
      prefs: result.prefs,
      hideAmounts,
      permission,
    });
    const shouldSchedule = get().lastScheduledSignature !== signature;

    set({
      ready: true,
      items: result.items,
      unreadCount: result.unreadCount,
      urgentCount: result.urgentCount,
      prefs: result.prefs,
      readIds: Array.from(result.readIds),
      ...(shouldSchedule ? { lastScheduledSignature: signature } : {}),
    });

    if (shouldSchedule) {
      void syncScheduledOsNotifications({
        debts: result.debts,
        savings: result.savings,
        prefs: result.prefs,
        hideAmounts,
      }).then((scheduled) => {
        if (!scheduled && get().lastScheduledSignature === signature) {
          set({ lastScheduledSignature: null });
        }
      });
    }
  },

  markRead: (repository, id) => {
    const task = writeQueue.catch(() => undefined).then(async () => {
      syncSeq += 1;
      const current = get();
      const baseRead = current.ready ? current.readIds : Array.from(await loadReadNotificationIds(repository));
      if (baseRead.includes(id)) return;
      const nextRead = [...baseRead, id];
      const snapshot = get();
      const items = snapshot.items.map((item) => (item.id === id ? { ...item, read: true } : item));
      const unreadCount = items.reduce((count, item) => count + (item.read ? 0 : 1), 0);
      const urgentCount = items.reduce((count, item) => count + (!item.read && item.severity === 'urgent' ? 1 : 0), 0);
      set({ items, unreadCount, urgentCount, readIds: nextRead });
      try {
        await persistReadNotificationIds(repository, nextRead);
      } catch (error) {
        set({ items: snapshot.items, unreadCount: snapshot.unreadCount, urgentCount: snapshot.urgentCount, readIds: snapshot.readIds });
        throw error;
      }
    });
    writeQueue = task.catch(() => undefined);
    return task;
  },

  markAllRead: (repository) => {
    const task = writeQueue.catch(() => undefined).then(async () => {
      syncSeq += 1;
      const current = get();
      if (!current.items.length || current.unreadCount === 0) return;
      const baseRead = current.ready ? current.readIds : Array.from(await loadReadNotificationIds(repository));
      const nextRead = Array.from(new Set([...baseRead, ...current.items.map((item) => item.id)]));
      const items = current.items.map((item) => ({ ...item, read: true }));
      set({ items, unreadCount: 0, urgentCount: 0, readIds: nextRead });
      try {
        await persistReadNotificationIds(repository, nextRead);
      } catch (error) {
        set({ items: current.items, unreadCount: current.unreadCount, urgentCount: current.urgentCount, readIds: current.readIds });
        throw error;
      }
    });
    writeQueue = task.catch(() => undefined);
    return task;
  },

  updatePrefs: (repository, patch) => {
    const task = writeQueue.catch(() => undefined).then(async () => {
      syncSeq += 1;
      const current = get();
      const basePrefs = current.ready ? current.prefs : await loadNotificationPrefs(repository);
      const merged = { ...basePrefs, ...patch };
      const saved = await saveNotificationPrefs(repository, merged);
      set({ prefs: saved });
      await get().sync(repository);
      return saved;
    });
    writeQueue = task.catch(() => undefined);
    return task;
  },

  reset: () => {
    syncSeq += 1;
    set({
      ready: false,
      items: [],
      unreadCount: 0,
      urgentCount: 0,
      prefs: { ...DEFAULT_NOTIFICATION_PREFS },
      readIds: [],
      lastScheduledSignature: null,
    });
  },
}));
