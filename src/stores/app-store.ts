import { create } from 'zustand';

import type { ThemeMode } from '@/theme/palette';

type AppState = {
  initialized: boolean;
  onboardingComplete: boolean;
  locked: boolean;
  pinEnabled: boolean;
  hideAmounts: boolean;
  privacySaving: boolean;
  themeMode: ThemeMode;
  revision: number;
  setInitialized: (value: boolean) => void;
  setOnboardingComplete: (value: boolean) => void;
  setLocked: (value: boolean) => void;
  setHideAmounts: (value: boolean) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleAmounts: () => void;
  refresh: () => void;
};

export const useAppStore = create<AppState>((set) => ({
  initialized: false,
  onboardingComplete: false,
  locked: false,
  pinEnabled: false,
  hideAmounts: false,
  privacySaving: false,
  themeMode: 'dark',
  revision: 0,
  setInitialized: (initialized) => set({ initialized }),
  setOnboardingComplete: (onboardingComplete) => set({ onboardingComplete }),
  setLocked: (locked) => set({ locked }),
  setHideAmounts: (hideAmounts) => set({ hideAmounts }),
  setThemeMode: (themeMode) => set({ themeMode }),
  toggleAmounts: () => set((state) => ({ hideAmounts: !state.hideAmounts })),
  refresh: () => set((state) => ({ revision: state.revision + 1 })),
}));
