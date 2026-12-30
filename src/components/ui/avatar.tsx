import type { ReactNode } from 'react';
import { Text, View, type TextProps, type ViewProps } from 'react-native';

import { font } from '@/theme';
import { useShadcnTokens } from './tokens';

export type AvatarSize = 'sm' | 'default' | 'lg';

const AVATAR_SIZE: Record<AvatarSize, number> = {
  sm: 28,
  default: 36,
  lg: 42,
};

export function Avatar({
  size = 'default',
  style,
  children,
  ...props
}: ViewProps & { size?: AvatarSize; children: ReactNode }) {
  const tokens = useShadcnTokens();
  const dimension = AVATAR_SIZE[size];

  return (
    <View
      style={[
        {
          width: dimension,
          height: dimension,
          borderRadius: tokens.radius.full,
          backgroundColor: tokens.muted,
          borderWidth: 1,
          borderColor: tokens.border,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function AvatarFallback({ style, children, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  if (typeof children === 'string' || typeof children === 'number') {
    return (
      <Text
        style={[{ fontFamily: font.semibold, fontSize: 12, color: tokens.foreground }, style]}
        {...props}
      >
        {children}
      </Text>
    );
  }
  return <>{children}</>;
}

export function AvatarBadge({
  tone = 'success',
  style,
  ...props
}: ViewProps & { tone?: 'success' | 'warning' | 'destructive' | 'muted' }) {
  const tokens = useShadcnTokens();
  const colorMap = {
    success: tokens.brand,
    warning: tokens.warning,
    destructive: tokens.destructive,
    muted: tokens.mutedForeground,
  } as const;

  return (
    <View
      style={[
        {
          position: 'absolute',
          right: -1,
          bottom: -1,
          width: 10,
          height: 10,
          borderRadius: tokens.radius.full,
          backgroundColor: colorMap[tone],
          borderWidth: 2,
          borderColor: tokens.background,
        },
        style,
      ]}
      {...props}
    />
  );
}
