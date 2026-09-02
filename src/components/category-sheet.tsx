import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import type { TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { colors, radius, spacing, type } from '@/theme';
import { AppButton } from './app-button';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { PressableScale } from './pressable-scale';

const ICONS: (keyof typeof MaterialCommunityIcons.glyphMap)[] = [
  'food', 'coffee', 'cart-outline', 'car', 'gas-station', 'home-outline',
  'lightning-bolt-outline', 'water-outline', 'cellphone', 'wifi', 'medical-bag', 'school-outline',
  'tshirt-crew-outline', 'dumbbell', 'movie-open-outline', 'gift-outline', 'paw-outline', 'baby-carriage',
  'tools', 'airplane', 'cash', 'briefcase-outline', 'chart-line', 'hand-coin-outline',
];

const PALETTE = ['#17745A', '#3E6E9E', '#B65A77', '#D06A42', '#B86F16', '#5A56A8', '#397C9C', '#7A8B33', '#A8465F', '#4E6B7C'];

type CategorySheetProps = {
  visible: boolean;
  transactionType: TransactionType;
  onClose: () => void;
  onCreated: (categoryId: string) => void;
};

export function CategorySheet({ visible, transactionType, onClose, onCreated }: CategorySheetProps) {
  const repository = useRepository();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<(typeof ICONS)[number]>('food');
  const [color, setColor] = useState(PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset() {
    setName('');
    setIcon('food');
    setColor(PALETTE[0]);
    setError(null);
  }

  function close() {
    reset();
    onClose();
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const categoryId = await repository.addCategory({ name, type: transactionType, icon, color });
      reset();
      onCreated(categoryId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Kategori belum dapat dibuat.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet visible={visible} title={transactionType === 'EXPENSE' ? 'Kategori pengeluaran baru' : 'Kategori pemasukan baru'} onClose={close}>
      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Nama kategori</FieldLabel>
        <FieldSurface>
          <TextInput
            autoFocus
            accessibilityLabel="Nama kategori"
            placeholder="Contoh: Kopi"
            placeholderTextColor={colors.secondaryLabel}
            selectionColor={colors.accent}
            autoCapitalize="words"
            maxLength={30}
            value={name}
            onChangeText={(value) => { setName(value); setError(null); }}
            style={[type.body, { minHeight: 52, color: colors.label, paddingHorizontal: spacing.md }]}
          />
        </FieldSurface>
      </View>

      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Ikon</FieldLabel>
        <ScrollView style={{ maxHeight: 132 }} bounces={false} overScrollMode="never" nestedScrollEnabled showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {ICONS.map((item) => {
              const selected = item === icon;
              return (
                <PressableScale
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Ikon ${item}`}
                  scaleTo={0.9}
                  onPress={() => setIcon(item)}
                  style={{ width: 46, height: 46, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? color : colors.surface, borderWidth: 1, borderColor: selected ? color : colors.separator }}
                >
                  <MaterialCommunityIcons name={item} size={22} color={selected ? colors.onAccent : colors.secondaryLabel} />
                </PressableScale>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Warna</FieldLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {PALETTE.map((item) => {
            const selected = item === color;
            return (
              <PressableScale
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Warna ${item}`}
                scaleTo={0.86}
                onPress={() => setColor(item)}
                style={{ width: 38, height: 38, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: item, borderWidth: selected ? 3 : 0, borderColor: colors.background }}
              >
                {selected ? <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" /> : null}
              </PressableScale>
            );
          })}
        </View>
      </View>

      {error ? <AppText variant="subhead" style={{ color: colors.expense }}>{error}</AppText> : null}

      <AppButton title="Simpan kategori" loading={saving} disabled={!name.trim()} onPress={save} />
    </BottomSheet>
  );
}
