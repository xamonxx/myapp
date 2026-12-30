import { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, useWindowDimensions, View, type ColorValue, type ViewStyle } from 'react-native';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  showError,
  useFeedbackStore,
  type Dialog,
  type DialogButton,
  type DialogTone,
  type ToastTone,
} from '@/stores/feedback-store';
import { font, radius, shadows, spacing, useResolvedTheme, type Palette } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { ENTER_TOAST, EXIT_TOAST, SPRING_SHEET, TIMING_FAST } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { GestureModal } from './gesture-modal';
import { GlassSurface } from './glass-surface';
import { PressableScale } from './pressable-scale';

const TOAST_MS = 3200;

function dialogToneFor(tone: DialogTone, palette: Palette): { icon: Glyph; tint: ColorValue; soft: ColorValue } {
  if (tone === 'danger') return { icon: 'alert-circle', tint: palette.negative, soft: palette.negativeSoft };
  if (tone === 'success') return { icon: 'check-circle', tint: palette.positive, soft: palette.positiveSoft };
  return { icon: 'info', tint: palette.accentPrimary, soft: palette.accentSoft };
}

function toastToneFor(tone: ToastTone, palette: Palette): { icon: Glyph; tint: ColorValue; soft: ColorValue } {
  if (tone === 'danger') return { icon: 'alert-circle', tint: palette.negative, soft: palette.negativeSoft };
  if (tone === 'success') return { icon: 'check-circle', tint: palette.positive, soft: palette.positiveSoft };
  return { icon: 'info', tint: palette.accentPrimary, soft: palette.accentSoft };
}

function DialogAction({ button, compactRow, dialog }: { button: DialogButton; compactRow: boolean; dialog: Dialog }) {
  const { palette } = useResolvedTheme();
  const destructive = button.style === 'destructive';
  const cancel = button.style === 'cancel';

  const label = (
    <AppText
      variant="headline"
      numberOfLines={1}
      style={{
        textAlign: 'center',
        color: cancel ? palette.textSecondary : destructive ? palette.negative : palette.onAccent,
      }}
    >
      {button.text}
    </AppText>
  );

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={button.text}
      haptic="light"
      hitSlop={0}
      scaleTo={0.97}
      dimTo={0.84}
      containerStyle={compactRow ? { flex: 1 } : { width: '100%' }}
      onPress={async () => {
        // The card remains mounted during its exit animation. Only the
        // currently open dialog may dispatch an action, even on a double tap.
        const feedback = useFeedbackStore.getState();
        if (feedback.dialog !== dialog) return;
        feedback.closeDialog();
        try {
          await button.onPress?.();
        } catch (error) {
          showError('Tindakan belum selesai', error instanceof Error ? error.message : 'Coba lagi.');
        }
      }}
      style={{
        minHeight: 48,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: cancel ? palette.borderSubtle : destructive ? 'rgba(239, 68, 68, 0.32)' : palette.accentPrimary,
        backgroundColor: cancel ? palette.surfaceSecondary : destructive ? palette.negativeSoft : palette.accentPrimary,
      }}
    >
      <View
        style={{
          minHeight: 46,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
        }}
      >
        {label}
      </View>
    </PressableScale>
  );
}

function DialogLayer({ inline = false }: { inline?: boolean }) {
  const { dark, palette } = useResolvedTheme();
  const dialog = useFeedbackStore((state) => state.dialog);
  const closeDialog = useFeedbackStore((state) => state.closeDialog);
  const [renderedDialog, setRenderedDialog] = useState(dialog);
  const metrics = useMetrics();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const appear = useSharedValue(dialog ? 1 : 0);

  useEffect(() => {
    if (dialog) {
      setRenderedDialog(dialog);
      appear.set(withSpring(1, SPRING_SHEET));
      return;
    }
    if (!renderedDialog) return;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    appear.set(
      withTiming(0, TIMING_FAST, (finished) => {
        if (finished) runOnJS(setRenderedDialog)(null);
      }),
    );
    fallbackTimer = setTimeout(() => setRenderedDialog(null), TIMING_FAST.duration + 60);
    return () => clearTimeout(fallbackTimer);
  }, [dialog, renderedDialog, appear]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: appear.get(),
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: appear.get(),
    transform: [
      { translateY: interpolate(appear.get(), [0, 1], [12, 0]) },
      { scale: interpolate(appear.get(), [0, 1], [0.95, 1]) },
    ],
  }));

  if (!renderedDialog) return null;
  const activeDialog = dialog ?? renderedDialog;
  const tone = dialogToneFor(activeDialog.tone, palette);
  const cancellable = activeDialog.buttons.some((button) => button.style === 'cancel');
  const sideBySide = activeDialog.buttons.length === 2;
  const webBlur =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' } as unknown as ViewStyle)
      : null;

  const content = (
    <View
      accessibilityViewIsModal
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 201,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingTop: insets.top + spacing.md,
        paddingBottom: insets.bottom + spacing.md,
      }}
    >
      <Animated.View
        style={[
          { position: 'absolute', inset: 0, backgroundColor: dark ? 'rgba(3, 5, 10, 0.70)' : 'rgba(9, 9, 11, 0.36)' },
          webBlur,
          backdropStyle,
        ]}
      >
        <Pressable
          accessibilityLabel="Tutup"
          accessibilityRole="button"
          disabled={!cancellable}
          style={{ flex: 1 }}
          onPress={closeDialog}
        />
      </Animated.View>

      <Animated.View
        style={[
          {
            width: '100%',
            maxWidth: Math.min(metrics.formMaxWidth, 400),
            maxHeight: Math.max(80, height - insets.top - insets.bottom - spacing.md * 2),
          },
          cardStyle,
        ]}
      >
        <GlassSurface borderRadius={metrics.cardRadius} intensity="strong" blur={false} style={{ overflow: 'hidden' }}>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.md, padding: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: radius.sm,
                  borderCurve: 'continuous',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: tone.soft,
                  borderWidth: 1,
                  borderColor: palette.borderSubtle,
                }}
              >
                <AppIcon name={tone.icon} size={18} color={tone.tint} />
              </View>
              <AppText variant="section" style={{ flex: 1 }}>
                {activeDialog.title}
              </AppText>
            </View>

            {activeDialog.message ? <AppText variant="subhead" style={{ color: palette.textSecondary }}>{activeDialog.message}</AppText> : null}

            <View style={{ flexDirection: sideBySide ? 'row' : 'column', gap: spacing.xs }}>
              {activeDialog.buttons.map((button, index) => (
                <DialogAction
                  key={`${button.text}-${index}`}
                  button={button}
                  compactRow={sideBySide}
                  dialog={activeDialog}
                />
              ))}
            </View>
          </ScrollView>
        </GlassSurface>
      </Animated.View>
    </View>
  );

  return inline ? content : (
    <GestureModal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => cancellable && closeDialog()}>
      {content}
    </GestureModal>
  );
}

function ToastLayer() {
  const { palette } = useResolvedTheme();
  const toast = useFeedbackStore((state) => state.toast);
  const clearToast = useFeedbackStore((state) => state.clearToast);
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();
  const announcedIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const duration = Math.max(TOAST_MS, Math.min(12000, toast.message.length * 65));
    if (announcedIdRef.current !== toast.id) {
      announcedIdRef.current = toast.id;
      AccessibilityInfo.announceForAccessibility(toast.message);
    }
    const recommended = Platform.OS === 'android'
      ? AccessibilityInfo.getRecommendedTimeoutMillis(duration).catch(() => duration)
      : Promise.resolve(duration);
    void recommended.then((delay) => {
      if (active) timer = setTimeout(() => clearToast(toast.id), delay);
    });
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [toast, clearToast]);

  if (!toast) return null;
  const tone = toastToneFor(toast.tone, palette);

  return (
    <Animated.View
      key={toast.id}
      entering={ENTER_TOAST}
      exiting={EXIT_TOAST}
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        zIndex: 200,
        top: insets.top + spacing.xs,
        left: spacing.md,
        right: spacing.md,
        alignItems: 'center',
      }}
    >
      <PressableScale
        accessibilityRole="alert"
        accessibilityLabel={toast.message}
        accessibilityLiveRegion="polite"
        haptic={false}
        scaleTo={0.98}
        onPress={() => clearToast(toast.id)}
        containerStyle={{ width: '100%', maxWidth: Math.min(metrics.formMaxWidth, 360), alignSelf: 'center' }}
        style={{ borderRadius: radius.md, boxShadow: shadows.floating }}
      >
        <GlassSurface
          borderRadius={radius.md}
          intensity="strong"
          elevated={false}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            minHeight: 46,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
          }}
        >
          <View style={{ width: 26, height: 26, borderRadius: radius.xs, backgroundColor: tone.soft, alignItems: 'center', justifyContent: 'center' }}>
            <AppIcon name={tone.icon} size={15} color={tone.tint} />
          </View>
          <AppText variant="caption" style={{ flex: 1, minWidth: 0, color: palette.textPrimary, fontFamily: font.medium }}>
            {toast.message}
          </AppText>
        </GlassSurface>
      </PressableScale>
    </Animated.View>
  );
}

export function FeedbackHost({ priority = 0, active = true, inlineDialog = false }: { priority?: number; active?: boolean; inlineDialog?: boolean }) {
  const id = useId();
  const hosts = useFeedbackStore((state) => state.hosts);
  useEffect(() => {
    if (!active || priority === 0) return;
    useFeedbackStore.getState().registerHost(id, priority);
    return () => useFeedbackStore.getState().unregisterHost(id);
  }, [active, id, priority]);
  const top = hosts.at(-1)?.id;
  if (!active || (top ? top !== id : priority !== 0)) return null;
  return (
    <>
      <ToastLayer />
      <DialogLayer inline={inlineDialog} />
    </>
  );
}
