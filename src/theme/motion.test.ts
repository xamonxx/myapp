import { ReduceMotion } from 'react-native-reanimated';

import {
  ENTER_FAB,
  ENTER_SOFT,
  ENTER_TOAST,
  EXIT_FAB,
  EXIT_SOFT,
  EXIT_TOAST,
  projectMomentum,
  rubberband,
  SPRING_MOMENTUM,
  SPRING_PILL,
  SPRING_PRESS,
  SPRING_SHEET,
  SPRING_UI,
  TIMING_FAST,
  TIMING_PRESS_IN,
  TIMING_PULSE,
  TIMING_SMOOTH,
} from './motion';

describe('motion system', () => {
  it('enforces ReduceMotion.System across all spring and timing tokens', () => {
    for (const token of [
      SPRING_PRESS,
      SPRING_PILL,
      SPRING_UI,
      SPRING_SHEET,
      SPRING_MOMENTUM,
      TIMING_PRESS_IN,
      TIMING_FAST,
      TIMING_SMOOTH,
      TIMING_PULSE,
    ]) {
      expect(token.reduceMotion).toBe(ReduceMotion.System);
    }
  });

  it('keeps UI springs critically damped and reserves bounce for momentum', () => {
    expect(SPRING_UI.dampingRatio).toBe(1.0);
    expect(SPRING_PILL.dampingRatio).toBeGreaterThanOrEqual(0.95);
    expect(SPRING_PRESS.dampingRatio).toBeGreaterThanOrEqual(0.95);
    expect(SPRING_MOMENTUM.dampingRatio).toBeLessThan(0.9);
  });

  it('exposes entering and exiting presets for overlays and FAB', () => {
    expect(ENTER_SOFT).toBeDefined();
    expect(EXIT_SOFT).toBeDefined();
    expect(ENTER_TOAST).toBeDefined();
    expect(EXIT_TOAST).toBeDefined();
    expect(ENTER_FAB).toBeDefined();
    expect(EXIT_FAB).toBeDefined();
  });

  it('projects momentum monotonically and rubberbands within dimension bounds', () => {
    expect(projectMomentum(0)).toBe(0);
    expect(projectMomentum(800)).toBeGreaterThan(projectMomentum(200));
    expect(rubberband(100, 180)).toBeGreaterThan(0);
    expect(rubberband(100, 180)).toBeLessThan(100);
  });
});
