import { createContext, forwardRef, useContext, useState, type ReactNode } from 'react';
import {
  Platform,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { Button, type ButtonProps } from './button';
import { useShadcnTokens } from './tokens';

type InputGroupContextValue = {
  focused: boolean;
  setFocused: (next: boolean) => void;
};

const InputGroupContext = createContext<InputGroupContextValue>({
  focused: false,
  setFocused: () => undefined,
});

const webTextareaStyle = Platform.OS === 'web'
  ? ({ outlineStyle: 'none', resize: 'none', overflowWrap: 'anywhere', wordBreak: 'break-word' } as unknown as TextStyle)
  : null;

/**
 * Kontainer input komposabel gaya `ui.shadcn.com/docs/components/base/input-group`.
 */
export function InputGroup({
  focused: controlledFocused,
  accentBorderColor,
  style,
  children,
  ...props
}: ViewProps & {
  focused?: boolean;
  accentBorderColor?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tokens = useShadcnTokens();
  const [internalFocused, setInternalFocused] = useState(false);
  const focused = controlledFocused ?? internalFocused;

  return (
    <InputGroupContext.Provider value={{ focused, setFocused: setInternalFocused }}>
      <View
        style={[
          {
            borderRadius: tokens.radius.xl,
            borderCurve: 'continuous',
            backgroundColor: tokens.card,
            borderWidth: 1,
            borderColor: accentBorderColor ?? (focused ? tokens.ring : tokens.input),
            overflow: 'hidden',
          },
          style,
        ]}
        {...props}
      >
        {children}
      </View>
    </InputGroupContext.Provider>
  );
}

export type InputGroupAddonAlign = 'inline-start' | 'inline-end' | 'block-start' | 'block-end';

export function InputGroupAddon({
  align = 'inline-start',
  style,
  children,
  ...props
}: ViewProps & { align?: InputGroupAddonAlign; children: ReactNode }) {
  const tokens = useShadcnTokens();
  const isBlock = align === 'block-start' || align === 'block-end';

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: isBlock ? 10 : 0,
          paddingTop: align === 'block-start' ? 10 : align === 'block-end' ? 4 : 0,
          paddingBottom: align === 'block-start' ? 8 : align === 'block-end' ? 8 : 0,
          borderBottomWidth: align === 'block-start' ? 1 : 0,
          borderBottomColor: align === 'block-start' ? tokens.border : undefined,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

export type InputGroupButtonProps = Omit<ButtonProps, 'size'> & {
  size?: 'xs' | 'sm' | 'icon-xs' | 'icon-sm';
};

export function InputGroupButton({ size = 'icon-sm', variant = 'ghost', rounded = true, ...props }: InputGroupButtonProps) {
  return <Button size={size} variant={variant} rounded={rounded} {...props} />;
}

export function InputGroupText({ style, ...props }: TextProps) {
  const tokens = useShadcnTokens();
  return (
    <Text
      style={[
        {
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

export type InputGroupTextareaProps = TextInputProps & {
  maxAutoHeight?: number;
  currentHeight?: number;
};

export const InputGroupTextarea = forwardRef<TextInput, InputGroupTextareaProps>(function InputGroupTextarea(
  { style, onFocus, onBlur, currentHeight, maxAutoHeight, ...props },
  ref,
) {
  const tokens = useShadcnTokens();
  const { setFocused } = useContext(InputGroupContext);

  const handleFocus: NonNullable<TextInputProps['onFocus']> = (event) => {
    setFocused(true);
    onFocus?.(event);
  };

  const handleBlur: NonNullable<TextInputProps['onBlur']> = (event) => {
    setFocused(false);
    onBlur?.(event);
  };

  const webScrollStyle = Platform.OS === 'web' && maxAutoHeight && currentHeight
    ? ({ overflowY: currentHeight >= maxAutoHeight ? 'auto' : 'hidden' } as unknown as TextStyle)
    : null;

  return (
    <TextInput
      ref={ref}
      multiline
      placeholderTextColor={tokens.mutedForeground}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={[
        webTextareaStyle,
        webScrollStyle,
        {
          color: tokens.foreground,
          backgroundColor: 'transparent',
          fontSize: 14,
          lineHeight: 20,
          textAlignVertical: 'top',
          includeFontPadding: false,
        },
        style,
      ]}
      {...props}
    />
  );
});
