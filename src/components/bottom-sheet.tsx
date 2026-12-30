import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import Animated, {
  interpolate,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeedbackStore } from '@/stores/feedback-store';
import { radius, shadows, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import {
  EASE_OUT_EXPO,
  projectMomentum,
  rubberband,
  SPRING_MOMENTUM,
  SPRING_SHEET,
  TIMING_FAST,
  TIMING_SMOOTH,
} from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { FeedbackHost } from './feedback-host';
import { PressableScale } from './pressable-scale';

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  avoidKeyboard?: boolean;
  dismissible?: boolean;
}>;

const SHEET_EXIT_SPRING = {
  duration: 210,
  dampingRatio: 1.0,
  reduceMotion: ReduceMotion.System,
} as const;

const DISMISS_RATIO = 0.24;
const DISMISS_VELOCITY = 720;

export function BottomSheet({ visible, title, onClose, children, avoidKeyboard = false, dismissible = true }: BottomSheetProps) {
  const { dark, palette } = useResolvedTheme();
  const dialog = useFeedbackStore((state) => state.dialog);
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();
  const { height } = useWindowDimensions();
  const keyboardHeight = useKeyboardState((state) => (avoidKeyboard && state.isVisible ? state.height : 0));

  const [mounted, setMounted] = useState(visible);
  const wasMounted = useRef(visible);
  const swipeDismissingRef = useRef(false);
  const sheetHeight = useSharedValue(height);
  const translateY = useSharedValue(visible ? 0 : height);
  const backdrop = useSharedValue(visible ? 1 : 0);
  const dragStart = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      swipeDismissingRef.current = false;
      if (!mounted) {
        setMounted(true);
        return;
      }
      // Interupsi saat sheet sedang menutup: lanjutkan dari posisi live saat ini (tanpa reset ke bawah).
      translateY.set(withSpring(0, SPRING_SHEET));
      backdrop.set(withTiming(1, TIMING_SMOOTH));
      return;
    }

    if (!mounted) return;
    if (swipeDismissingRef.current) return;
    const targetY = Math.max(sheetHeight.get(), 1);
    backdrop.set(withTiming(0, TIMING_FAST));
    translateY.set(
      withTiming(targetY, { duration: 190, easing: EASE_OUT_EXPO, reduceMotion: ReduceMotion.System }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      }),
    );
  }, [visible, mounted, backdrop, sheetHeight, translateY]);

  useEffect(() => {
    if (mounted && !wasMounted.current && visible) {
      translateY.set(Math.max(sheetHeight.get(), height));
      backdrop.set(0);
      translateY.set(withSpring(0, SPRING_SHEET));
      backdrop.set(withTiming(1, TIMING_SMOOTH));
    }
    wasMounted.current = mounted;
  }, [mounted, visible, height, backdrop, sheetHeight, translateY]);

  const finishSwipeDismiss = () => {
    swipeDismissingRef.current = true;
    onClose();
  };

  const pan = Gesture.Pan()
    .onStart(() => {
      dragStart.set(translateY.get());
    })
    .onUpdate((event) => {
      if (!dismissible) return;
      const next = dragStart.get() + event.translationY;
      const clamped = next < 0 ? -rubberband(-next, 180) : next;
      translateY.set(clamped);
      const total = Math.max(sheetHeight.get(), 1);
      backdrop.set(Math.max(0, Math.min(1, 1 - Math.max(0, clamped) / total)));
    })
    .onEnd((event) => {
      if (!dismissible) return;
      const travelled = translateY.get();
      const total = Math.max(sheetHeight.get(), 1);
      const projected = travelled + projectMomentum(event.velocityY);
      if (travelled > total * DISMISS_RATIO || projected > total * 0.48 || event.velocityY > DISMISS_VELOCITY) {
        // Wariskan velocity lepas jari ke animasi keluar tanpa ditimpa oleh useEffect(visible=false).
        runOnJS(finishSwipeDismiss)();
        backdrop.set(withTiming(0, TIMING_FAST));
        translateY.set(
          withSpring(total, { ...SHEET_EXIT_SPRING, velocity: Math.max(event.velocityY, 0) }, (finished) => {
            if (finished) runOnJS(setMounted)(false);
          }),
        );
        return;
      }
      backdrop.set(withTiming(1, TIMING_FAST));
      translateY.set(withSpring(0, { ...SPRING_MOMENTUM, velocity: event.velocityY }));
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.get() },
      { scale: interpolate(backdrop.get(), [0, 1], [0.985, 1]) },
    ],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));

  const webBackdropBlur =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' } as unknown as ViewStyle)
      : null;

  const webSheetGlass =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(24px) saturate(150%)', WebkitBackdropFilter: 'blur(24px) saturate(150%)' } as unknown as ViewStyle)
      : null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (dialog) {
          if (dialog.buttons.some((button) => button.style === 'cancel')) useFeedbackStore.getState().closeDialog();
        } else if (dismissible) {
          onClose();
        }
      }}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView enabled={avoidKeyboard} behavior="padding" accessibilityViewIsModal style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View
            style={[
              {
                position: 'absolute',
                inset: 0,
                backgroundColor: dark ? 'rgba(3, 5, 10, 0.66)' : 'rgba(9, 9, 11, 0.36)',
              },
              webBackdropBlur,
              backdropStyle,
            ]}
          >
            <Pressable
              accessible={dismissible}
              accessibilityLabel={dismissible ? 'Tutup' : undefined}
              accessibilityRole={dismissible ? 'button' : undefined}
              disabled={!dismissible}
              style={{ flex: 1 }}
              onPress={onClose}
            />
          </Animated.View>

          <Animated.View
            onLayout={(event) => {
              const nextHeight = event.nativeEvent.layout.height;
              if (nextHeight > 0) sheetHeight.set(nextHeight);
            }}
            style={[
              {
                width: '100%',
                maxWidth: metrics.formMaxWidth,
                alignSelf: 'center',
                maxHeight: Math.max(0, height - insets.top - spacing.md - keyboardHeight),
                backgroundColor: dark ? palette.surfacePrimary : palette.surfaceElevated,
                borderTopLeftRadius: metrics.sheetRadius,
                borderTopRightRadius: metrics.sheetRadius,
                borderCurve: 'continuous',
                borderTopWidth: 1,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderColor: palette.borderSubtle,
                overflow: 'hidden',
                boxShadow: shadows.overlay,
              },
              webSheetGlass,
              sheetStyle,
            ]}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 28,
                right: 28,
                height: 1,
                backgroundColor: palette.edgeLight,
                opacity: 0.78,
              }}
            />

            <GestureDetector gesture={pan}>
              <View style={{ paddingHorizontal: metrics.gutter, paddingBottom: spacing.xs, borderBottomWidth: 1, borderBottomColor: palette.borderSubtle }}>
                <View accessible={false} style={{ height: 22, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 4, borderRadius: radius.full, backgroundColor: palette.borderStrong }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.xs }}>
                  <AppText variant="section" style={{ flex: 1 }} numberOfLines={1}>
                    {title}
                  </AppText>
                  {dismissible ? (
                    <PressableScale
                      accessibilityLabel="Tutup"
                      accessibilityRole="button"
                      scaleTo={0.88}
                      onPress={onClose}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: radius.full,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: palette.surfaceSecondary,
                        borderWidth: 1,
                        borderColor: palette.borderSubtle,
                      }}
                    >
                      <AppIcon name={uiIcons.close} size={15} color={palette.textSecondary} />
                    </PressableScale>
                  ) : null}
                </View>
              </View>
            </GestureDetector>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              contentContainerStyle={{
                paddingTop: spacing.md,
                paddingHorizontal: metrics.gutter,
                paddingBottom: Math.max(insets.bottom, spacing.md),
                gap: spacing.sm,
              }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        <FeedbackHost priority={2} active={mounted} inlineDialog />
      </GestureHandlerRootView>
    </Modal>
  );
}
