import type { QueryClient } from '@tanstack/react-query';

import { journalKeys } from '@/journal/journal-query-keys';

export async function clearJournalQueryCache(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries({ queryKey: journalKeys.all });
  queryClient.removeQueries({ queryKey: journalKeys.all });
}
