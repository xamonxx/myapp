import { TextInput } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import UnlockScreen from '@/app/unlock';
import { AppButton } from '@/components/app-button';
import { PressableScale } from '@/components/pressable-scale';
import { useAppStore } from '@/stores/app-store';
import { attemptUnlock, pinLockStatus } from './pin-service';

jest.mock('./pin-service', () => ({ attemptUnlock: jest.fn(), pinLockStatus: jest.fn() }));

const open = { lockedForMs: 0, attemptsLeft: 5 };

describe('layar unlock PIN', () => {
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(pinLockStatus).mockResolvedValue(open);
    useAppStore.setState({ locked: true });
  });
  afterEach(() => { act(() => tree?.unmount()); });
  async function render() {
    await act(async () => { tree = renderer.create(<UnlockScreen />); });
  }
  function enterPin(value: string) {
    act(() => { tree.root.findByType(TextInput).props.onChangeText(value); });
  }

  it('hanya menyediakan unlock PIN dan membuka untuk PIN benar', async () => {
    jest.mocked(attemptUnlock).mockResolvedValue({ status: 'unlocked' });
    await render();
    expect(tree.root.findAllByType(PressableScale)).toHaveLength(1);
    expect(tree.root.findByType(AppButton).props.title).toBe('Buka dengan PIN');
    enterPin('4321');
    await act(async () => { await tree.root.findByType(AppButton).props.onPress(); });
    expect(useAppStore.getState().locked).toBe(false);
  });

  it('tetap terkunci dan membersihkan input untuk PIN salah', async () => {
    jest.mocked(attemptUnlock).mockResolvedValue({ status: 'wrong', lock: { lockedForMs: 0, attemptsLeft: 3 } });
    await render();
    enterPin('1234');
    await act(async () => { await tree.root.findByType(AppButton).props.onPress(); });
    expect(useAppStore.getState().locked).toBe(true);
    expect(tree.root.findByType(TextInput).props.value).toBe('');
    const output = JSON.stringify(tree.toJSON());
    expect(output).toContain('PIN salah');
    expect(output).toContain('Sisa 3 percobaan');
  });

  it('menutup input dan menghitung mundur selama jeda berlaku', async () => {
    jest.mocked(attemptUnlock).mockResolvedValue({ status: 'wrong', lock: { lockedForMs: 30_000, attemptsLeft: 0 } });
    await render();
    enterPin('1234');
    await act(async () => { await tree.root.findByType(AppButton).props.onPress(); });

    expect(tree.root.findByType(TextInput).props.editable).toBe(false);
    expect(tree.root.findByType(AppButton).props.disabled).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Coba lagi dalam 30 detik');
  });

  it('menghormati jeda yang masih tersisa dari sesi sebelumnya', async () => {
    jest.mocked(pinLockStatus).mockResolvedValue({ lockedForMs: 90_000, attemptsLeft: 0 });
    await render();

    expect(tree.root.findByType(AppButton).props.disabled).toBe(true);
    expect(tree.root.findByType(AppButton).props.title).toBe('Tunggu 1 menit 30 detik');
    expect(attemptUnlock).not.toHaveBeenCalled();
  });

  it('tidak memverifikasi dua kali atau membuka setelah layar dilepas', async () => {
    let finish!: () => void;
    jest.mocked(attemptUnlock).mockImplementation(() => new Promise((resolve) => { finish = () => resolve({ status: 'unlocked' }); }));
    await render();
    enterPin('1234');
    const press = tree.root.findByType(AppButton).props.onPress;
    let pending!: Promise<void>;
    act(() => { pending = press(); void press(); });
    expect(attemptUnlock).toHaveBeenCalledTimes(1);
    act(() => { tree.unmount(); });
    await act(async () => { finish(); await pending; });
    expect(useAppStore.getState().locked).toBe(true);
  });
});
