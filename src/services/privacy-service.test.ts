import { useAppStore } from '@/stores/app-store';
import { persistAmountPrivacy } from './privacy-service';

describe('persistensi privasi nominal', () => {
  beforeEach(() => useAppStore.setState({ hideAmounts: false, privacySaving: false }));
  it('menahan toggle kedua selama penulisan pertama belum selesai', async () => {
    let finish!: () => void;
    const repository = { setSetting: jest.fn(() => new Promise<void>((resolve) => { finish = resolve; })) };
    const pending = persistAmountPrivacy(repository, true);
    await persistAmountPrivacy(repository, false);
    expect(repository.setSetting).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState()).toMatchObject({ hideAmounts: true, privacySaving: true });
    finish();
    await pending;
    expect(useAppStore.getState()).toMatchObject({ hideAmounts: true, privacySaving: false });
  });
  it('mengembalikan nilai sebelumnya secara eksplisit saat gagal', async () => {
    useAppStore.setState({ hideAmounts: true });
    const repository = { setSetting: jest.fn().mockRejectedValue(new Error('disk full')) };
    await expect(persistAmountPrivacy(repository, false)).rejects.toThrow('disk full');
    expect(useAppStore.getState()).toMatchObject({ hideAmounts: true, privacySaving: false });
  });
});
