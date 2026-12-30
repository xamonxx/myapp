import type { FinanceRepository } from '@/database/repository';
import { useAppStore } from '@/stores/app-store';
import { useNotificationStore } from '@/stores/notification-store';

export async function persistAmountPrivacy(
  repository: Pick<FinanceRepository, 'setSetting'> & Partial<FinanceRepository>,
  value: boolean,
) {
  const previous = useAppStore.getState();
  if (previous.privacySaving) return;
  useAppStore.setState({ privacySaving: true, hideAmounts: value });
  try {
    await repository.setSetting('hide_amounts', String(value));
    if (typeof repository.listDebts === 'function' && useNotificationStore.getState().ready) {
      void useNotificationStore.getState().sync(repository as FinanceRepository).catch(() => undefined);
    }
  } catch (error) {
    useAppStore.setState({ hideAmounts: previous.hideAmounts });
    throw error;
  } finally {
    useAppStore.setState({ privacySaving: false });
  }
}
