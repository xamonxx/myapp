import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Platform, Pressable, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { radius, spacing, type, useResolvedTheme } from '@/theme';
import { uiIcons, type Glyph } from '@/theme/icons';
import { ENTER_SOFT, EXIT_SOFT, SPRING_TACTILE, SPRING_UI, TIMING_FAST } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

export const FIELD_LABEL_GAP = 5;

const webInputReset: TextStyle | null =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export function FieldSurface({
  children,
  style,
  focused = false,
  error = false,
  elevated = false,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; focused?: boolean; error?: boolean; elevated?: boolean }>) {
  const { dark, palette } = useResolvedTheme();
  const focusAnim = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    focusAnim.set(withSpring(focused ? 1 : 0, SPRING_UI));
  }, [focusAnim, focused]);

  const idleBorder = error ? palette.negative : palette.borderSubtle;
  const activeBorder = error ? palette.negative : palette.borderStrong;
  const idleBg = palette.surfaceSecondary;
  const activeBg = dark ? palette.surfaceElevated : palette.surfacePrimary;

  const animatedStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focusAnim.get(), [0, 1], [idleBorder, activeBorder]),
    backgroundColor: interpolateColor(focusAnim.get(), [0, 1], [idleBg, activeBg]),
  }));

  const focusShadow =
    Platform.OS === 'android'
      ? undefined
      : focused
        ? error
          ? `0 0 0 2px ${palette.negativeSoft}`
          : `0 0 0 2px ${palette.focusRing}`
        : dark
          ? '0 1px 4px rgba(0, 0, 0, 0.20)'
          : '0 1px 3px rgba(9, 9, 11, 0.04)';

  return (
    <Animated.View
      style={[
        {
          borderRadius: elevated ? radius.md : radius.sm + 2,
          borderCurve: 'continuous',
          borderWidth: 1,
          overflow: 'hidden',
          boxShadow: focusShadow,
          elevation: Platform.OS === 'android' && focused ? 2 : 0,
        },
        animatedStyle,
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function FieldLabel({ children, active = false }: { children: string; active?: boolean }) {
  const { palette } = useResolvedTheme();
  return (
    <AppText
      variant="micro"
      style={{
        fontSize: 10.5,
        lineHeight: 14,
        textTransform: 'uppercase',
        letterSpacing: 0.7,
        color: active ? palette.accentStrong : palette.textSecondary,
      }}
    >
      {children}
    </AppText>
  );
}

type FormFieldProps = TextInputProps & {
  label: string;
  leftIcon?: Glyph;
  error?: string | null;
  helper?: string;
  clearable?: boolean;
};

export function FormField({
  label,
  leftIcon,
  error,
  helper,
  clearable = false,
  secureTextEntry,
  value,
  onChangeText,
  onFocus,
  onBlur,
  style,
  ...props
}: FormFieldProps) {
  const { palette } = useResolvedTheme();
  const metrics = useMetrics();
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [revealSecret, setRevealSecret] = useState(false);
  const iconFocus = useSharedValue(0);

  useEffect(() => {
    iconFocus.set(withTiming(focused ? 1 : 0, TIMING_FAST));
  }, [focused, iconFocus]);

  const iconMotionStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(iconFocus.get(), [0, 1], [1, 1.06]) }],
  }));

  const showClear = clearable && typeof value === 'string' && value.length > 0 && props.editable !== false;
  const showEye = Boolean(secureTextEntry);
  const resolvedInputMode =
    props.inputMode ??
    (props.keyboardType === 'number-pad' || props.keyboardType === 'numeric'
      ? 'numeric'
      : props.keyboardType === 'url'
        ? 'url'
        : undefined);

  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel active={focused && !error}>{label}</FieldLabel>
      <FieldSurface focused={focused} error={Boolean(error)}>
        <View style={{ flexDirection: 'row', alignItems: props.multiline ? 'flex-start' : 'center' }}>
          {leftIcon ? (
            <Pressable
              accessible={false}
              focusable={false}
              onPress={() => { if (props.editable !== false) inputRef.current?.focus(); }}
            >
              <Animated.View style={[{ paddingLeft: spacing.sm + 2, paddingTop: props.multiline ? spacing.sm : 0 }, iconMotionStyle]}>
                <AppIcon
                  name={leftIcon}
                  size={15}
                  color={error ? palette.negative : focused ? palette.accentPrimary : palette.textTertiary}
                />
              </Animated.View>
            </Pressable>
          ) : null}

          <TextInput
            ref={inputRef}
            accessibilityLabel={label}
            placeholderTextColor={palette.textTertiary}
            selectionColor={palette.accentPrimary}
            inputMode={resolvedInputMode}
            value={value}
            onChangeText={onChangeText}
            secureTextEntry={secureTextEntry && !revealSecret}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            {...props}
            style={[
              type.body,
              webInputReset,
              {
                flex: 1,
                minWidth: 0,
                minHeight: metrics.inputHeight,
                color: palette.textPrimary,
                paddingHorizontal: spacing.md,
              },
              props.multiline ? { paddingTop: spacing.sm + 2, paddingBottom: spacing.sm + 2, textAlignVertical: 'top' } : null,
              leftIcon ? { paddingLeft: spacing.xs + 2 } : null,
              style,
            ]}
          />

          {showClear ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Hapus ${label}`}
              scaleTo={0.86}
              hitSlop={8}
              onPress={() => onChangeText?.('')}
              style={{
                width: 26,
                height: 26,
                marginRight: spacing.xs,
                borderRadius: radius.full,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette.surfacePressed,
              }}
            >
              <AppIcon name={uiIcons.clearField} size={13} color={palette.textSecondary} />
            </PressableScale>
          ) : null}

          {showEye ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={revealSecret ? 'Sembunyikan teks' : 'Tampilkan teks'}
              scaleTo={0.86}
              hitSlop={8}
              onPress={() => setRevealSecret((prev) => !prev)}
              style={{ width: 32, height: 32, marginRight: spacing.xs, alignItems: 'center', justifyContent: 'center' }}
            >
              <AppIcon name={revealSecret ? uiIcons.hidden : uiIcons.visible} size={15} color={palette.textSecondary} />
            </PressableScale>
          ) : null}
        </View>
      </FieldSurface>

      {error ? (
        <Animated.View entering={ENTER_SOFT} exiting={EXIT_SOFT} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
          <AppIcon name="alert-circle" size={12} color={palette.negative} />
          <AppText accessibilityRole="alert" variant="caption" style={{ color: palette.negative, flex: 1 }}>
            {error}
          </AppText>
        </Animated.View>
      ) : helper ? (
        <AppText variant="micro" style={{ color: palette.textTertiary }}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

export { SPRING_TACTILE };
