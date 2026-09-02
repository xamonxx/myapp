import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useId, useRef } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View, type ColorValue } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  useFeedbackStore,
  showError,
  type DialogButton,
  type DialogTone,
  type ToastTone,
} from '@/stores/feedback-store';
import { colors, font, radius, shadows, spacing } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

const TOAST_MS = 3200;

const DIALOG_TONE: Record<DialogTone, { icon: Glyph; tint: () => ColorValue; soft: () => ColorValue }> = {
  info: { icon: 'information-outline', tint: () => colors.accentPrimary, soft: () => colors.accentSoft },
  danger: { icon: 'alert-circle-outline', tint: () => colors.negative, soft: () => colors.negativeSoft },
  success: { icon: 'check-circle-outline', tint: () => colors.positive, soft: () => colors.positiveSoft },
};

const TOAST_TONE: Record<ToastTone, { icon: Glyph; tint: () => ColorValue }> = {
  success: { icon: 'check-circle', tint: () => colors.positive },
  danger: { icon: 'alert-circle', tint: () => colors.negative },
  info: { icon: 'information', tint: () => colors.accentPrimary },
};

function DialogAction({ button, onDone }: { button: DialogButton; onDone: () => void }) {
  const invoked = useRef(false);
  const destructive = button.style === 'destructive';
  const cancel = button.style === 'cancel';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={button.text}
      haptic="light"
      scaleTo={0.97}
      dimTo={0.8}
      containerStyle={{ width: '100%' }}
      onPress={async () => {
        if (invoked.current) return;
        invoked.current = true;
        // Dialog ditutup lebih dulu: aksinya kerap membuka dialog berikutnya,
        // dan menutup setelahnya akan ikut menutup dialog yang baru itu.
        onDone();
        try { await button.onPress?.(); }
        catch (error) { showError('Tindakan belum selesai', error instanceof Error ? error.message : 'Coba lagi.'); }
      }}
      style={{
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: cancel ? colors.surfaceSecondary : destructive ? colors.negativeSoft : colors.accentPrimary,
      }}
    >
      <AppText
        variant="headline"
        style={{ textAlign: 'center', color: cancel ? colors.textSecondary : destructive ? colors.negative : colors.onAccent }}
      >
        {button.text}
      </AppText>
    </PressableScale>
  );
}

function DialogLayer({ inline = false }: { inline?: boolean }) {
  const dialog = useFeedbackStore((state) => state.dialog);
  const closeDialog = useFeedbackStore((state) => state.closeDialog);
  const metrics = useMetrics();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const appear = useSharedValue(0);

  useEffect(() => {
    appear.set(0);
    if (dialog) appear.set(withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [dialog, appear]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: appear.get(),
    transform: [{ scale: 0.96 + appear.get() * 0.04 }],
  }));

  if (!dialog) return null;
  const tone = DIALOG_TONE[dialog.tone];
  // Tombol batal diletakkan di kiri, sesuai urutan bacanya.
  const cancellable = dialog.buttons.some((button) => button.style === 'cancel');

  const content = (
      <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, zIndex: 201, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }}>
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(4,14,12,0.6)' }}>
          {/* Menekan latar hanya menutup dialog yang memang punya jalan keluar. */}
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
              maxWidth: Math.min(metrics.contentMaxWidth, 420),
              maxHeight: Math.max(80, height - insets.top - insets.bottom - spacing.md * 2),
              overflow: 'hidden',
              borderRadius: metrics.cardRadius,
              borderCurve: 'continuous',
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.borderSubtle,
              boxShadow: shadows.overlay,
            },
            cardStyle,
          ]}
        >
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.md, padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: radius.sm,
                borderCurve: 'continuous',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: tone.soft(),
              }}
            >
              <MaterialCommunityIcons name={tone.icon} size={20} color={tone.tint()} />
            </View>
            <AppText variant="section" style={{ flex: 1 }}>{dialog.title}</AppText>
          </View>

          {dialog.message ? <AppText variant="body" style={{ color: colors.textSecondary }}>{dialog.message}</AppText> : null}

          <View style={{ gap: spacing.sm }}>
            {dialog.buttons.map((button, index) => (
              <DialogAction key={`${button.text}-${index}`} button={button} onDone={closeDialog} />
            ))}
          </View>
          </ScrollView>
        </Animated.View>
      </View>
  );
  return inline ? content : <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => cancellable && closeDialog()}>{content}</Modal>;
}

function ToastLayer() {
  const toast = useFeedbackStore((state) => state.toast);
  const clearToast = useFeedbackStore((state) => state.clearToast);
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();

  useEffect(() => {
    if (!toast) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const duration = Math.max(TOAST_MS, Math.min(12000, toast.message.length * 65));
    AccessibilityInfo.announceForAccessibility(toast.message);
    const recommended = Platform.OS === 'android'
      ? AccessibilityInfo.getRecommendedTimeoutMillis(duration).catch(() => duration)
      : Promise.resolve(duration);
    void recommended.then((delay) => { if (active) timer = setTimeout(() => clearToast(toast.id), delay); });
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [toast, clearToast]);

  if (!toast) return null;
  const tone = TOAST_TONE[toast.tone];

  return (
    <Animated.View
      // `key` memaksa animasi masuk berjalan lagi ketika pesan berganti tanpa
      // sempat hilang di antaranya.
      key={toast.id}
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(160)}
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
        containerStyle={{ width: '100%', maxWidth: Math.min(metrics.contentMaxWidth, 360), alignSelf: 'center' }}
        style={{
          width: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          minHeight: 52,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: colors.surfaceElevated,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          boxShadow: shadows.floating,
        }}
      >
        <MaterialCommunityIcons name={tone.icon} size={20} color={tone.tint()} />
        <AppText variant="subhead" style={{ flex: 1, minWidth: 0, color: colors.textPrimary, fontFamily: font.medium }}>
          {toast.message}
        </AppText>
      </PressableScale>
    </Animated.View>
  );
}

/** Only the top visible native surface owns feedback and its dismissal timer. */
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
