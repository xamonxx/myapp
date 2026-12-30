import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useShadcnTokens } from './tokens';

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'ghost' | 'success' | 'warning';

export type BadgeProps = ViewProps & {
  variant?: BadgeVariant;
  icon?: Glyph;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  children: ReactNode;
};

/**
 * Lencana status gaya `ui.shadcn.com/docs/components/base/badge`.
 */
export function Badge({ variant = 'default', icon, style, textStyle, children, ...props }: BadgeProps) {
  const tokens = useShadcnTokens();

  const stylesByVariant: Record<BadgeVariant, { bg: string; fg: string; borderColor?: string }> = {
    default: { bg: tokens.primary, fg: tokens.primaryForeground },
    secondary: { bg: tokens.secondary, fg: tokens.secondaryForeground },
    outline: { bg: 'transparent', fg: tokens.foreground, borderColor: tokens.border },
    destructive: {
      bg: tokens.destructiveSoft,
      fg: tokens.destructive,
      borderColor: tokens.dark ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.22)',
    },
    ghost: { bg: tokens.muted, fg: tokens.mutedForeground },
    success: {
      bg: tokens.successSoft,
      fg: tokens.success,
      borderColor: tokens.dark ? 'rgba(56, 189, 248, 0.26)' : 'rgba(2, 132, 199, 0.20)',
    },
    warning: {
      bg: tokens.warningSoft,
      fg: tokens.warning,
      borderColor: tokens.dark ? 'rgba(251, 191, 36, 0.28)' : 'rgba(217, 119, 6, 0.22)',
    },
  };

  const theme = stylesByVariant[variant];
  const isTextChild = typeof children === 'string' || typeof children === 'number';

  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: tokens.radius.full,
          backgroundColor: theme.bg,
          borderWidth: theme.borderColor ? 1 : 0,
          borderColor: theme.borderColor,
        },
        style,
      ]}
      {...props}
    >
      {icon ? <AppIcon name={icon} size={11.5} color={theme.fg} /> : null}
      {isTextChild ? (
        <Text
          numberOfLines={1}
          style={[
            {
              fontFamily: font.medium,
              fontSize: 11.5,
              lineHeight: 15,
              color: theme.fg,
            },
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
