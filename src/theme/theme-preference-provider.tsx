import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  DEFAULT_APPEARANCE_PREFERENCE,
  type AppearancePreference,
} from '@/theme/appearance-preference';
import { createAppearancePersistenceQueue } from '@/theme/appearance-persistence-queue';
import {
  loadAppearancePreference,
  saveAppearancePreference,
} from '@/theme/appearance-storage';
import { applyAppearancePreference } from '@/theme/apply-appearance-preference';

type ThemePreferenceContextValue = {
  preference: AppearancePreference;
  isHydrated: boolean;
  setPreference: (preference: AppearancePreference) => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

type ThemePreferenceProviderProps = {
  children: ReactNode;
};

export function ThemePreferenceProvider({ children }: ThemePreferenceProviderProps) {
  const [preference, setPreferenceState] = useState<AppearancePreference>(
    DEFAULT_APPEARANCE_PREFERENCE,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const persistenceQueueRef = useRef(
    createAppearancePersistenceQueue(saveAppearancePreference),
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const loaded = await loadAppearancePreference();
        if (cancelled) {
          return;
        }

        setPreferenceState(loaded);
        applyAppearancePreference(loaded);
      } catch {
        if (cancelled) {
          return;
        }

        setPreferenceState(DEFAULT_APPEARANCE_PREFERENCE);
        applyAppearancePreference(DEFAULT_APPEARANCE_PREFERENCE);
      } finally {
        if (!cancelled) {
          setIsHydrated(true);
        }
      }
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback((next: AppearancePreference) => {
    setPreferenceState(next);
    applyAppearancePreference(next);
    persistenceQueueRef.current.enqueue(next);
  }, []);

  return (
    <ThemePreferenceContext.Provider value={{ preference, isHydrated, setPreference }}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useAppearancePreference(): ThemePreferenceContextValue {
  const value = useContext(ThemePreferenceContext);
  if (value === null) {
    throw new Error('useAppearancePreference must be used within ThemePreferenceProvider');
  }
  return value;
}
