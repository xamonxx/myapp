import type { ReactNode } from 'react';
import { Text, View, type TextProps, type ViewProps } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { Separator } from './separator';
import { useShadcnTokens } from './tokens';

export type MarkerVariant = 'default' | 'separator' | 'border';

/**
 * Penanda status & pemisah baris thread gaya `ui.shadcn.com/docs/components/radix/marker`.
 */
export function Marker({
  variant = 'default',
  style,
  children,
  ...props
}: ViewProps & { variant?: MarkerVariant; children: ReactNode }) {
  const tokens = useShadcnTokens();

  if (variant === 'separator') {
    return (
      <View
        style={[{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }, style]}
        {...props}
      >
        <Separator style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{children}</View>
        <Separator style={{ flex: 1 }} />
      </View>
    );
  }

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingVertical: variant === 'border' ? 8 : 2,
          paddingHorizontal: variant === 'border' ? 10 : 0,
          borderRadius: variant === 'border' ? tokens.radius.md : 0,
          borderWidth: variant === 'border' ? 1 : 0,
          borderColor: variant === 'border' ? tokens.border : undefined,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function MarkerIcon({ name, color }: { name: Glyph; color?: string }) {
  const tokens = useShadcnTokens();
  return <AppIcon name={name} size={13.5} color={color ?? tokens.mutedForeground} />;
}

export function MarkerContent({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.medium,
          fontSize: 12,
          lineHeight: 16,
          color: tokens.mutedForeground,
        },
        style,
      ]}
      {...props}
    />
  );
}
