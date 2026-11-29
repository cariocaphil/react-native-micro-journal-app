import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useBiometricAuth } from '@/auth/biometric-auth-provider';
import { clearJournalQueryCache } from '@/journal/clear-journal-query-cache';
import { journalKeys } from '@/journal/journal-query-keys';

function isJournalQueryKey(queryKey: readonly unknown[]): boolean {
  return queryKey[0] === journalKeys.all[0];
}

/**
 * Clears journal TanStack Query cache when biometric auth gates the UI, and
 * strips any late writes that arrive while locked.
 */
export function JournalQueryCacheGuard() {
  const { status } = useBiometricAuth();
  const queryClient = useQueryClient();
  const journalCacheAllowedRef = useRef(status === 'unlocked');

  useEffect(() => {
    const gated = status !== 'unlocked';
    journalCacheAllowedRef.current = !gated;

    if (!gated) {
      return;
    }

    void clearJournalQueryCache(queryClient);

    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (journalCacheAllowedRef.current) {
        return;
      }

      if (event.type !== 'added' && event.type !== 'updated') {
        return;
      }

      if (!isJournalQueryKey(event.query.queryKey)) {
        return;
      }

      if (event.query.state.data === undefined) {
        return;
      }

      queryClient.removeQueries({ queryKey: journalKeys.all });
    });

    return () => {
      unsubscribe();
    };
  }, [status, queryClient]);

  return null;
}
