import type { ReactNode } from 'react';
import { Text, View, type TextProps, type ViewProps } from 'react-native';

import { font } from '@/theme';
import { useShadcnTokens } from './tokens';

/**
 * Komponen Empty state gaya `ui.shadcn.com/docs/components/base/empty`.
 */
export function Empty({ style, children, ...props }: ViewProps) {
  const tokens = useShadcnTokens();
  return (
    <View
      style={[
        {
          width: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          paddingHorizontal: 18,
          paddingVertical: 24,
          borderRadius: tokens.radius.lg,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: tokens.border,
          backgroundColor: tokens.dark ? 'rgba(15, 15, 18, 0.72)' : tokens.card,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function EmptyHeader({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ alignItems: 'center', gap: 8, maxWidth: 400 }, style]} {...props}>
      {children}
    </View>
  );
}

export function EmptyMedia({
  variant = 'icon',
  style,
  children,
  ...props
}: ViewProps & { variant?: 'default' | 'icon'; children: ReactNode }) {
  const tokens = useShadcnTokens();
  if (variant === 'default') {
    return (
      <View style={[{ marginBottom: 4, alignItems: 'center', justifyContent: 'center' }, style]} {...props}>
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        {
          width: 44,
          height: 44,
          borderRadius: tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: tokens.muted,
          borderWidth: 1,
          borderColor: tokens.border,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 4,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function EmptyTitle({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.semibold,
          fontSize: 16,
          lineHeight: 22,
          letterSpacing: -0.25,
          color: tokens.foreground,
          textAlign: 'center',
        },
        style,
      ]}
      {...props}
    />
  );
}

export function EmptyDescription({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.regular,
          fontSize: 13,
          lineHeight: 19,
          color: tokens.mutedForeground,
          textAlign: 'center',
        },
        style,
      ]}
      {...props}
    />
  );
}

export function EmptyContent({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ width: '100%', alignItems: 'center', gap: 10 }, style]} {...props}>
      {children}
    </View>
  );
}
