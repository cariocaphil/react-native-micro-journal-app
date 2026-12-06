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
        await save(toWrite);
      }
    } finally {
      writing = false;
      if (pending !== null) {
        void drain();
      }
    }
  }

  return {
    enqueue(preference: AppearancePreference): void {
      pending = preference;
      void drain();
    },
  };
}
