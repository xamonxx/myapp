import { createContext } from 'react';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import { LiquidTabBar, tabPosition } from './liquid-tab-bar';
import { PressableScale } from './pressable-scale';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }) }));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
jest.mock('@react-navigation/bottom-tabs', () => ({ BottomTabBarHeightCallbackContext: jest.requireActual('react').createContext(null) }));

describe('navigasi kapsul kaca', () => {
  it('menjaga posisi di enam tab dan berpindah tepat di batas tiap target', () => {
    for (const width of [48, 56.25, 110]) {
      for (let i = 0; i < 6; i++) {
        expect(tabPosition((i + 0.5) * width, width, 6)).toBeCloseTo(i);
        expect(Math.round(tabPosition((i + 1) * width - 0.1, width, 6))).toBe(i);
      }
      expect(tabPosition(width * 3, width, 6)).toBe(2.5);
      expect(tabPosition(-100, width, 6)).toBe(0);
      expect(tabPosition(width * 8, width, 6)).toBe(5);
    }
    expect(tabPosition(42, 0, 6)).toBe(0);
    expect(tabPosition(42, 48, 1)).toBe(0);
  });

  it('menangani ketukan sekali dan menghormati pencegahan navigasi', () => {
    const routes = ['dashboard', 'transactions', 'debts', 'savings', 'assistant', 'settings'].map((name) => ({ key: name, name }));
    const navigate = jest.fn();
    const emit = jest.fn().mockReturnValue({ defaultPrevented: false });
    const props = {
      state: { routes, index: 0 },
      descriptors: Object.fromEntries(routes.map(({ name }) => [name, { options: { title: name } }])),
      navigation: { navigate, emit },
    } as unknown as BottomTabBarProps;
    let tree!: ReactTestRenderer;
    act(() => { tree = renderer.create(<LiquidTabBar {...props} />); });
    const tabs = tree.root.findAllByType(PressableScale);
    expect(tabs).toHaveLength(6);
    expect(tabs[0].props.accessibilityState.selected).toBe(true);
    act(() => { tabs[0].props.onPress(); });
    emit.mockReturnValueOnce({ defaultPrevented: true });
    act(() => { tabs[4].props.onPress(); });
    expect(navigate).not.toHaveBeenCalled();
    act(() => { tabs[5].props.onPress(); });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('settings', undefined);
    act(() => tree.unmount());
  });
});
