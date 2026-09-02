import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, shadows, spacing } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';
import { FeedbackHost } from './feedback-host';
import { useFeedbackStore } from '@/stores/feedback-store';
import { PressableScale } from './pressable-scale';

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  avoidKeyboard?: boolean;
  dismissible?: boolean;
}>;

// DESIGN.md §9: sheet 180–240 ms, pegas ditahan. Pegas ini kritis-teredam
// sehingga naik cepat tanpa memantul, tapi tetap bisa diinterupsi jari.
const ENTER = { damping: 22, stiffness: 220, mass: 0.7, reduceMotion: ReduceMotion.System } as const;
const EXIT = { duration: 200, easing: Easing.in(Easing.cubic), reduceMotion: ReduceMotion.System } as const;
const FADE_IN = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System } as const;
const FADE_OUT = { duration: 160, easing: Easing.in(Easing.cubic), reduceMotion: ReduceMotion.System } as const;

/** Seberapa jauh sheet harus ditarik sebelum dilepas berarti menutup. */
const DISMISS_RATIO = 0.25;
const DISMISS_VELOCITY = 900;

export function BottomSheet({ visible, title, onClose, children, avoidKeyboard = false, dismissible = true }: BottomSheetProps) {
  const dialog = useFeedbackStore((state) => state.dialog);
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();
  const { height } = useWindowDimensions();

  // `Modal` harus tetap terpasang sampai animasi keluar selesai; kalau dilepas
  // begitu `visible` menjadi false, sheet-nya hilang seketika dan animasinya
  // tidak pernah terlihat.
  const [mounted, setMounted] = useState(visible);
  const sheetHeight = useSharedValue(height);
  const translateY = useSharedValue(height);
  const backdrop = useSharedValue(0);
  const dragStart = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    backdrop.set(withTiming(0, FADE_OUT));
    translateY.set(withTiming(sheetHeight.get(), EXIT, (finished) => {
      if (finished) runOnJS(setMounted)(false);
    }));
  }, [visible, backdrop, sheetHeight, translateY]);

  useEffect(() => {
    if (!mounted || !visible) return;
    translateY.set(sheetHeight.get());
    translateY.set(withSpring(0, ENTER));
    backdrop.set(withTiming(1, FADE_IN));
  }, [mounted, visible, backdrop, sheetHeight, translateY]);

  // Tarik-untuk-menutup hanya dari grabber dan header, supaya daftar panjang di
  // dalam sheet tetap bisa digulir seperti biasa.
  const pan = Gesture.Pan()
    .onStart(() => {
      dragStart.set(translateY.get());
    })
    .onUpdate((event) => {
      if (!dismissible) return;
      translateY.set(Math.max(0, dragStart.get() + event.translationY));
    })
    .onEnd((event) => {
      if (!dismissible) return;
      const travelled = translateY.get();
      if (travelled > sheetHeight.get() * DISMISS_RATIO || event.velocityY > DISMISS_VELOCITY) {
        translateY.set(withTiming(sheetHeight.get(), EXIT));
        backdrop.set(withTiming(0, FADE_OUT));
        runOnJS(onClose)();
        return;
      }
      translateY.set(withSpring(0, ENTER));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));

  // Sheet sengaja tidak memakai material glass. Di Android, Modal adalah window
  // tersendiri sehingga blur tidak bisa menangkap isi aplikasi di belakangnya —
  // yang tersisa hanya warna semi transparan, dan teks di baliknya ikut terbaca.
  // Permukaan pekat menjaga isinya tetap jelas di kedua platform.
  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={() => {
      if (dialog) { if (dialog.buttons.some((button) => button.style === 'cancel')) useFeedbackStore.getState().closeDialog(); }
      else if (dismissible) onClose();
    }}>
      {/* Modal adalah hierarki view terpisah, jadi gesture handler butuh root-nya sendiri di sini. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView enabled={avoidKeyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined} accessibilityViewIsModal style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(4,14,12,0.5)' }, backdropStyle]}>
            <Pressable accessibilityLabel="Tutup" accessibilityRole="button" disabled={!dismissible} style={{ flex: 1 }} onPress={onClose} />
          </Animated.View>

          <Animated.View
            onLayout={(event) => sheetHeight.set(event.nativeEvent.layout.height)}
            style={[
              {
                width: '100%',
                maxWidth: metrics.contentMaxWidth,
                alignSelf: 'center',
                // Dibatasi agar isi yang panjang tidak pernah terpotong di luar layar.
                maxHeight: height - insets.top - spacing.xxl,
                backgroundColor: colors.surfaceElevated,
                borderTopLeftRadius: metrics.sheetRadius,
                borderTopRightRadius: metrics.sheetRadius,
                borderCurve: 'continuous',
                overflow: 'hidden',
                boxShadow: shadows.overlay,
              },
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View style={{ paddingHorizontal: metrics.gutter, gap: spacing.sm }}>
                {/* Area tarik setinggi 44 pt, bukan garis 4 px yang mustahil dikenai jari. */}
                <View accessible={false} style={{ height: 28, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 4, borderRadius: radius.full, backgroundColor: colors.borderSubtle }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingBottom: spacing.xxs }}>
                  <AppText variant="section" style={{ flex: 1 }} numberOfLines={1}>{title}</AppText>
                  <PressableScale
                    accessibilityLabel="Tutup"
                    accessibilityRole="button"
                    disabled={!dismissible}
                    scaleTo={0.9}
                    onPress={onClose}
                    style={{ width: 34, height: 34, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}
                  >
                    <MaterialCommunityIcons name={uiIcons.close} size={18} color={colors.accentPrimary} />
                  </PressableScale>
                </View>
              </View>
            </GestureDetector>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingTop: spacing.md,
                paddingHorizontal: metrics.gutter,
                paddingBottom: Math.max(insets.bottom, spacing.lg),
                gap: spacing.md,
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
