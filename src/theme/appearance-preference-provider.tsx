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

type AppearancePreferenceContextValue = {
  preference: AppearancePreference;
  isHydrated: boolean;
  setPreference: (preference: AppearancePreference) => void;
};

const AppearancePreferenceContext = createContext<AppearancePreferenceContextValue | null>(null);

type AppearancePreferenceProviderProps = {
  children: ReactNode;
};

export function AppearancePreferenceProvider({ children }: AppearancePreferenceProviderProps) {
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
      const loaded = await loadAppearancePreference();
      if (cancelled) {
        return;
      }

      setPreferenceState(loaded);
      applyAppearancePreference(loaded);
      setIsHydrated(true);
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
    <AppearancePreferenceContext.Provider value={{ preference, isHydrated, setPreference }}>
      {children}
    </AppearancePreferenceContext.Provider>
  );
}

export function useAppearancePreference(): AppearancePreferenceContextValue {
  const value = useContext(AppearancePreferenceContext);
  if (value === null) {
    throw new Error('useAppearancePreference must be used within AppearancePreferenceProvider');
  }
  return value;
}
