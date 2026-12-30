import { Text, TextInput, View } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { MoneyInput } from './money-input';

/**
 * Regresi tata letak: teks pengukur pernah diletakkan di dalam pembungkus yang
 * lebarnya justru ditentukan hasil pengukuran itu sendiri, sehingga lebarnya
 * terkunci di nol dan field-nya tidak bisa diketik.
 */
function render(props: Partial<React.ComponentProps<typeof MoneyInput>> = {}) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<MoneyInput value="" onChangeText={() => undefined} {...props} />);
  });
  return tree;
}

const widthOf = (input: ReactTestInstance) => {
  const flat = [input.props.style].flat(Infinity).filter(Boolean) as Record<string, unknown>[];
  return flat.reduce<number>((found, style) => (typeof style.width === 'number' ? style.width : found), 0);
};

describe('MoneyInput', () => {
  it('membedakan saldo nol dari kolom kosong saat penyesuaian', () => {
    const onChangeText = jest.fn();
    const input = render({ allowZero: true, value: '0', onChangeText }).root.findByType(TextInput);
    expect(input.props.value).toBe('0');
    input.props.onChangeText('');
    input.props.onChangeText('0');
    expect(onChangeText.mock.calls).toEqual([[''], ['0']]);
  });

  it('stays typable before any layout event fires', () => {
    const input = render().root.findByType(TextInput);
    // Tanpa lantai perkiraan, lebarnya akan 2 px dan field praktis mati.
    expect(widthOf(input)).toBeGreaterThan(24);
  });

  it('widens as the amount grows', () => {
    const short = widthOf(render({ value: '1000' }).root.findByType(TextInput));
    const long = widthOf(render({ value: '150000000' }).root.findByType(TextInput));
    expect(long).toBeGreaterThan(short);
  });

  it('measures the placeholder so an empty field keeps its width', () => {
    const measurer = render().root.findAllByType(Text).find((node: ReactTestInstance) => node.props.children === '0');
    expect(measurer).toBeDefined();
  });

  it('adopts the measured width once layout reports it', () => {
    const tree = render({ value: '150000000' });
    const measurer = tree.root.findAllByType(Text).find((node: ReactTestInstance) => typeof node.props.onLayout === 'function');
    act(() => {
      measurer?.props.onLayout({ nativeEvent: { layout: { width: 400, height: 30, x: 0, y: 0 } } });
    });
    expect(widthOf(tree.root.findByType(TextInput))).toBe(408);
  });

  it('never reuses a width measured for different text', () => {
    // Bug saat mengetik: "1.342" tampil terpotong jadi ".342" karena box masih
    // memakai lebar hasil ukur "1.34". Hasil ukur harus hangus begitu teksnya
    // berubah, dan perkiraan mengambil alih sampai ukuran baru tiba.
    const tree = render({ value: '134' });
    const measurer = () => tree.root.findAllByType(Text).find((node: ReactTestInstance) => typeof node.props.onLayout === 'function');
    act(() => {
      measurer()?.props.onLayout({ nativeEvent: { layout: { width: 300, height: 30, x: 0, y: 0 } } });
    });
    expect(widthOf(tree.root.findByType(TextInput))).toBe(308);

    act(() => {
      tree.update(<MoneyInput value="1342" onChangeText={() => undefined} />);
    });
    // Teks berubah, jadi 300 tidak boleh dipakai lagi.
    expect(widthOf(tree.root.findByType(TextInput))).toBeLessThan(308);
  });

  it('estimates at least as wide as the text it must hold', () => {
    // Perkiraan wajib jadi batas atas; kalau kurang, angkanya terpotong pada
    // frame sebelum hasil ukur tiba.
    const tree = render({ value: '150000000' });
    const measurer = tree.root.findAllByType(Text).find((node: ReactTestInstance) => typeof node.props.onLayout === 'function');
    const text = String(measurer?.props.children);
    const fontSize = (([measurer?.props.style].flat(Infinity).filter(Boolean) as Record<string, unknown>[])
      .reduce<number>((found, style) => (typeof style.fontSize === 'number' ? style.fontSize : found), 0));

    // Batas nyata: advance angka Geist Bold ~0,6 em dikurangi letterSpacing.
    const realistic = [...text].reduce((sum, ch) => sum + (ch === '.' ? fontSize * 0.28 : fontSize * 0.6 - 0.8), 0);
    expect(widthOf(tree.root.findByType(TextInput))).toBeGreaterThan(realistic);
  });

  it('keeps the measurer out of any width-constrained ancestor', () => {
    // Inti bug-nya: elemen absolute mengambil lebar tersedia dari containing
    // block-nya. Begitu salah satu leluhurnya punya lebar numerik — apalagi
    // lebar yang berasal dari hasil ukur ini sendiri — pengukurannya terkunci
    // dan tidak pernah bisa tumbuh.
    const tree = render({ value: '150000000' });
    const measurer = tree.root.findAllByType(Text).find((node: ReactTestInstance) => typeof node.props.onLayout === 'function');
    expect(measurer).toBeDefined();

    for (let node = measurer?.parent; node; node = node.parent) {
      const styles = [node.props?.style].flat(Infinity).filter(Boolean) as Record<string, unknown>[];
      for (const style of styles) {
        expect(typeof style.width).not.toBe('number');
      }
    }
  });

  it('renders a shortcut chip for each usable amount', () => {
    const tree = render({ shortcuts: [{ label: 'LUNAS', value: 1_350_000 }, { label: 'Nol', value: 0 }] });
    const labels = tree.root.findAllByType(Text).map((node: ReactTestInstance) => node.props.children);
    expect(labels).toContain('LUNAS');
    expect(labels).not.toContain('Nol');
  });

  it('provides a full-width pressable area to focus the numeric input and uses numeric inputMode', () => {
    const tree = render({ value: '' });
    const input = tree.root.findByType(TextInput);
    expect(input.props.inputMode).toBe('numeric');
    const filler = tree.root.findAllByType(View).find((node: ReactTestInstance) => {
      if (node.props.accessible !== false) return false;
      const flat = [node.props.style].flat(Infinity).filter(Boolean) as Record<string, unknown>[];
      return flat.some((s) => s.flex === 1);
    });
    expect(filler).toBeDefined();
  });
});
