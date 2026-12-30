import { StyleSheet, TextInput } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import { colors, font, spacing } from '@/theme';
import { FormField } from './form-field';

describe('FormField', () => {
  let tree: ReactTestRenderer;
  afterEach(() => act(() => tree?.unmount()));

  function styleOf(element: React.ReactElement) {
    act(() => { tree = renderer.create(element); });
    return StyleSheet.flatten(tree.root.findByType(TextInput).props.style);
  }

  it('memakai gaya dasar ketika pemanggil tidak mengirim style', () => {
    const style = styleOf(<FormField label="Nama" value="" onChangeText={() => undefined} />);

    expect(style.color).toBe(colors.textPrimary);
    expect(style.fontFamily).toBe(font.regular);
    expect(style.paddingHorizontal).toBe(spacing.md);
  });

  /**
   * Dulu `{...props}` di-spread setelah `style=`, jadi satu properti dari
   * pemanggil menggantikan seluruh array dasar: warna teks ikut hilang dan di
   * mode gelap field catatan jadi hitam di atas permukaan gelap.
   */
  it('menggabungkan style pemanggil di atas gaya dasar, bukan menggantinya', () => {
    const style = styleOf(
      <FormField label="Catatan" value="" onChangeText={() => undefined} multiline style={{ minHeight: 92, textAlignVertical: 'top' }} />,
    );

    expect(style.color).toBe(colors.textPrimary);
    expect(style.fontFamily).toBe(font.regular);
    expect(style.paddingHorizontal).toBe(spacing.md);
    expect(style.minHeight).toBe(92);
    expect(style.textAlignVertical).toBe('top');
  });

  it('menurunkan inputMode numeric saat keyboardType number-pad dipakai', () => {
    act(() => {
      tree = renderer.create(
        <FormField label="PIN" value="" onChangeText={() => undefined} keyboardType="number-pad" secureTextEntry />,
      );
    });
    expect(tree.root.findByType(TextInput).props.inputMode).toBe('numeric');
  });
});
