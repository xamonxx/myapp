import { createContext, useContext, type ReactNode } from 'react';
import { Text, View, type StyleProp, type TextProps, type ViewProps, type ViewStyle } from 'react-native';

import { font } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { Button } from './button';
import { useShadcnTokens } from './tokens';

type MessageContextValue = {
  align: 'start' | 'end';
};

const MessageContext = createContext<MessageContextValue>({ align: 'start' });

/**
 * Komponen Message thread gaya `ui.shadcn.com/docs/components/radix/message`.
 */
export function Message({
  align = 'start',
  style,
  children,
  ...props
}: ViewProps & { align?: 'start' | 'end'; children: ReactNode }) {
  const isEnd = align === 'end';
  return (
    <MessageContext.Provider value={{ align }}>
      <View
        style={[
          {
            width: '100%',
            flexDirection: isEnd ? 'row-reverse' : 'row',
            alignItems: 'flex-start',
            gap: 10,
          },
          style,
        ]}
        {...props}
      >
        {children}
      </View>
    </MessageContext.Provider>
  );
}

export function MessageAvatar({ style, children, ...props }: ViewProps & { children: ReactNode }) {
  return (
    <View style={[{ paddingTop: 2, flexShrink: 0 }, style]} {...props}>
      {children}
    </View>
  );
}

export function MessageContent({
  style,
  children,
  ...props
}: ViewProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { align } = useContext(MessageContext);
  const isEnd = align === 'end';

  return (
    <View
      style={[
        {
          flex: 1,
          minWidth: 0,
          maxWidth: isEnd ? '84%' : '100%',
          alignItems: isEnd ? 'flex-end' : 'flex-start',
          gap: 6,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function MessageHeader({ style, children, ...props }: ViewProps) {
  const { align } = useContext(MessageContext);
  return (
    <View
      style={[
        {
          flexDirection: align === 'end' ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 6,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function MessageFooter({ style, children, ...props }: ViewProps) {
  const { align } = useContext(MessageContext);
  return (
    <View
      style={[
        {
          flexDirection: align === 'end' ? 'row-reverse' : 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export function MessageTimestamp({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
          fontFamily: font.medium,
          fontSize: 11,
          lineHeight: 14,
          color: tokens.mutedForeground,
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
      {...props}
    />
  );
}

export function MessageActions({ style, children, ...props }: ViewProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 2 }, style]} {...props}>
      {children}
    </View>
  );
}

export function MessageAction({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: Glyph;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      icon={icon}
      disabled={disabled}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 26, minHeight: 26 }}
    />
  );
}
