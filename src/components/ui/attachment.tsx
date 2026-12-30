import type { ReactNode } from 'react';
import { ScrollView, Text, View, type StyleProp, type TextProps, type ViewProps, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PressableScale } from '@/components/pressable-scale';
import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { Button } from './button';
import { useShadcnTokens } from './tokens';

export type AttachmentState = 'idle' | 'uploading' | 'processing' | 'error' | 'done';
export type AttachmentSize = 'default' | 'sm' | 'xs';

/**
 * Kartu lampiran file/foto/suara gaya `ui.shadcn.com/docs/components/radix/attachment`.
 * Tombol aksi terpisah dari trigger konten utama agar tidak terjadi nested button.
 */
export function Attachment({
  state = 'done',
  size = 'default',
  inverse = false,
  style,
  children,
  ...props
}: ViewProps & {
  state?: AttachmentState;
  size?: AttachmentSize;
  inverse?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tokens = useShadcnTokens();
  const isError = state === 'error';
  const padding = size === 'xs' ? 6 : size === 'sm' ? 8 : 10;

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: size === 'xs' ? 8 : 10,
          padding,
          borderRadius: tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: inverse
            ? tokens.dark
              ? 'rgba(9, 9, 11, 0.14)'
              : 'rgba(255, 255, 255, 0.12)'
            : isError
              ? tokens.destructiveSoft
              : tokens.muted,
          borderWidth: 1,
          borderColor: inverse
            ? tokens.dark
              ? 'rgba(9, 9, 11, 0.22)'
              : 'rgba(255, 255, 255, 0.22)'
            : isError
              ? tokens.destructive
              : tokens.border,
          opacity: state === 'uploading' || state === 'processing' ? 0.85 : 1,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function AttachmentMedia({
  variant = 'icon',
  icon = 'image',
  size = 'default',
  onPress,
  accessibilityLabel,
  children,
}: {
  variant?: 'icon' | 'image';
  icon?: Glyph;
  size?: AttachmentSize;
  onPress?: () => void;
  accessibilityLabel?: string;
  children?: ReactNode;
}) {
  const tokens = useShadcnTokens();
  const dim = size === 'xs' ? 32 : size === 'sm' ? 40 : 48;

  const content = (
    <View
      style={{
        width: dim,
        height: dim,
        borderRadius: tokens.radius.sm,
        borderCurve: 'continuous',
        overflow: 'hidden',
        backgroundColor: tokens.card,
        borderWidth: 1,
        borderColor: tokens.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {variant === 'image' ? children : <AppIcon name={icon} size={dim <= 32 ? 15 : 18} color={tokens.foreground} />}
    </View>
  );

  if (!onPress) return content;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? 'Buka preview lampiran'}
      scaleTo={0.96}
      onPress={onPress}
    >
      {content}
    </PressableScale>
  );
}

export function AttachmentContent({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flex: 1, minWidth: 0, gap: 2 }, style]} {...props}>
      {children}
    </View>
  );
}

export function AttachmentTitle({ inverse = false, style, ...props }: TextProps & { inverse?: boolean }) {
  const tokens = useShadcnTokens();
  return (
    <Text
      numberOfLines={1}
      style={[
        {
          fontFamily: font.medium,
          fontSize: 12.5,
          lineHeight: 17,
          color: inverse ? tokens.primaryForeground : tokens.foreground,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function AttachmentMeta({ inverse = false, style, ...props }: TextProps & { inverse?: boolean }) {
  const tokens = useShadcnTokens();
  return (
    <Text
      numberOfLines={1}
      style={[
        {
          fontFamily: font.regular,
          fontSize: 11.5,
          lineHeight: 15,
          color: inverse
            ? tokens.dark
              ? 'rgba(9, 9, 11, 0.72)'
              : 'rgba(250, 250, 250, 0.76)'
            : tokens.mutedForeground,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function AttachmentActions({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, style]} {...props}>
      {children}
    </View>
  );
}

export function AttachmentRemove({
  onPress,
  disabled,
  accessibilityLabel = 'Hapus lampiran',
}: {
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      icon="close"
      rounded
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    />
  );
}

export function AttachmentGroup({ style, children, ...props }: ViewProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
      style={style}
      {...props}
    >
      {children}
    </ScrollView>
  );
}
