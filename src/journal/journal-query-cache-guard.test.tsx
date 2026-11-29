import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState, Pressable, Text, type AppStateStatus } from 'react-native';

import {
  BiometricAuthProvider,
  useBiometricAuth,
  type AuthStatus,
} from '@/auth/biometric-auth-provider';
import type { JournalRepository } from '@/database/journal-repository';
import { JournalRepositoryProvider } from '@/database/journal-repository-context';
import { createTestQueryClient } from '@/database/query-client';
import type { JournalEntry } from '@/domain/journal/journal-entry';
import { JournalEntriesStatus } from '@/hooks/journal-entries-status';
import { useJournalEntries } from '@/hooks/use-journal-entries';
import { JournalQueryCacheGuard } from '@/journal/journal-query-cache-guard';
import { journalKeys } from '@/journal/journal-query-keys';

const mockGetBiometricCapability = jest.fn<() => Promise<
  | { status: 'available' }
  | { status: 'unavailable'; reason: 'no_hardware' | 'not_enrolled' }
>>();
const mockAuthenticateWithBiometrics = jest.fn<() => Promise<
  | { type: 'success' }
  | { type: 'cancelled' }
  | { type: 'failed' }
  | { type: 'unavailable' }
  | { type: 'error'; message: string }
>>();

jest.mock('@/auth/biometric-auth', () => ({
  getBiometricCapability: () => mockGetBiometricCapability(),
  authenticateWithBiometrics: () => mockAuthenticateWithBiometrics(),
}));

type AppStateListener = (state: AppStateStatus) => void;

let appStateListener: AppStateListener | null = null;

jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
  appStateListener = listener as AppStateListener;
  return { remove: jest.fn() };
});

const sampleEntry: JournalEntry = {
  id: 'entry-1',
  content: 'Secret reflection.',
  mood: 'good',
  createdAt: '2024-06-15T12:00:00.000Z',
  updatedAt: '2024-06-15T12:00:00.000Z',
};

function AuthProbe({ onStatus }: { onStatus?: (status: AuthStatus) => void }) {
  const { status, unlock } = useBiometricAuth();

  useEffect(() => {
    onStatus?.(status);
  }, [onStatus, status]);

  return (
    <>
      <Text testID="status">{status}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Unlock" onPress={() => void unlock()}>
        <Text>Unlock</Text>
      </Pressable>
    </>
  );
}

function EntriesProbe() {
  const { entries, status } = useJournalEntries();

  return (
    <>
      <Text testID="entries-status">{status}</Text>
      <Text testID="entries-count">{entries.length}</Text>
      <Text testID="entries-content">{entries[0]?.content ?? ''}</Text>
    </>
  );
}

function createMockRepository(
  findAllImpl?: JournalRepository['findAll'],
): JournalRepository {
  return {
    create: jest.fn(async () => sampleEntry) as JournalRepository['create'],
    findById: jest.fn(async () => sampleEntry) as JournalRepository['findById'],
    findAll: (findAllImpl ??
      jest.fn(async () => [sampleEntry])) as JournalRepository['findAll'],
    update: jest.fn(async () => sampleEntry) as JournalRepository['update'],
    delete: jest.fn(async () => true) as JournalRepository['delete'],
  };
}

async function renderHarness(repository: JournalRepository = createMockRepository()) {
  const queryClient = createTestQueryClient();

  function Tree({ includeEntries = false }: { includeEntries?: boolean }) {
    return (
      <JournalRepositoryProvider repository={repository}>
        <QueryClientProvider client={queryClient}>
          <BiometricAuthProvider>
            <JournalQueryCacheGuard />
            <AuthProbe />
            {includeEntries ? <EntriesProbe /> : null}
          </BiometricAuthProvider>
        </QueryClientProvider>
      </JournalRepositoryProvider>
    );
  }

  const view = await render(<Tree />);

  return {
    queryClient,
    repository,
    setIncludeEntries: async (includeEntries: boolean) => {
      await view.rerender(<Tree includeEntries={includeEntries} />);
    },
  };
}

async function waitUntilLocked() {
  await waitFor(() => {
    expect(screen.getByTestId('status').props.children).toBe('locked');
  });
}

async function unlockApp() {
  mockAuthenticateWithBiometrics.mockResolvedValue({ type: 'success' });
  await fireEvent.press(screen.getByLabelText('Unlock'));
  await waitFor(() => {
    expect(screen.getByTestId('status').props.children).toBe('unlocked');
  });
}

async function lockApp() {
  await act(async () => {
    appStateListener?.('background');
  });
  expect(screen.getByTestId('status').props.children).toBe('locked');
}

describe('JournalQueryCacheGuard', () => {
  beforeEach(() => {
    mockGetBiometricCapability.mockReset();
    mockAuthenticateWithBiometrics.mockReset();
    appStateListener = null;
    mockGetBiometricCapability.mockResolvedValue({ status: 'available' });
  });

  it('removes cached journal entries when the application locks', async () => {
    const { queryClient } = await renderHarness();

    await waitUntilLocked();
    await unlockApp();

    queryClient.setQueryData(journalKeys.entries(), [sampleEntry]);
    queryClient.setQueryData(journalKeys.entry('entry-1'), sampleEntry);

    expect(queryClient.getQueryData(journalKeys.entries())).toEqual([sampleEntry]);
    expect(queryClient.getQueryData(journalKeys.entry('entry-1'))).toEqual(sampleEntry);

    await lockApp();

    await waitFor(() => {
      expect(queryClient.getQueryData(journalKeys.entries())).toBeUndefined();
      expect(queryClient.getQueryData(journalKeys.entry('entry-1'))).toBeUndefined();
    });
  });

  it('cancels outstanding journal queries so they do not populate the cache', async () => {
    let resolveFindAll: ((entries: JournalEntry[]) => void) | undefined;
    const findAll = jest.fn(
      () =>
        new Promise<JournalEntry[]>((resolve) => {
          resolveFindAll = resolve;
        }),
    ) as JournalRepository['findAll'];
    const { queryClient, setIncludeEntries } = await renderHarness(
      createMockRepository(findAll),
    );

    await waitUntilLocked();
    await unlockApp();

    await setIncludeEntries(true);

    await waitFor(() => {
      expect(findAll).toHaveBeenCalled();
    });

    await lockApp();
    await setIncludeEntries(false);

    await act(async () => {
      resolveFindAll?.([sampleEntry]);
    });

    expect(queryClient.getQueryData(journalKeys.entries())).toBeUndefined();
  });

  it('strips in-flight cache writes while locked', async () => {
    const { queryClient } = await renderHarness();

    await waitUntilLocked();
    await unlockApp();
    await lockApp();

    await act(async () => {
      queryClient.setQueryData(journalKeys.entries(), [sampleEntry]);
      queryClient.setQueryData(journalKeys.entry('entry-1'), sampleEntry);
    });

    await waitFor(() => {
      expect(queryClient.getQueryData(journalKeys.entries())).toBeUndefined();
      expect(queryClient.getQueryData(journalKeys.entry('entry-1'))).toBeUndefined();
    });
  });

  it('fetches journal entries again after successful authentication', async () => {
    const findAll = jest.fn(async () => [sampleEntry]) as JournalRepository['findAll'];
    const { queryClient, setIncludeEntries } = await renderHarness(
      createMockRepository(findAll),
    );

    await waitUntilLocked();
    await unlockApp();

    await setIncludeEntries(true);
    await waitFor(() => {
      expect(screen.getByTestId('entries-status').props.children).toBe(JournalEntriesStatus.Ready);
      expect(screen.getByTestId('entries-content').props.children).toBe(sampleEntry.content);
    });
    expect(findAll).toHaveBeenCalledTimes(1);

    await setIncludeEntries(false);
    await lockApp();
    await waitFor(() => {
      expect(queryClient.getQueryData(journalKeys.entries())).toBeUndefined();
    });

    await unlockApp();
    await setIncludeEntries(true);

    await waitFor(() => {
      expect(screen.getByTestId('entries-status').props.children).toBe(JournalEntriesStatus.Ready);
      expect(screen.getByTestId('entries-content').props.children).toBe(sampleEntry.content);
    });
    expect(findAll).toHaveBeenCalledTimes(2);
  });

  it('clears and refetches correctly across repeated lock/unlock cycles', async () => {
    const findAll = jest.fn(async () => [sampleEntry]) as JournalRepository['findAll'];
    const { queryClient, setIncludeEntries } = await renderHarness(
      createMockRepository(findAll),
    );

    await waitUntilLocked();

    for (let cycle = 1; cycle <= 2; cycle += 1) {
      await unlockApp();
      await setIncludeEntries(true);

      await waitFor(() => {
        expect(screen.getByTestId('entries-status').props.children).toBe(JournalEntriesStatus.Ready);
        expect(screen.getByTestId('entries-count').props.children).toBe(1);
      });
      expect(findAll).toHaveBeenCalledTimes(cycle);

      await setIncludeEntries(false);
      await lockApp();
      await waitFor(() => {
        expect(queryClient.getQueryData(journalKeys.entries())).toBeUndefined();
      });
    }
  });
});
