import { useEffect, useState, type PropsWithChildren } from 'react';

import { StartupErrorScreen } from '@/components/startup-error-screen';

import { useRepository } from '@/database/use-repository';
import { hasPin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';

/**
 * Batas tunggu tiap langkah startup.
 *
 * Sebuah panggilan native yang tidak pernah settle — SQLite yang menunggu kunci
 * database, atau Keystore yang menggantung — bukan resolve dan bukan reject.
 * Tanpa batas ini `Promise.all` di bawah diam selamanya, `initialized` tidak
 * pernah menjadi true, dan aplikasi berhenti di layar "Menyiapkan Arus…" tanpa
 * satu pun petunjuk. Galat yang terlihat dan bisa dicoba ulang jauh lebih
 * berguna daripada layar yang membeku.
 */
const STEP_TIMEOUT_MS = 10_000;

function withTimeout<T>(work: Promise<T>, label: string, timers: ReturnType<typeof setTimeout>[]) {
  return Promise.race([
    work,
    new Promise<never>((_resolve, reject) => {
      timers.push(setTimeout(
        () => reject(new Error(`${label} tidak merespons dalam ${STEP_TIMEOUT_MS / 1000} detik.`)),
        STEP_TIMEOUT_MS,
      ));
    }),
  ]);
}

export function AppBootstrap({ children }: PropsWithChildren) {
  const repository = useRepository();
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    Promise.all([
      withTimeout(repository.getSetting('onboarding_complete'), 'Database lokal', timers),
      withTimeout(repository.getSetting('hide_amounts'), 'Database lokal', timers),
      withTimeout(hasPin(), 'Penyimpanan aman perangkat', timers),
    ])
      .then(([onboarding, hideAmounts, pinEnabled]) => {
        if (!active) return;
        // Existing PIN data must never route through first-run setup after a read failure.
        useAppStore.setState({
          initialized: true,
          onboardingComplete: onboarding === 'true' || pinEnabled,
          locked: pinEnabled,
          hideAmounts: hideAmounts === 'true',
        });
      })
      .catch((caught: unknown) => {
        if (!active) return;
        useAppStore.setState({ initialized: false, locked: true });
        setError(caught instanceof Error ? caught : new Error('Pengaturan lokal belum dapat dibaca.'));
      })
      .finally(() => timers.forEach(clearTimeout));
    return () => {
      active = false;
      timers.forEach(clearTimeout);
    };
  }, [attempt, repository]);

  if (error) return <StartupErrorScreen context="startup" error={error} onRetry={() => {
    useAppStore.getState().setInitialized(false);
    setError(null);
    setAttempt((value) => value + 1);
  }} />;

  return children;
}
