// Reanimated dan gesture-handler menyentuh modul native saat diimpor, dan di
// Jest tidak ada sisi native — tanpa tiruan ini, setiap komponen yang memakai
// keduanya gagal dimuat sebelum satu pun assertion berjalan.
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

  const settle = (toValue) => toValue;
  const easing = () => (t) => t;
  const curve = { in: easing, out: easing, inOut: easing, bezier: easing, quad: easing(), cubic: easing(), linear: easing() };

  const chainableLayout = () => {
    const obj = {};
    for (const method of ['duration', 'delay', 'easing', 'springify', 'damping', 'dampingRatio', 'mass', 'stiffness', 'overshootClamping', 'reduceMotion', 'withCallback']) {
      obj[method] = () => obj;
    }
    return obj;
  };

  return {
    __esModule: true,
    default: { View, Text, ScrollView, Image, createAnimatedComponent: (C) => C },
    Easing: curve,
    FadeIn: chainableLayout(),
    FadeOut: chainableLayout(),
    FadeInDown: chainableLayout(),
    FadeInUp: chainableLayout(),
    FadeOutDown: chainableLayout(),
    FadeOutUp: chainableLayout(),
    LinearTransition: chainableLayout(),
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    useSharedValue: (initial) => React.useRef(shared(initial)).current,
    useAnimatedStyle: (factory) => factory(),
    useAnimatedProps: (factory) => factory(),
    useDerivedValue: (factory) => shared(factory()),
    useReducedMotion: () => false,
    interpolate: (value, input, output) => (value === input[0] ? output[0] : output[output.length - 1]),
    interpolateColor: (value, input, output) => (value === input[0] ? output[0] : output[output.length - 1]),
    withTiming: settle,
    withSpring: settle,
    withDelay: (_delay, animation) => animation,
    withRepeat: (animation) => animation,
    withSequence: (...animations) => animations[animations.length - 1],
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
  const { Pressable, TouchableOpacity, View } = require('react-native');
  return {
    Gesture: { Pan: chainable, Tap: chainable },
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: View,
    Pressable,
    TouchableOpacity,
  };
});

jest.mock('expo-haptics', () => ({
  selectionAsync: () => Promise.resolve(),
  impactAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
  SchedulableTriggerInputTypes: {
    DATE: 'date',
    TIME_INTERVAL: 'timeInterval',
    DAILY: 'daily',
    WEEKLY: 'weekly',
  },
  setNotificationHandler: () => undefined,
  setNotificationChannelAsync: () => Promise.resolve(null),
  getPermissionsAsync: () => Promise.resolve({ status: 'granted', granted: true }),
  requestPermissionsAsync: () => Promise.resolve({ status: 'granted', granted: true }),
  scheduleNotificationAsync: () => Promise.resolve('mock-notif-id'),
  cancelAllScheduledNotificationsAsync: () => Promise.resolve(),
  getAllScheduledNotificationsAsync: () => Promise.resolve([]),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => undefined,
  addNotificationResponseReceivedListener: () => ({ remove: () => undefined }),
}));

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, style, ...rest }) => React.createElement(View, { style, ...rest }, children),
  };
});

jest.mock('expo-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    BlurView: ({ children, style, ...rest }) => React.createElement(View, { style, ...rest }, children),
    BlurTargetView: React.forwardRef(({ children, style, ...rest }, ref) => React.createElement(View, { ref, style, ...rest }, children)),
  };
});

jest.mock('expo-glass-effect', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    GlassView: ({ children, style, ...rest }) => React.createElement(View, { style, ...rest }, children),
    isLiquidGlassAvailable: () => false,
  };
});

jest.mock('@callstack/liquid-glass', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LiquidGlassView: ({ children, style, ...rest }) => React.createElement(View, { style, ...rest }, children),
    LiquidGlassContainerView: ({ children, style, ...rest }) => React.createElement(View, { style, ...rest }, children),
    isLiquidGlassSupported: false,
  };
});

jest.mock('@sbaiahmed1/react-native-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Pass = React.forwardRef(({ children, style, ...rest }, ref) => React.createElement(View, { ref, style, ...rest }, children));
  return {
    __esModule: true,
    default: Pass,
    BlurView: Pass,
    LiquidGlassView: Pass,
    LiquidGlassContainer: Pass,
    ProgressiveBlurView: Pass,
    VibrancyView: Pass,
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    { __esModule: true },
    {
      get: (target, key) => {
        if (key in target) return target[key];
        const Icon = (props) => React.createElement(View, { accessibilityLabel: String(key), ...props });
        Icon.displayName = String(key);
        return Icon;
      },
    },
  );
});

jest.mock('@wuba/react-native-echarts', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SvgChart: React.forwardRef((props, ref) => React.createElement(View, { ref, ...props })),
    SVGRenderer: () => undefined,
  };
});

jest.mock('@wuba/react-native-echarts/svgChart', () => {
  const React = require('react');
  const { View } = require('react-native');
  const SvgChart = React.forwardRef((props, ref) => React.createElement(View, { ref, ...props }));
  return {
    __esModule: true,
    default: SvgChart,
    SVGRenderer: () => undefined,
  };
});

jest.mock('echarts/core', () => ({
  use: () => undefined,
  init: () => ({
    setOption: () => undefined,
    resize: () => undefined,
    dispose: () => undefined,
    getDataURL: () => '',
    on: () => undefined,
    off: () => undefined,
  }),
}));

jest.mock('echarts/charts', () => ({
  BarChart: {},
  LineChart: {},
  PieChart: {},
  TreemapChart: {},
  HeatmapChart: {},
}));

jest.mock('echarts/components', () => ({
  GridComponent: {},
  TooltipComponent: {},
  LegendComponent: {},
  MarkLineComponent: {},
  VisualMapComponent: {},
}));

jest.mock('echarts/renderers', () => ({
  CanvasRenderer: {},
  SVGRenderer: {},
}));

jest.mock('react-native-keyboard-controller', () => {
  const React = require('react');
  const { ScrollView, View } = require('react-native');
  return {
    KeyboardProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    KeyboardAvoidingView: View,
    KeyboardAwareScrollView: ScrollView,
    KeyboardStickyView: View,
    useKeyboardState: (selector) => selector({ isVisible: false, height: 0 }),
  };
});

// Fallback mock untuk @expo/vector-icons bila masih ada test lama yang merujuknya.
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = (props) => React.createElement(View, { accessibilityLabel: props.name });
  return new Proxy(
    { __esModule: true },
    { get: (target, key) => (key in target ? target[key] : Icon) },
  );
});
