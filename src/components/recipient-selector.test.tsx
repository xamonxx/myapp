import { Switch } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import { useRepository } from '@/database/use-repository';
import { AppButton } from './app-button';
import { BottomSheet } from './bottom-sheet';
import { FormField } from './form-field';
import { PressableScale } from './pressable-scale';
import { RecipientSelector } from './recipient-selector';

jest.mock('@/database/use-repository', () => ({ useRepository: jest.fn() }));
// The switch's native view is unavailable in the Jest renderer.
jest.mock('react-native/Libraries/Components/Switch/Switch', () => ({ __esModule: true, default: () => null }));
jest.mock('./bottom-sheet', () => ({ BottomSheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? children : null }));

describe('pemilih penerima', () => {
  const saved = { id: 'r1', bank_name: 'BRI', account_number: '00123456789', account_holder: 'Budi' };
  const repository = { listTransferRecipients: jest.fn(), saveTransferRecipient: jest.fn(), archiveTransferRecipient: jest.fn() };
  const onChange = jest.fn();
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(useRepository).mockReturnValue(repository as unknown as ReturnType<typeof useRepository>);
    repository.listTransferRecipients.mockResolvedValue([saved]);
    repository.saveTransferRecipient.mockResolvedValue(saved);
    repository.archiveTransferRecipient.mockResolvedValue(undefined);
  });
  afterEach(() => act(() => tree?.unmount()));
  const button = (title: string) => tree.root.findAllByType(AppButton).find((node) => node.props.title === title)!;
  const pressable = (label: string) => tree.root.findAllByType(PressableScale).find((node) => node.props.accessibilityLabel === label)!;
  async function open() {
    await act(async () => { tree = renderer.create(<RecipientSelector value={null} onChange={onChange} />); });
    await act(async () => { pressable('Pilih penerima transfer').props.onPress(); });
  }
  function fill() {
    act(() => {
      for (const [label, value] of [['Bank tujuan', ' bri '], ['Nomor rekening', '00123456789'], ['Atas nama', 'Budi']]) {
        tree.root.findAllByType(FormField).find((node) => node.props.label === label)!.props.onChangeText(value);
      }
    });
  }

  it('memilih penerima tersimpan dan menyaring daftar', async () => {
    await open();
    act(() => { tree.root.findByType(FormField).props.onChangeText('tidak ada'); });
    expect(JSON.stringify(tree.toJSON())).toContain('Penerima tidak ditemukan');
    act(() => { tree.root.findByType(FormField).props.onChangeText('00123'); });
    act(() => { pressable('Pilih Budi, BRI, **** 6789').props.onPress(); });
    expect(onChange).toHaveBeenCalledWith(saved);
    expect(tree.root.findByType(BottomSheet).props.visible).toBe(false);
  });

  it('penerima sekali pakai tidak ditulis ke database', async () => {
    await open();
    act(() => { button('Tambah penerima').props.onPress(); });
    fill();
    await act(async () => { await button('Gunakan penerima').props.onPress(); });
    expect(repository.saveTransferRecipient).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith({ bank_name: 'BRI', account_number: '00123456789', account_holder: 'Budi' });
  });

  it('menyimpan penerima hanya saat opsi dinyalakan, dan mempertahankan form saat gagal', async () => {
    await open();
    act(() => { button('Tambah penerima').props.onPress(); });
    fill();
    act(() => { tree.root.findByType(Switch).props.onValueChange(true); });
    repository.saveTransferRecipient.mockRejectedValueOnce(new Error('Gagal menyimpan'));
    await act(async () => { await button('Simpan dan pilih').props.onPress(); });
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(tree.toJSON())).toContain('Gagal menyimpan');
    await act(async () => { await button('Simpan dan pilih').props.onPress(); });
    expect(onChange).toHaveBeenCalledWith(saved);
  });

  it('meneruskan id penerima saat edit', async () => {
    await open();
    act(() => { pressable('Edit Budi').props.onPress(); });
    await act(async () => { await button('Simpan dan pilih').props.onPress(); });
    expect(repository.saveTransferRecipient).toHaveBeenCalledWith({ bank_name: 'BRI', account_number: '00123456789', account_holder: 'Budi' }, 'r1');
  });

  it('mengarsipkan penerima setelah konfirmasi', async () => {
    await open();
    act(() => { pressable('Hapus Budi').props.onPress(); });
    expect(repository.archiveTransferRecipient).not.toHaveBeenCalled();
    await act(async () => { await button('Hapus penerima').props.onPress(); });
    expect(repository.archiveTransferRecipient).toHaveBeenCalledWith('r1');
  });
});
