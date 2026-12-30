import { createContext, useContext, type ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';

import { font } from '@/theme';
import { useShadcnTokens } from './tokens';

export type BubbleVariant = 'default' | 'secondary' | 'muted' | 'tinted' | 'outline' | 'destructive' | 'ghost';

type BubbleContextValue = {
  foreground: string;
  mutedForeground: string;
  variant: BubbleVariant;
};

const BubbleContext = createContext<BubbleContextValue | null>(null);

export function useBubbleStyle() {
  return useContext(BubbleContext);
}

/**
 * Permukaan gelembung chat gaya `ui.shadcn.com/docs/components/radix/bubble`.
 * Mendukung varian `default`, `secondary`, `muted`, `tinted`, `outline`, `destructive`, dan `ghost`.
 */
export function Bubble({
  variant = 'muted',
  align = 'start',
  style,
  children,
  ...props
}: ViewProps & {
  variant?: BubbleVariant;
  align?: 'start' | 'end';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tokens = useShadcnTokens();

  const variantStyles: Record<
    BubbleVariant,
    { bg: string; fg: string; mutedFg: string; borderColor?: string; px: number; py: number }
  > = {
    default: {
      bg: tokens.primary,
      fg: tokens.primaryForeground,
      mutedFg: tokens.dark ? 'rgba(9, 9, 11, 0.72)' : 'rgba(250, 250, 250, 0.76)',
      px: 14,
      py: 10,
    },
    secondary: {
      bg: tokens.secondary,
      fg: tokens.secondaryForeground,
      mutedFg: tokens.mutedForeground,
      px: 14,
      py: 10,
    },
    muted: {
      bg: tokens.muted,
      fg: tokens.foreground,
      mutedFg: tokens.mutedForeground,
      borderColor: tokens.border,
      px: 14,
      py: 10,
    },
    tinted: {
      bg: tokens.brandSoft,
      fg: tokens.foreground,
      mutedFg: tokens.mutedForeground,
      borderColor: tokens.border,
      px: 14,
      py: 10,
    },
    outline: {
      bg: 'transparent',
      fg: tokens.foreground,
      mutedFg: tokens.mutedForeground,
      borderColor: tokens.border,
      px: 14,
      py: 10,
    },
    destructive: {
      bg: tokens.destructiveSoft,
      fg: tokens.foreground,
      mutedFg: tokens.destructive,
      borderColor: tokens.dark ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.24)',
      px: 14,
      py: 10,
    },
    ghost: {
      bg: 'transparent',
      fg: tokens.foreground,
      mutedFg: tokens.mutedForeground,
      px: 0,
      py: 2,
    },
  };

  const spec = variantStyles[variant];
  const isGhost = variant === 'ghost';

  return (
    <BubbleContext.Provider value={{ foreground: spec.fg, mutedForeground: spec.mutedFg, variant }}>
      <View
        style={[
          {
            alignSelf: align === 'end' ? 'flex-end' : 'flex-start',
            maxWidth: isGhost ? '100%' : '100%',
            width: isGhost ? '100%' : undefined,
            borderRadius: isGhost ? 0 : tokens.radius.xl,
            borderTopLeftRadius: isGhost ? 0 : align === 'end' ? tokens.radius.xl : tokens.radius.xs,
            borderTopRightRadius: isGhost ? 0 : align === 'end' ? tokens.radius.xs : tokens.radius.xl,
            borderCurve: 'continuous',
            backgroundColor: spec.bg,
            borderWidth: spec.borderColor ? 1 : 0,
            borderColor: spec.borderColor,
            paddingHorizontal: spec.px,
            paddingVertical: spec.py,
            gap: 8,
          },
          style,
        ]}
        {...props}
      >
        {children}
      </View>
    </BubbleContext.Provider>
  );
}

export function BubbleContent({
  style,
  containerStyle,
  children,
}: {
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tokens = useShadcnTokens();
  const ctx = useContext(BubbleContext);

  if (typeof children === 'string' || typeof children === 'number') {
    return (
      <Text
        style={[
          {
            fontFamily: font.regular,
            fontSize: 13.5,
            lineHeight: 20,
            color: ctx?.foreground ?? tokens.foreground,
          },
          style,
        ]}
      >
        {children}
      </Text>
    );
  }

  return <View style={[{ gap: 6 }, containerStyle]}>{children}</View>;
}

export function BubbleFooter({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }, style]} {...props}>
      {children}
    </View>
  );
}
