import { TextInput, type TextInputProps, View } from 'react-native';

import { colors, spacing, type } from '@/theme';
import { formatMoneyInput } from '@/utils/currency';
import { AppText } from './app-text';

export function MoneyInput({ value, onChangeText, ...props }: Omit<TextInputProps, 'value' | 'onChangeText'> & { value: string; onChangeText: (value: string) => void }) {
  return (
    <View style={{ minHeight: 88, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.md }}>
      <AppText variant="section" style={{ color: colors.secondaryLabel }}>Rp</AppText>
      <TextInput accessibilityLabel="Nominal" keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.tertiaryLabel} selectionColor={colors.accent} style={[type.financialHero, { minWidth: 120, textAlign: 'center' }]} value={formatMoneyInput(value)} onChangeText={onChangeText} {...props} />
    </View>
  );
}
