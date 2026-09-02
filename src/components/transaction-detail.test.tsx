import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import type { TransactionItem } from '@/database/types';
import { useAppStore } from '@/stores/app-store';
import { TransactionDetail } from './transaction-detail';
import { transactionTitle } from './transaction-row';

describe('riwayat transfer eksternal', () => {
  const item: TransactionItem = { id: 't1', amount: 102_500, type: 'EXPENSE', transaction_kind: 'EXTERNAL_TRANSFER', date: '2026-08-29', created_at: '2026-08-29T12:00:00Z', note: null,
    account_name: 'Rekening baru', account_balance_after: 897_500, category_name: 'Keluarga', transfer_source_name: 'BCA', transfer_bank_name: 'BRI',
    transfer_account_holder: 'Budi', transfer_account_number: '001234567890', transfer_amount: 100_000, transfer_fee: 2_500 };
  let tree: ReactTestRenderer;
  afterEach(() => act(() => tree?.unmount()));

  it('menampilkan snapshot dan biaya, bukan klaim saldo utama tetap', () => {
    useAppStore.setState({ hideAmounts: false });
    act(() => { tree = renderer.create(<TransactionDetail item={item} title={transactionTitle(item)} />); });
    const output = JSON.stringify(tree.toJSON());
    for (const expected of ['BCA', 'BRI', 'Budi', '001234567890', 'Biaya admin', '100.000', '2.500']) expect(output).toContain(expected);
    expect(output).not.toContain('tidak mengurangi Saldo Utama');
  });

  it('menyamarkan nomor rekening dan nominal ketika privasi aktif', () => {
    useAppStore.setState({ hideAmounts: true });
    act(() => { tree = renderer.create(<TransactionDetail item={item} title={transactionTitle(item)} />); });
    const output = JSON.stringify(tree.toJSON());
    expect(output).not.toContain('001234567890');
    expect(output).not.toContain('100.000');
    expect(output).toContain('**** 7890');
  });
});
