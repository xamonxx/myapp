import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import { useAppStore } from '@/stores/app-store';
import { evaluateBudgetHealth } from '@/utils/budget-health';
import { BudgetHealthSection } from './budget-health';

describe('ringkasan daya tahan saldo', () => {
  const health = evaluateBudgetHealth({ asOf: '2026-08-29', availableBalance: 500_000, firstRecordDate: '2026-07-01', recentExpense: 1_500_000 });
  let tree: ReactTestRenderer;
  afterEach(() => { act(() => tree?.unmount()); });

  it('menampilkan tanggal, rata-rata, dan cakupan akhir bulan', () => {
    useAppStore.setState({ hideAmounts: false });
    act(() => { tree = renderer.create(<BudgetHealthSection health={health} />); });
    const output = JSON.stringify(tree.toJSON());
    expect(output).toContain('7/9/2026');
    expect(output).toContain('50.000');
    expect(output).toContain('progressbar');
  });

  it('menyembunyikan tanggal proyeksi, durasi, nominal, dan progress saat privasi aktif', () => {
    useAppStore.setState({ hideAmounts: true });
    act(() => { tree = renderer.create(<BudgetHealthSection health={health} />); });
    const output = JSON.stringify(tree.toJSON());
    expect(output).toContain('Estimasi disembunyikan');
    expect(output).not.toContain('7/9/2026');
    expect(output).not.toContain('10 hari');
    expect(output).not.toContain('50.000');
    expect(output).not.toContain('166.666');
    expect(output).not.toContain('progressbar');
  });
});
