import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { StartupErrorScreen } from '@/components/startup-error-screen';
import { useRepository } from '@/database/use-repository';
import { hasPin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { AppBootstrap } from './app-bootstrap';

jest.mock('@/database/use-repository', () => ({ useRepository: jest.fn() }));
jest.mock('@/security/pin-service', () => ({ hasPin: jest.fn() }));
jest.mock('@/components/startup-error-screen', () => ({ StartupErrorScreen: () => null }));

describe('startup fail closed', () => {
  let tree: ReactTestRenderer;
  const repository = { getSetting: jest.fn() };
  beforeEach(() => {
    jest.resetAllMocks();
    useAppStore.setState({ initialized: false, onboardingComplete: false, locked: false, hideAmounts: false });
    jest.mocked(useRepository).mockReturnValue(repository as unknown as ReturnType<typeof useRepository>);
    repository.getSetting.mockResolvedValue('true');
    jest.mocked(hasPin).mockResolvedValue(true);
  });
  afterEach(() => act(() => tree?.unmount()));
  it.each(['database', 'secure-store'])('tidak melanjutkan onboarding ketika %s gagal, bisa dicoba lagi', async (kind) => {
    if (kind === 'database') repository.getSetting.mockRejectedValueOnce(new Error('database busy'));
    else jest.mocked(hasPin).mockRejectedValueOnce(new Error('keystore locked'));
    await act(async () => { tree = renderer.create(<AppBootstrap>content</AppBootstrap>); });
    expect(useAppStore.getState()).toMatchObject({ initialized: false, locked: true });
    expect(tree.root.findByType(StartupErrorScreen).props.error).toBeInstanceOf(Error);
    await act(async () => { tree.root.findByType(StartupErrorScreen).props.onRetry(); });
    expect(useAppStore.getState()).toMatchObject({ initialized: true, onboardingComplete: true, locked: true, hideAmounts: true });
  });
  it('PIN yang sudah ada tetap meminta unlock walaupun flag onboarding hilang', async () => {
    repository.getSetting.mockResolvedValue(null);
    await act(async () => { tree = renderer.create(<AppBootstrap />); });
    expect(useAppStore.getState()).toMatchObject({ initialized: true, onboardingComplete: true, locked: true });
  });
  it('instalasi baru tanpa PIN tetap menuju onboarding', async () => {
    repository.getSetting.mockResolvedValue(null);
    jest.mocked(hasPin).mockResolvedValue(false);
    await act(async () => { tree = renderer.create(<AppBootstrap />); });
    expect(useAppStore.getState()).toMatchObject({ initialized: true, onboardingComplete: false, locked: false });
  });

  /**
   * Panggilan native yang menggantung tidak reject, jadi tanpa batas waktu
   * aplikasi berhenti di layar "Menyiapkan Arus…" selamanya tanpa petunjuk.
   */
  it.each([
    ['database', 'Database lokal'],
    ['secure-store', 'Penyimpanan aman perangkat'],
  ])('menampilkan galat ketika %s menggantung tanpa pernah settle', async (kind, label) => {
    jest.useFakeTimers();
    const forever = new Promise(() => undefined);
    if (kind === 'database') repository.getSetting.mockReturnValueOnce(forever);
    else jest.mocked(hasPin).mockReturnValueOnce(forever as Promise<boolean>);

    await act(async () => { tree = renderer.create(<AppBootstrap>content</AppBootstrap>); });
    expect(useAppStore.getState().initialized).toBe(false);

    await act(async () => { jest.advanceTimersByTime(10_000); });

    expect(tree.root.findByType(StartupErrorScreen).props.error.message).toContain(label);
    expect(useAppStore.getState()).toMatchObject({ initialized: false, locked: true });
    jest.useRealTimers();
  });
});
