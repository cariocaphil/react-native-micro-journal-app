import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useReadyJournalRepository } from '@/database/journal-repository-context';
import { normalizeEntryId } from '@/hooks/normalize-entry-id';
import i18n from '@/i18n';
import { journalKeys } from '@/journal/journal-query-keys';

export const DELETE_ENTRY_ERROR_MESSAGE = i18n.t('journal.errors.deleteEntry');

export type UseJournalEntryDeleteResult = {
  deleteError: string | null;
  isDeleting: boolean;
  requestDelete: () => void;
};

function leaveDetailScreen() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

export function useJournalEntryDelete(
  rawId: string | string[] | undefined,
): UseJournalEntryDeleteResult {
  const repository = useReadyJournalRepository();
  const queryClient = useQueryClient();
  const id = normalizeEntryId(rawId);

  const [deleteError, setDeleteError] = useState<string | null>(null);

  const operationIdRef = useRef(0);
  const isDeletingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const operationId = ++operationIdRef.current;

    return () => {
      mountedRef.current = false;
      if (operationIdRef.current === operationId) {
        operationIdRef.current += 1;
      }
    };
  }, [id]);

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (entryId: string) => repository.delete(entryId),
  });

  const performDelete = useCallback(async () => {
    if (!id || isDeletingRef.current) {
      return;
    }

    isDeletingRef.current = true;
    setDeleteError(null);

    const operationId = operationIdRef.current;
    const deletingId = id;

    try {
      await mutateAsync(deletingId);
      if (!mountedRef.current || operationId !== operationIdRef.current) {
        return;
      }

      void queryClient.invalidateQueries({ queryKey: journalKeys.entries() });
      leaveDetailScreen();
      queueMicrotask(() => {
        queryClient.removeQueries({ queryKey: journalKeys.entry(deletingId) });
      });
    } catch {
      if (!mountedRef.current || operationId !== operationIdRef.current) {
        return;
      }
      setDeleteError(DELETE_ENTRY_ERROR_MESSAGE);
      isDeletingRef.current = false;
    }
  }, [id, mutateAsync, queryClient]);

  const requestDelete = useCallback(() => {
    if (!id || isDeletingRef.current) {
      return;
    }

    Alert.alert(i18n.t('journal.delete.confirmTitle'), i18n.t('journal.delete.confirmMessage'), [
      { text: i18n.t('common.cancel'), style: 'cancel' },
      {
        text: i18n.t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void performDelete();
        },
      },
    ]);
  }, [id, performDelete]);

  return {
    deleteError,
    isDeleting: isPending,
    requestDelete,
  };
}
