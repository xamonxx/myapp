import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Text,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PressableScale } from '@/components/pressable-scale';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useShadcnTokens } from './tokens';

export type ButtonVariant = 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';

export type ButtonProps = Omit<PressableProps, 'style' | 'children' | 'hitSlop'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: Glyph;
  iconPosition?: 'left' | 'right';
  rounded?: boolean;
  scaleTo?: number;
  hitSlop?: PressableProps['hitSlop'];
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  children?: ReactNode;
};

const SIZE_SPECS: Record<
  ButtonSize,
  { height: number; width?: number; px: number; fontSize: number; iconSize: number; radiusKey: 'sm' | 'md' }
> = {
  xs: { height: 28, px: 10, fontSize: 12, iconSize: 13, radiusKey: 'sm' },
  sm: { height: 34, px: 12, fontSize: 13, iconSize: 15, radiusKey: 'sm' },
  default: { height: 40, px: 16, fontSize: 14, iconSize: 16, radiusKey: 'md' },
  lg: { height: 44, px: 20, fontSize: 14.5, iconSize: 17, radiusKey: 'md' },
  'icon-xs': { height: 28, width: 28, px: 0, fontSize: 12, iconSize: 14, radiusKey: 'sm' },
  'icon-sm': { height: 32, width: 32, px: 0, fontSize: 13, iconSize: 15, radiusKey: 'sm' },
  icon: { height: 36, width: 36, px: 0, fontSize: 14, iconSize: 17, radiusKey: 'md' },
  'icon-lg': { height: 42, width: 42, px: 0, fontSize: 14.5, iconSize: 18, radiusKey: 'md' },
};

/**
 * Tombol komposabel ala `ui.shadcn.com/docs/components/base/button` untuk React Native & Web.
 */
export function Button({
  variant = 'default',
  size = 'default',
  loading = false,
  icon,
  iconPosition = 'left',
  rounded = false,
  disabled,
  scaleTo = 0.97,
  hitSlop,
  style,
  containerStyle,
  textStyle,
  onPress,
  children,
  ...props
}: ButtonProps) {
  const tokens = useShadcnTokens();
  const spec = SIZE_SPECS[size];
  const isDisabled = Boolean(disabled || loading);

  const variantPalette: Record<
    ButtonVariant,
    { bg: string; fg: string; borderColor?: string; borderWidth?: number; underline?: boolean }
  > = {
    default: {
      bg: tokens.primary,
      fg: tokens.primaryForeground,
    },
    secondary: {
      bg: tokens.secondary,
      fg: tokens.secondaryForeground,
    },
    outline: {
      bg: tokens.dark ? 'rgba(255, 255, 255, 0.03)' : tokens.card,
      fg: tokens.foreground,
      borderColor: tokens.input,
      borderWidth: 1,
    },
    ghost: {
      bg: 'transparent',
      fg: tokens.foreground,
    },
    destructive: {
      bg: tokens.destructiveSoft,
      fg: tokens.destructive,
      borderColor: tokens.dark ? 'rgba(239, 68, 68, 0.28)' : 'rgba(220, 38, 38, 0.24)',
      borderWidth: 1,
    },
    link: {
      bg: 'transparent',
      fg: tokens.foreground,
      underline: true,
    },
  };

  const palette = variantPalette[variant];
  const borderRadius = rounded ? tokens.radius.full : tokens.radius[spec.radiusKey];

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    onPress?.(event);
  };

  const renderAccessory = () => {
    if (loading) {
      return <ActivityIndicator size="small" color={palette.fg} />;
    }
    if (!icon) return null;
    return <AppIcon name={icon} size={spec.iconSize} color={palette.fg} />;
  };

  const isStringChild = typeof children === 'string' || typeof children === 'number';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      scaleTo={scaleTo}
      hitSlop={hitSlop ?? { top: 4, bottom: 4, left: 2, right: 2 }}
      onPress={handlePress}
      containerStyle={containerStyle}
      style={[
        {
          minHeight: spec.height,
          width: spec.width,
          paddingHorizontal: spec.px,
          borderRadius,
          borderCurve: 'continuous',
          backgroundColor: palette.bg,
          borderWidth: palette.borderWidth ?? 0,
          borderColor: palette.borderColor,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          opacity: isDisabled ? 0.5 : 1,
        },
        style,
      ]}
      {...props}
    >
      {iconPosition === 'left' ? renderAccessory() : null}
      {isStringChild ? (
        <Text
          numberOfLines={1}
          style={[
            {
              fontFamily: font.medium,
              fontSize: spec.fontSize,
              lineHeight: Math.round(spec.fontSize * 1.25),
              color: palette.fg,
              textDecorationLine: palette.underline ? 'underline' : 'none',
            },
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
      {iconPosition === 'right' && !loading ? renderAccessory() : null}
    </PressableScale>
  );
}
