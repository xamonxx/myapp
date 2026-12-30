import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { TransactionType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { radius, spacing, useResolvedTheme } from '@/theme';
import { CATEGORY_ICON_CHOICES, type AppIconName } from '@/theme/icons';
import { AppButton } from './app-button';
import { AppIcon } from './app-icon';
import { BottomSheet } from './bottom-sheet';
import { FieldLabel, FIELD_LABEL_GAP, FormField } from './form-field';
import { PressableScale } from './pressable-scale';

const PALETTE = ['#0070F3', '#6366F1', '#0EA5E9', '#8B5CF6', '#E11D48', '#D97706', '#2563EB', '#EC4899', '#64748B', '#F97316'];

type CategorySheetProps = {
  visible: boolean;
  transactionType: TransactionType;
  onClose: () => void;
  onCreated: (categoryId: string) => void;
};

export function CategorySheet({ visible, transactionType, onClose, onCreated }: CategorySheetProps) {
  const { colors } = useResolvedTheme();
  const repository = useRepository();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<AppIconName>(CATEGORY_ICON_CHOICES[0]);
  const [color, setColor] = useState(PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = useCallback(() => {
    setName('');
    setIcon(CATEGORY_ICON_CHOICES[0]);
    setColor(PALETTE[0]);
    setError(null);
  }, []);

  useEffect(() => {
    if (!visible) reset();
  }, [reset, visible]);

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
    <BottomSheet
      avoidKeyboard
      visible={visible}
      title={transactionType === 'EXPENSE' ? 'Kategori pengeluaran baru' : 'Kategori pemasukan baru'}
      onClose={close}
    >
      <FormField
        label="Nama kategori"
        placeholder="Contoh: Kopi"
        autoCapitalize="words"
        maxLength={30}
        clearable
        value={name}
        error={error}
        onChangeText={(value) => { setName(value); setError(null); }}
      />

      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Ikon</FieldLabel>
        <ScrollView style={{ maxHeight: 120 }} bounces={false} overScrollMode="never" nestedScrollEnabled showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {CATEGORY_ICON_CHOICES.map((item) => {
              const selected = item === icon;
              return (
                <PressableScale
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Ikon ${item}`}
                  scaleTo={0.9}
                  onPress={() => setIcon(item)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: radius.sm,
                    borderCurve: 'continuous',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? color : colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: selected ? color : colors.borderSubtle,
                  }}
                >
                  <AppIcon name={item} size={18} color={selected ? '#FFFFFF' : colors.textSecondary} />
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
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: radius.full,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: item,
                  borderWidth: selected ? 2.5 : 0,
                  borderColor: colors.textPrimary,
                }}
              >
                {selected ? <AppIcon name="check" size={16} color="#FFFFFF" strokeWidth={2.5} /> : null}
              </PressableScale>
            );
          })}
        </View>
      </View>

      <AppButton title="Simpan kategori" icon="check" loading={saving} disabled={!name.trim()} onPress={save} />
    </BottomSheet>
  );
}
