import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AccessibilityInfo, Modal, ScrollView, StyleSheet } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { showConfirm, showError, showToast, useFeedbackStore } from '@/stores/feedback-store';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { FeedbackHost } from './feedback-host';
import { PressableScale } from './pressable-scale';
import { AppButton } from './app-button';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }) }));

describe('feedback dan tombol aksi', () => {
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.useFakeTimers();
    useFeedbackStore.setState({ hosts: [], dialog: null, toast: null });
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockImplementation(async (value) => value);
  });
  afterEach(() => { act(() => tree?.unmount()); jest.restoreAllMocks(); jest.useRealTimers(); });
  it('membatasi wadah toast dan membungkus seluruh pesan panjang', async () => {
    const message = 'Transfer ke rekening tujuan berhasil dicatat. '.repeat(5);
    await act(async () => { showToast(message); tree = renderer.create(<FeedbackHost />); });
    const toast = tree.root.findByType(PressableScale);
    expect(StyleSheet.flatten(toast.props.containerStyle)).toMatchObject({ width: '100%', maxWidth: 360 });
    const text = tree.root.findByType(AppText);
    expect(text.props.numberOfLines).toBeUndefined();
    act(() => jest.advanceTimersByTime(3200));
    expect(useFeedbackStore.getState().toast?.message).toBe(message);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(message);
  });
  it('timer toast lama tidak menghapus pesan penggantinya', async () => {
    await act(async () => { tree = renderer.create(<FeedbackHost />); showToast('Pertama'); });
    const first = useFeedbackStore.getState().toast!.id;
    await act(async () => { showToast('Kedua'); });
    act(() => useFeedbackStore.getState().clearToast(first));
    expect(useFeedbackStore.getState().toast?.message).toBe('Kedua');
    await act(async () => { jest.advanceTimersByTime(3200); });
    expect(useFeedbackStore.getState().toast).toBeNull();
  });
  it('hanya permukaan teratas yang menampilkan toast', async () => {
    await act(async () => {
      showToast('Tersimpan');
      tree = renderer.create(<><FeedbackHost /><FeedbackHost priority={1} /><FeedbackHost priority={2} inlineDialog /></>);
    });
    expect(tree.root.findAllByType(PressableScale)).toHaveLength(1);
    expect(useFeedbackStore.getState().hosts.map((host) => host.priority)).toEqual([1, 2]);
    await act(async () => { tree.update(<FeedbackHost />); });
    expect(tree.root.findAllByType(PressableScale)).toHaveLength(1);
  });
  it('memproses Batal dan Pilih backup hanya untuk dialog aktif di dalam root sentuhan modal', async () => {
    const pick = jest.fn();
    const open = () => showConfirm({ title: 'Ganti seluruh data?', confirmText: 'Pilih backup', destructive: true, onConfirm: pick });
    await act(async () => { tree = renderer.create(<FeedbackHost />); open(); });
    const modal = tree.root.findByType(Modal);
    const root = modal.findByType(GestureHandlerRootView);
    const actions = () => root.findAllByType(PressableScale);
    expect(actions().map((item) => item.props.accessibilityLabel)).toEqual(['Batal', 'Pilih backup']);
    const [cancel, confirm] = actions().map((item) => item.props.onPress);
    await act(async () => { await cancel(); await confirm(); });
    expect(useFeedbackStore.getState().dialog).toBeNull();
    expect(pick).not.toHaveBeenCalled();

    await act(async () => { open(); });
    const pickAgain = actions()[1].props.onPress;
    await act(async () => { await confirm(); await pickAgain(); await pickAgain(); });
    expect(pick).toHaveBeenCalledTimes(1);
    expect(useFeedbackStore.getState().dialog).toBeNull();
  });

  it('dialog di atas panel memakai satu jendela dan mengembalikan sentuhan setelah ditutup', async () => {
    const close = jest.fn();
    await act(async () => {
      tree = renderer.create(<><FeedbackHost /><BottomSheet visible title="Kategori" onClose={close} /></>);
    });
    await act(async () => { showError('Coba lagi'); });
    expect(tree.root.findAllByType(Modal)).toHaveLength(1);
    const root = tree.root.findByType(Modal).findByType(GestureHandlerRootView);
    const action = (label: string) => root.findAllByType(PressableScale).find((node) => node.props.accessibilityLabel === label)!;
    await act(async () => { await action('Mengerti').props.onPress(); });
    expect(useFeedbackStore.getState().dialog).toBeNull();
    expect(close).not.toHaveBeenCalled();
    await act(async () => { action('Tutup').props.onPress(); });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('dialog bisa digulir dan kegagalan callback async menjadi feedback', async () => {
    await act(async () => {
      showConfirm({ title: 'Konfirmasi', message: 'Pesan panjang '.repeat(50), confirmText: 'Lanjutkan tindakan yang sangat panjang', onConfirm: async () => { throw new Error('Gagal menyimpan'); } });
      tree = renderer.create(<FeedbackHost inlineDialog />);
    });
    expect(tree.root.findByType(ScrollView)).toBeDefined();
    const confirm = tree.root.findAllByType(PressableScale).find((node) => node.props.accessibilityLabel.startsWith('Lanjutkan'))!;
    await act(async () => { await confirm.props.onPress(); });
    expect(useFeedbackStore.getState().dialog).toMatchObject({ tone: 'danger', message: 'Gagal menyimpan' });
  });
  it('tombol menahan simpan ganda sampai promise selesai dan bisa dicoba lagi', async () => {
    let finish!: () => void;
    const save = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    act(() => { tree = renderer.create(<AppButton title="Simpan" onPress={save} />); });
    const press = tree.root.findByType(PressableScale).props.onPress;
    let pending!: Promise<void>;
    act(() => { pending = press(); void press(); });
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); await pending; });
    save.mockResolvedValueOnce();
    await act(async () => { await press(); });
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('tombol nonaktif tidak menjalankan aksi', async () => {
    const save = jest.fn();
    act(() => { tree = renderer.create(<AppButton title="Simpan" disabled onPress={save} />); });
    await tree.root.findByType(PressableScale).props.onPress();
    expect(save).not.toHaveBeenCalled();
    showError('Selesai');
  });
});
