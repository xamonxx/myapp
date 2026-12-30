import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

/**
 * Sistem Fisika Animasi Arus (Apple WWDC Fluid Interfaces × Vercel Geist Precision).
 *
 * Prinsip inti:
 * 1. Critically damped by default (tanpa pantulan berlebihan pada UI statis).
 * 2. Momentum overshoot hanya dipakai saat dilepas dari gestur drag/flick.
 * 3. Semua kurva timing memakai ease-out/ease-in-out kustom yang responsif.
 * 4. Seluruh preset menghormati `ReduceMotion.System`.
 */
export const EASE_OUT_EXPO = Easing.bezier(0.22, 1, 0.36, 1);
export const EASE_IN_OUT_SMOOTH = Easing.bezier(0.65, 0, 0.35, 1);

export const SPRING_PRESS = {
  duration: 150,
  dampingRatio: 0.96,
  reduceMotion: ReduceMotion.System,
} as const;

export const SPRING_PILL = {
  duration: 210,
  dampingRatio: 0.98,
  reduceMotion: ReduceMotion.System,
} as const;

export const SPRING_UI = {
  duration: 280,
  dampingRatio: 1.0,
  reduceMotion: ReduceMotion.System,
} as const;

export const SPRING_SHEET = {
  duration: 340,
  dampingRatio: 0.96,
  reduceMotion: ReduceMotion.System,
} as const;

export const SPRING_MOMENTUM = {
  duration: 300,
  dampingRatio: 0.84,
  reduceMotion: ReduceMotion.System,
} as const;

// Alias kompatibilitas token lama ke kalibrasi baru
export const SPRING_TACTILE = SPRING_PRESS;
export const SPRING_SNAPPY = SPRING_PILL;
export const SPRING_SILK = SPRING_SHEET;

export const TIMING_PRESS_IN = {
  duration: 55,
  easing: Easing.out(Easing.quad),
  reduceMotion: ReduceMotion.System,
} as const;

export const TIMING_FAST = {
  duration: 135,
  easing: EASE_OUT_EXPO,
  reduceMotion: ReduceMotion.System,
} as const;

export const TIMING_SMOOTH = {
  duration: 220,
  easing: EASE_OUT_EXPO,
  reduceMotion: ReduceMotion.System,
} as const;

export const TIMING_PULSE = {
  duration: 720,
  easing: EASE_IN_OUT_SMOOTH,
  reduceMotion: ReduceMotion.System,
} as const;

export const LAYOUT_SPRING = LinearTransition.springify()
  .duration(240)
  .dampingRatio(1.0)
  .reduceMotion(ReduceMotion.System);

export function enterStagger(index: number) {
  return FadeInUp.delay(Math.min(index, 5) * 28)
    .duration(220)
    .easing(EASE_OUT_EXPO)
    .reduceMotion(ReduceMotion.System);
}

export const ENTER_SOFT = FadeIn.duration(180)
  .easing(EASE_OUT_EXPO)
  .reduceMotion(ReduceMotion.System);

export const EXIT_SOFT = FadeOut.duration(130)
  .easing(EASE_OUT_EXPO)
  .reduceMotion(ReduceMotion.System);

// Toast berada di atas layar: masuk turun dari tepi atas, keluar naik ke tepi atas.
export const ENTER_TOAST = FadeInDown.duration(220)
  .easing(EASE_OUT_EXPO)
  .reduceMotion(ReduceMotion.System);

export const EXIT_TOAST = FadeOutUp.duration(160)
  .easing(EASE_OUT_EXPO)
  .reduceMotion(ReduceMotion.System);

export const ENTER_FAB = FadeInUp.springify()
  .duration(260)
  .dampingRatio(0.94)
  .reduceMotion(ReduceMotion.System);

export const EXIT_FAB = FadeOutDown.duration(160)
  .easing(EASE_OUT_EXPO)
  .reduceMotion(ReduceMotion.System);

export const EXIT_DOWN = EXIT_FAB;

/**
 * Apple exponential-decay momentum projection.
 * Memproyeksikan titik henti gestur berdasarkan kecepatan lepas jari.
 */
export function projectMomentum(velocityPxPerSec: number, decelerationRate = 0.994) {
  'worklet';
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Progressive rubber-banding saat pengguna menarik melewati batas permukaan.
 */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
