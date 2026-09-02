import type { FinanceRepository } from '@/database/repository';
import { useAppStore } from '@/stores/app-store';

export async function persistAmountPrivacy(repository: Pick<FinanceRepository, 'setSetting'>, value: boolean) {
  const previous = useAppStore.getState();
  if (previous.privacySaving) return;
  useAppStore.setState({ privacySaving: true, hideAmounts: value });
  try {
    await repository.setSetting('hide_amounts', String(value));
  } catch (error) {
    useAppStore.setState({ hideAmounts: previous.hideAmounts });
    throw error;
  } finally {
    useAppStore.setState({ privacySaving: false });
  }
}
