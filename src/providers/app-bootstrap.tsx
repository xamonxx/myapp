import { useEffect, type PropsWithChildren } from 'react';

import { useRepository } from '@/database/use-repository';
import { hasPin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';

export function AppBootstrap({ children }: PropsWithChildren) {
  const repository = useRepository();
  const setInitialized = useAppStore((state) => state.setInitialized);
  const setOnboardingComplete = useAppStore((state) => state.setOnboardingComplete);
  const setLocked = useAppStore((state) => state.setLocked);
  const setHideAmounts = useAppStore((state) => state.setHideAmounts);

  useEffect(() => {
    let active = true;
    Promise.all([repository.getSetting('onboarding_complete'), repository.getSetting('hide_amounts'), hasPin()])
      .then(([onboarding, hideAmounts, pinEnabled]) => {
        if (!active) return;
        setOnboardingComplete(onboarding === 'true');
        setLocked(pinEnabled);
        setHideAmounts(hideAmounts === 'true');
        setInitialized(true);
      })
      .catch(() => setInitialized(true));
    return () => {
      active = false;
    };
  }, [repository, setHideAmounts, setInitialized, setLocked, setOnboardingComplete]);

  return children;
}
