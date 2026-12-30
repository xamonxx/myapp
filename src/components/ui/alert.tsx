import type { ReactNode } from 'react';
import { Text, View, type TextProps, type ViewProps } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useShadcnTokens } from './tokens';

export type AlertVariant = 'default' | 'destructive' | 'warning';

export function Alert({
  variant = 'default',
  icon,
  style,
  children,
  ...props
}: ViewProps & { variant?: AlertVariant; icon?: Glyph; children: ReactNode }) {
  const tokens = useShadcnTokens();
  const theme =
    variant === 'destructive'
      ? { bg: tokens.destructiveSoft, border: tokens.dark ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.24)', fg: tokens.destructive }
      : variant === 'warning'
        ? { bg: tokens.warningSoft, border: tokens.dark ? 'rgba(251, 191, 36, 0.28)' : 'rgba(217, 119, 6, 0.22)', fg: tokens.warning }
        : { bg: tokens.card, border: tokens.border, fg: tokens.foreground };

  return (
    <View
      accessibilityRole="alert"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 10,
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: theme.bg,
          borderWidth: 1,
          borderColor: theme.border,
        },
        style,
      ]}
      {...props}
    >
      {icon ? (
        <View style={{ paddingTop: 1 }}>
          <AppIcon name={icon} size={15} color={theme.fg} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>{children}</View>
    </View>
  );
}

export function AlertTitle({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[{ fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: tokens.foreground }, style]}
      {...props}
    />
  );
}

export function AlertDescription({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[{ fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: tokens.mutedForeground }, style]}
      {...props}
    />
  );
}
