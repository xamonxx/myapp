import { router } from 'expo-router';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import AddTransactionScreen from '@/app/add-transaction';
import { useRepository } from '@/database/use-repository';
import { AppButton } from './app-button';
import { FormScreen } from './form-screen';
import { MoneyInput } from './money-input';
import { RecipientSelector } from './recipient-selector';
import { SegmentedControl } from './segmented-control';

jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useLocalSearchParams: () => ({ type: 'TRANSFER' }) }));
jest.mock('@/database/use-repository', () => ({ useRepository: jest.fn() }));
jest.mock('./form-screen', () => ({ FormScreen: ({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) => <>{children}{footer}</> }));
jest.mock('./bottom-sheet', () => ({ BottomSheet: () => null }));
jest.mock('./recipient-selector', () => ({ RecipientSelector: () => null }));
jest.mock('./date-field', () => ({ DateField: () => null }));
jest.mock('./category-sheet', () => ({ CategorySheet: () => null }));

describe('form transfer', () => {
  const recipient = { bank_name: 'BRI', account_number: '00123456789', account_holder: 'Budi' };
  const repository = { listAccounts: jest.fn(), listCategories: jest.fn(), transfer: jest.fn(), recordExternalTransfer: jest.fn() };
  let tree: ReactTestRenderer;
  beforeEach(() => {
    jest.resetAllMocks();
    repository.listAccounts.mockResolvedValue([{ id: 'bca', name: 'BCA', type: 'BANK', balance: 100_000 }, { id: 'cash', name: 'Cash', type: 'CASH', balance: 0 }]);
    repository.listCategories.mockResolvedValue([{ id: 'expense', name: 'Lainnya', type: 'EXPENSE', icon: 'dots-horizontal', color: '#123456' }]);
    repository.transfer.mockResolvedValue('transfer');
    repository.recordExternalTransfer.mockResolvedValue('external');
    jest.mocked(useRepository).mockReturnValue(repository as unknown as ReturnType<typeof useRepository>);
  });
  afterEach(() => act(() => tree?.unmount()));
  const saveButton = () => tree.root.findByType(FormScreen).props.footer as React.ReactElement<React.ComponentProps<typeof AppButton>>;
  async function render(external: boolean) {
    await act(async () => { tree = renderer.create(<AddTransactionScreen />); });
    if (external) {
      await act(async () => { tree.root.findByType(SegmentedControl).props.onChange('EXTERNAL'); });
      act(() => { tree.root.findByType(RecipientSelector).props.onChange(recipient); });
    }
    act(() => { tree.root.findAllByType(MoneyInput)[0].props.onChangeText('50000'); });
  }

  it('mempertahankan transfer internal tanpa biaya atau penerima eksternal', async () => {
    await render(false);
    await act(async () => { await saveButton().props.onPress?.(); });
    expect(repository.transfer).toHaveBeenCalledWith(expect.objectContaining({ sourceAccountId: 'bca', destinationAccountId: 'cash', amount: 50_000 }));
    expect(repository.recordExternalTransfer).not.toHaveBeenCalled();
  });

  it('menonaktifkan simpan jika total dengan biaya melebihi saldo', async () => {
    await render(true);
    act(() => { tree.root.findAllByType(MoneyInput)[1].props.onChangeText('50001'); });
    expect(saveButton().props.disabled).toBe(true);
    act(() => { tree.root.findAllByType(MoneyInput)[1].props.onChangeText('2500'); });
    expect(saveButton().props.disabled).toBe(false);
    await act(async () => { await saveButton().props.onPress?.(); });
    expect(repository.recordExternalTransfer).toHaveBeenCalledWith(expect.objectContaining({ sourceAccountId: 'bca', categoryId: 'expense', amount: 50_000, fee: 2_500, recipient }));
    expect(repository.transfer).not.toHaveBeenCalled();
  });

  it('tidak menyimpan dua kali atau menutup form saat operasi gagal', async () => {
    await render(true);
    let reject!: (error: Error) => void;
    repository.recordExternalTransfer.mockImplementation(() => new Promise((_resolve, fail) => { reject = fail; }));
    let pending: unknown;
    act(() => { pending = saveButton().props.onPress?.(); saveButton().props.onPress?.(); });
    expect(repository.recordExternalTransfer).toHaveBeenCalledTimes(1);
    await act(async () => { reject(new Error('Saldo berubah')); await pending; });
    expect(router.back).not.toHaveBeenCalled();
    expect(saveButton().props.loading).toBe(false);
  });
});
