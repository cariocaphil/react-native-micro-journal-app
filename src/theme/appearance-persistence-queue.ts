import type { AppearancePreference } from '@/theme/appearance-preference';

/**
 * Serializes preference writes so rapid changes always leave the latest
 * value on disk (when saves succeed). Callers supply the save function.
 */
export function createAppearancePersistenceQueue(
  save: (preference: AppearancePreference) => Promise<boolean>,
) {
  let pending: AppearancePreference | null = null;
  let writing = false;

  async function drain(): Promise<void> {
    if (writing) {
      return;
    }

    writing = true;
    try {
      while (pending !== null) {
        const toWrite = pending;
        pending = null;
        try {
          await save(toWrite);
        } catch {
          // Keep draining newer values; callers treat save failures as non-fatal.
        }
      }
    } finally {
      writing = false;
    }
  }

  return {
    enqueue(preference: AppearancePreference): void {
      pending = preference;
      void drain();
    },
  };
}
