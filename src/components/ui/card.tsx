import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextProps, type ViewProps, type ViewStyle } from 'react-native';

import { font, shadows } from '@/theme';
import { useShadcnTokens } from './tokens';

export type CardProps = ViewProps & {
  variant?: 'default' | 'muted' | 'outline';
  size?: 'default' | 'sm';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function Card({ variant = 'default', size = 'default', style, children, ...props }: CardProps) {
  const tokens = useShadcnTokens();
  const backgroundColor =
    variant === 'muted' ? tokens.muted : variant === 'outline' ? 'transparent' : tokens.card;
  const paddingVertical = size === 'sm' ? 12 : 16;
  const gap = size === 'sm' ? 10 : 14;

  return (
    <View
      style={[
        {
          borderRadius: tokens.radius.lg,
          borderCurve: 'continuous',
          backgroundColor,
          borderWidth: 1,
          borderColor: tokens.border,
          paddingVertical,
          paddingHorizontal: size === 'sm' ? 12 : 16,
          gap,
          boxShadow: variant === 'default' && !tokens.dark ? shadows.surface : undefined,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function CardHeader({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }, style]} {...props}>
      {children}
    </View>
  );
}

export function CardTitle({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.semibold,
          fontSize: 15,
          lineHeight: 20,
          letterSpacing: -0.2,
          color: tokens.cardForeground,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function CardDescription({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.regular,
          fontSize: 12.5,
          lineHeight: 18,
          color: tokens.mutedForeground,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function CardAction({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, style]} {...props}>
      {children}
    </View>
  );
}

export function CardContent({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ gap: 10 }, style]} {...props}>
      {children}
    </View>
  );
}

export function CardFooter({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]} {...props}>
      {children}
    </View>
  );
}
