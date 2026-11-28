import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { JournalDatabaseErrorScreen } from '@/components/journal-database-error-screen';

const mockRetry = jest.fn();

jest.mock('@/database/journal-repository-context', () => {
  const { DatabaseInitError, DatabaseInitErrorCode } =
    require('@/database/database-init-error') as typeof import('@/database/database-init-error');

  return {
    useJournalRepositoryStatus: () => ({
      status: 'error',
      repository: null,
      error: new DatabaseInitError(
        DatabaseInitErrorCode.MissingKey,
        'Stored database encryption key is missing or has an invalid format',
      ),
      retry: mockRetry,
    }),
  };
});

describe('JournalDatabaseErrorScreen', () => {
  it('renders a mapped recovery message and invokes retry', async () => {
    await render(<JournalDatabaseErrorScreen />);

    expect(screen.getByRole('header', { name: 'Unable to open journal' })).toBeTruthy();
    expect(
      screen.getByText(
        'The journal encryption key is missing, so your encrypted journal cannot be unlocked. Your data has not been deleted.',
      ),
    ).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRetry).toHaveBeenCalled();
  });
});
