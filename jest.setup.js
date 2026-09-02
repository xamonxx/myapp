// Reanimated dan gesture-handler menyentuh modul native saat diimpor, dan di
// Jest tidak ada sisi native — tanpa tiruan ini, setiap komponen yang memakai
// keduanya gagal dimuat sebelum satu pun assertion berjalan. Tiruan Reanimated
// ditulis sendiri karena `react-native-reanimated/mock` bawaan tetap mengimpor
// modul aslinya, jadi ia gagal dengan error yang sama.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, ScrollView, Image } = require('react-native');

  const shared = (initial) => {
    let current = initial;
    return {
      get: () => current,
      set: (next) => { current = typeof next === 'function' ? next(current) : next; },
      get value() { return current; },
      set value(next) { current = next; },
    };
  };

  // Nilai animasi dilaporkan langsung sebagai nilai akhirnya: tes di sini
  // memeriksa tata letak dan struktur, bukan kurva animasinya.
  const settle = (toValue) => toValue;
  const easing = () => (t) => t;
  const curve = { in: easing, out: easing, inOut: easing, bezier: easing, quad: easing(), cubic: easing(), linear: easing() };

  return {
    __esModule: true,
    default: { View, Text, ScrollView, Image, createAnimatedComponent: (C) => C },
    Easing: curve,
    FadeIn: { duration: () => undefined },
    FadeOut: { duration: () => undefined },
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    useSharedValue: (initial) => React.useRef(shared(initial)).current,
    useAnimatedStyle: (factory) => factory(),
    useDerivedValue: (factory) => shared(factory()),
    interpolate: (value, input, output) => (value === input[0] ? output[0] : output[output.length - 1]),
    interpolateColor: (value, input, output) => (value === input[0] ? output[0] : output[output.length - 1]),
    withTiming: settle,
    withSpring: settle,
    withDelay: (_delay, animation) => animation,
    runOnJS: (fn) => fn,
    runOnUI: (fn) => fn,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const chainable = () => {
    const gesture = {};
    for (const method of [
      'onBegin', 'onStart', 'onUpdate', 'onEnd', 'onFinalize',
      'activeOffsetX', 'activeOffsetY', 'failOffsetX', 'failOffsetY', 'runOnJS',
    ]) {
      gesture[method] = () => gesture;
    }
    return gesture;
  };
  const { View } = require('react-native');
  return {
    Gesture: { Pan: chainable, Tap: chainable },
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: View,
  };
});

jest.mock('expo-haptics', () => ({
  selectionAsync: () => Promise.resolve(),
  impactAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

// @expo/vector-icons menarik expo-font → expo-asset, yang tidak terpasang di
// lingkungan ini. Ikon dirender sebagai View, bukan Text, supaya pencarian
// berbasis Text di dalam tes tidak ikut menangkapnya.
jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  const { View } = require("react-native");
  const Icon = (props) => React.createElement(View, { accessibilityLabel: props.name });
  return new Proxy(
    { __esModule: true },
    { get: (target, key) => (key in target ? target[key] : Icon) },
  );
});
