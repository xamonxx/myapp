import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, type TextInputProps, type TextStyle, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { font, radius, spacing, type, useResolvedTheme, type Palette } from '@/theme';
import { uiIcons, type Glyph } from '@/theme/icons';
import { SPRING_SNAPPY, SPRING_TACTILE, TIMING_FAST } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import {
  formatCompactMoney,
  formatMoney,
  formatMoneyInput,
  MAX_AMOUNT,
  MAX_AMOUNT_DIGITS,
  nextMoneyDigits,
} from '@/utils/currency';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { PressableScale } from './pressable-scale';

export type AmountShortcut = { label: string; value: number };

const MIN_FIELD = 36;
const CARET_ROOM = 8;

const webInputReset: TextStyle | null =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

type MoneyInputProps = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  allowZero?: boolean;
  onChangeText: (value: string) => void;
  label?: string;
  shortcuts?: AmountShortcut[];
  error?: string | null;
  hint?: string;
};

function fitScale(displayLength: number) {
  if (displayLength > 15) return 0.78;
  if (displayLength > 12) return 0.88;
  return 1;
}

function estimateWidth(text: string, fontSize: number) {
  let width = 0;
  for (const character of text) width += character === '.' ? fontSize * 0.34 : fontSize * 0.62;
  return Math.ceil(width);
}

function buildBottomFeedback({
  digits,
  error,
  hint,
  palette,
}: {
  digits: number;
  error?: string | null;
  hint?: string;
  palette: Palette;
}) {
  if (error) return { text: error, tint: palette.negative, icon: 'alert-circle' as Glyph };
  if (digits >= MAX_AMOUNT_DIGITS) {
    return { text: `Batas nominal ${formatMoney(MAX_AMOUNT)}.`, tint: palette.warning, icon: 'info' as Glyph };
  }
  if (hint) return { text: hint, tint: palette.textSecondary, icon: 'info' as Glyph };
  return null;
}

const ShortcutChip = memo(function ShortcutChip({
  label,
  amountValue,
  active,
  onSelect,
}: {
  label: string;
  amountValue: number;
  active: boolean;
  onSelect: (value: number) => void;
}) {
  const { palette } = useResolvedTheme();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Isi nominal ${label}`}
      haptic="light"
      scaleTo={0.94}
      dimTo={0.78}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      onPress={() => onSelect(amountValue)}
      style={{
        minHeight: 26,
        borderRadius: radius.full,
        borderCurve: 'continuous',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: active ? palette.accentPrimary : palette.borderSubtle,
      }}
    >
      {active ? (
        <View
          style={{
            minHeight: 24,
            justifyContent: 'center',
            paddingHorizontal: spacing.sm,
            backgroundColor: palette.accentPrimary,
          }}
        >
          <AppText
            variant="micro"
            numberOfLines={1}
            style={{ color: palette.onAccent, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
          >
            {label}
          </AppText>
        </View>
      ) : (
        <View
          style={{
            minHeight: 24,
            justifyContent: 'center',
            paddingHorizontal: spacing.sm,
            backgroundColor: palette.surfaceSecondary,
          }}
        >
          <AppText
            variant="micro"
            numberOfLines={1}
            style={{ color: palette.textSecondary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
          >
            {label}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
});

export function MoneyInput({
  value,
  allowZero = false,
  onChangeText,
  label,
  shortcuts,
  error,
  hint,
  onFocus,
  onBlur,
  style,
  ...props
}: MoneyInputProps) {
  const { dark, palette } = useResolvedTheme();
  const metrics = useMetrics();
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const display = allowZero && value === '0' ? '0' : formatMoneyInput(value);
  const fontSize = Math.round(metrics.moneyFieldFontSize * fitScale(display.length));
  const current = Number(value || '0');
  const hasAmount = display !== '';
  const usable = shortcuts?.filter((item) => Number.isSafeInteger(item.value) && item.value > 0) ?? [];
  const [probe, setProbe] = useState({ text: '', width: 0 });
  const probed = display || '0';
  const measured = probe.text === probed ? probe.width : 0;

  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!focused) pulse.set(withSpring(1, SPRING_SNAPPY));
  }, [focused, pulse]);

  const amountPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() }],
  }));

  const selectShortcut = useCallback(
    (nextValue: number) => {
      onChangeText(String(nextValue));
      pulse.set(withSequence(withTiming(0.97, TIMING_FAST), withSpring(1, SPRING_TACTILE)));
    },
    [onChangeText, pulse],
  );

  const focusInput = useCallback(() => {
    if (props.editable === false) return;
    inputRef.current?.focus();
  }, [props.editable]);

  const numberStyle = {
    fontSize,
    lineHeight: Math.round(fontSize * 1.2),
    letterSpacing: -0.45,
  } as const;

  const estimated = estimateWidth(probed, fontSize);
  const numberWidth = Math.max(measured, estimated, MIN_FIELD) + CARET_ROOM;
  const compactBadge = !error && current >= 1_000_000 ? formatCompactMoney(current) : null;
  const feedback = buildBottomFeedback({ digits: value.length, error, hint, palette });

  const badgeFill: readonly [string, string] = error
    ? [palette.negativeSoft, palette.negativeSoft]
    : focused
      ? [palette.surfacePressed, palette.surfaceSecondary]
      : [palette.surfaceSecondary, palette.surfaceSecondary];

  const badgeBorder = error
    ? palette.negative
    : focused
      ? palette.borderStrong
      : palette.borderSubtle;

  const field = (
    <FieldSurface focused={focused} error={Boolean(error)}>
      <View
        style={{
          minHeight: metrics.inputHeight + 2,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: spacing.sm + 2,
          gap: spacing.xs + 2,
        }}
      >
        <Text
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          numberOfLines={1}
          onLayout={(event) => {
            const nextWidth = event.nativeEvent.layout.width;
            if (nextWidth > estimated && (probe.text !== probed || Math.abs(probe.width - nextWidth) >= 1)) {
              setProbe({ text: probed, width: nextWidth });
            }
          }}
          style={[type.money, numberStyle, { fontFamily: font.bold, position: 'absolute', left: 0, top: 0, opacity: 0 }]}
        >
          {probed}
        </Text>

        {/* Compact inline Rp prefix badge */}
        <Pressable accessible={false} focusable={false} onPress={focusInput}>
          <View
            style={{
              paddingHorizontal: 7,
              paddingVertical: 2.5,
              borderRadius: 7,
              borderCurve: 'continuous',
              borderWidth: 1,
              borderColor: badgeBorder,
              backgroundColor: badgeFill[0],
            }}
          >
            <AppText
              variant="micro"
              style={{
                fontSize: 11,
                lineHeight: 14,
                color: error ? palette.negative : palette.textPrimary,
                fontFamily: font.bold,
                letterSpacing: 0.1,
              }}
            >
              Rp
            </AppText>
          </View>
        </Pressable>

        {/* Left-aligned compact numeric input + full-width click target */}
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>
          <Animated.View style={[{ maxWidth: '100%', justifyContent: 'center' }, amountPulseStyle]}>
            <TextInput
              ref={inputRef}
              accessibilityLabel={label ?? 'Nominal'}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder="0"
              placeholderTextColor={palette.textTertiary}
              selectionColor={palette.accentPrimary}
              onFocus={(event) => {
                setFocused(true);
                onFocus?.(event);
              }}
              onBlur={(event) => {
                setFocused(false);
                onBlur?.(event);
              }}
              value={display}
              onChangeText={(text) => onChangeText(nextMoneyDigits(value, text, allowZero))}
              {...props}
              style={[
                type.money,
                numberStyle,
                webInputReset,
                style,
                {
                  fontFamily: font.semibold,
                  width: numberWidth,
                  maxWidth: '100%',
                  minHeight: metrics.inputHeight,
                  padding: 0,
                  color: hasAmount ? palette.textPrimary : palette.textTertiary,
                  textAlign: 'left',
                },
              ]}
            />
          </Animated.View>
          <Pressable
            accessible={false}
            focusable={false}
            onPress={focusInput}
            style={{ flex: 1, alignSelf: 'stretch', minHeight: metrics.inputHeight }}
          />
        </View>

        {/* Compact inline abbreviated value (e.g. Rp 1,2 M) — tanpa reflow animasi */}
        {compactBadge ? (
          <View
            style={{
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: radius.full,
              backgroundColor: palette.surfaceSecondary,
              borderWidth: 1,
              borderColor: palette.borderSubtle,
            }}
          >
            <AppText
              variant="micro"
              numberOfLines={1}
              style={{
                fontSize: 10.5,
                lineHeight: 14,
                color: palette.textSecondary,
                fontFamily: font.semibold,
                fontVariant: ['tabular-nums'],
              }}
            >
              {compactBadge}
            </AppText>
          </View>
        ) : null}

        {hasAmount && props.editable !== false ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Kosongkan nominal"
            scaleTo={0.86}
            hitSlop={8}
            onPress={() => onChangeText('')}
            style={{
              width: 24,
              height: 24,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: dark ? 'rgba(255, 255, 255, 0.08)' : palette.surfaceSecondary,
            }}
          >
            <AppIcon name={uiIcons.clearField} size={13} color={palette.textSecondary} />
          </PressableScale>
        ) : null}
      </View>

      {feedback ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xxs,
            paddingHorizontal: spacing.sm + 2,
            paddingBottom: spacing.xs + 2,
          }}
        >
          <AppIcon name={feedback.icon} size={12} color={feedback.tint} />
          <AppText variant="caption" numberOfLines={2} style={{ flex: 1, color: feedback.tint }}>
            {feedback.text}
          </AppText>
        </View>
      ) : null}

      {usable.length ? (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: palette.borderSubtle,
            backgroundColor: dark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(9, 9, 11, 0.015)',
          }}
        >
          <ScrollView
            horizontal
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 6 }}
          >
            {usable.map((item) => (
              <ShortcutChip
                key={`${item.label}-${item.value}`}
                label={item.label}
                amountValue={item.value}
                active={current === item.value}
                onSelect={selectShortcut}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </FieldSurface>
  );

  if (!label) return field;
  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel active={focused && !error}>{label}</FieldLabel>
      {field}
    </View>
  );
}
