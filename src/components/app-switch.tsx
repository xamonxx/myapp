import { type SwitchProps } from 'react-native';

import { Switch } from '@/components/ui/switch';

/**
 * Pembungkus Switch bergaya `ui.shadcn.com` (Zinc high-contrast track & thumb).
 */
export function AppSwitch({ value, onValueChange, disabled, accessibilityLabel }: SwitchProps) {
  return (
    <Switch
      checked={Boolean(value)}
      onCheckedChange={onValueChange ? (next) => { void onValueChange(next); } : undefined}
      disabled={Boolean(disabled)}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
