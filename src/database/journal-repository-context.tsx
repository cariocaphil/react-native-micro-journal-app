import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { initializeJournalDatabase } from '@/database/database-init';
import { logDatabaseInit, sanitizeErrorForLog } from '@/database/database-init-diagnostics';
import { toDatabaseInitError } from '@/database/database-init-error';
import {
  createJournalRepository,
  type JournalRepository,
} from '@/database/journal-repository';
import { JournalRepositoryStatus } from '@/database/journal-repository-status';

type JournalRepositoryContextValue = {
  status: JournalRepositoryStatus;
  repository: JournalRepository | null;
  error: Error | null;
  retry: () => void;
};

const JournalRepositoryContext = createContext<JournalRepositoryContextValue | null>(null);

type JournalRepositoryProviderProps = {
  children: ReactNode;
  /** Inject a repository for tests; skips opening SQLite and starts as ready. */
  repository?: JournalRepository;
};

type AsyncRepositoryState = {
  status: JournalRepositoryStatus;
  repository: JournalRepository | null;
  error: Error | null;
};

const loadingState: AsyncRepositoryState = {
  status: JournalRepositoryStatus.Loading,
  repository: null,
  error: null,
};

/** Shared across Strict Mode remounts so we never open the default DB concurrently. */
let defaultRepositoryPromise: Promise<JournalRepository> | null = null;

function getDefaultJournalRepository(): Promise<JournalRepository> {
  if (!defaultRepositoryPromise) {
    defaultRepositoryPromise = initializeJournalDatabase()
      .then((db) => createJournalRepository(db))
      .catch((error: unknown) => {
        defaultRepositoryPromise = null;
        throw error;
      });
  }
  return defaultRepositoryPromise;
}

/** Test-only: clear the singleton so a subsequent mount re-initializes. */
export function resetDefaultJournalRepositoryPromiseForTests(): void {
  defaultRepositoryPromise = null;
}

export function JournalRepositoryProvider({
  children,
  repository: injectedRepository,
}: JournalRepositoryProviderProps) {
  const [asyncState, setAsyncState] = useState<AsyncRepositoryState>(loadingState);
  const [retryCount, setRetryCount] = useState(0);

  const retry = useCallback(() => {
    if (injectedRepository) {
      return;
    }
    defaultRepositoryPromise = null;
    setAsyncState(loadingState);
    setRetryCount((count) => count + 1);
  }, [injectedRepository]);

  useEffect(() => {
    if (injectedRepository) {
      return;
    }

    let cancelled = false;

    async function initialize() {
      try {
        const repository = await getDefaultJournalRepository();
        if (cancelled) {
          return;
        }
        setAsyncState({
          status: JournalRepositoryStatus.Ready,
          repository,
          error: null,
        });
      } catch (cause) {
        if (cancelled) {
          return;
        }
        const initError = toDatabaseInitError(cause);
        logDatabaseInit('init_failed', {
          code: initError.code,
          error: sanitizeErrorForLog(initError),
        });
        setAsyncState({
          status: JournalRepositoryStatus.Error,
          repository: null,
          error: initError,
        });
      }
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [injectedRepository, retryCount]);

  const value: JournalRepositoryContextValue = injectedRepository
    ? {
        status: JournalRepositoryStatus.Ready,
        repository: injectedRepository,
        error: null,
        retry: () => undefined,
      }
    : { ...asyncState, retry };

  return (
    <JournalRepositoryContext.Provider value={value}>{children}</JournalRepositoryContext.Provider>
  );
}

export function useJournalRepositoryStatus(): JournalRepositoryContextValue {
  const context = useContext(JournalRepositoryContext);
  if (!context) {
    throw new Error('useJournalRepositoryStatus must be used within a JournalRepositoryProvider');
  }
  return context;
}

/**
 * Returns the journal repository when ready, or null while loading/error.
 * Throws only when used outside JournalRepositoryProvider.
 */
export function useJournalRepository(): JournalRepository | null {
  const context = useContext(JournalRepositoryContext);
  if (!context) {
    throw new Error('useJournalRepository must be used within a JournalRepositoryProvider');
  }
  return context.repository;
}

/**
 * Returns a non-null journal repository for screens mounted after initialization.
 * Throws when used outside JournalRepositoryProvider, or if the repository is not ready
 * (which should not happen when the root layout gates on status === 'ready').
 */
export function useReadyJournalRepository(): JournalRepository {
  const context = useContext(JournalRepositoryContext);
  if (!context) {
    throw new Error('useReadyJournalRepository must be used within a JournalRepositoryProvider');
  }
  if (!context.repository) {
    throw new Error(
      'Journal repository is not ready. Mount screens only after JournalRepositoryProvider reports ready.',
    );
  }
  return context.repository;
}
