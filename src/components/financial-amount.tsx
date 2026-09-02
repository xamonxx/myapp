import type { TextProps } from 'react-native';

import { useAppStore } from '@/stores/app-store';
import type { type as typeScale } from '@/theme';
import { formatMoney } from '@/utils/currency';
import { AppText } from './app-text';

export function FinancialAmount({ value, prefix = '', variant = 'money', ...props }: Omit<TextProps, 'children'> & { value: number; prefix?: string; variant?: keyof typeof typeScale }) {
  const hidden = useAppStore((state) => state.hideAmounts);
  return <AppText variant={variant} {...props}>{hidden ? 'Rp ••••••••' : `${prefix}${formatMoney(value)}`}</AppText>;
}
