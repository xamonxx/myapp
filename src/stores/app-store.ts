import { create } from 'zustand';

type AppState = {
  initialized: boolean;
  onboardingComplete: boolean;
  locked: boolean;
  hideAmounts: boolean;
  privacySaving: boolean;
  revision: number;
  setInitialized: (value: boolean) => void;
  setOnboardingComplete: (value: boolean) => void;
  setLocked: (value: boolean) => void;
  setHideAmounts: (value: boolean) => void;
  toggleAmounts: () => void;
  refresh: () => void;
};

export const useAppStore = create<AppState>((set) => ({
  initialized: false,
  onboardingComplete: false,
  locked: false,
  hideAmounts: false,
  privacySaving: false,
  revision: 0,
  setInitialized: (initialized) => set({ initialized }),
  setOnboardingComplete: (onboardingComplete) => set({ onboardingComplete }),
  setLocked: (locked) => set({ locked }),
  setHideAmounts: (hideAmounts) => set({ hideAmounts }),
  toggleAmounts: () => set((state) => ({ hideAmounts: !state.hideAmounts })),
  refresh: () => set((state) => ({ revision: state.revision + 1 })),
}));
