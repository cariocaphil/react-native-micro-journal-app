import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { JournalDatabaseErrorScreen } from '@/components/journal-database-error-screen';
import {
  DatabaseInitError,
  DatabaseInitErrorCode,
  type DatabaseInitErrorCode as DatabaseInitErrorCodeType,
} from '@/database/database-init-error';

const mockRetry = jest.fn();
let mockError: Error | null = null;

jest.mock('@/database/journal-repository-context', () => ({
  useJournalRepositoryStatus: () => ({
    status: 'error',
    repository: null,
    error: mockError,
    retry: mockRetry,
  }),
}));

function setInitError(code: DatabaseInitErrorCodeType, message: string) {
  mockError = new DatabaseInitError(code, message);
}

describe('JournalDatabaseErrorScreen', () => {
  beforeEach(() => {
    mockRetry.mockClear();
    mockError = null;
  });

  it.each([
    [
      DatabaseInitErrorCode.KeyStoreFailed,
      'The secure key store could not be accessed. Please try again.',
    ],
    [
      DatabaseInitErrorCode.OpenFailed,
      'The journal database could not be opened. Please try again.',
    ],
    [
      DatabaseInitErrorCode.UnlockFailed,
      'The encrypted journal could not be unlocked. Your data has not been deleted.',
    ],
  ] as const)('shows Retry for retryable %s and invokes callback', async (code, message) => {
    setInitError(code, message);
    await render(<JournalDatabaseErrorScreen />);

    expect(screen.getByRole('header', { name: 'Unable to open journal' })).toBeTruthy();
    expect(screen.getByText(message)).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      DatabaseInitErrorCode.MissingKey,
      'The journal encryption key is missing, so your encrypted journal cannot be unlocked. Your data has not been deleted.',
    ],
    [
      DatabaseInitErrorCode.PlaintextUnsupported,
      'An unencrypted journal database was found on this device. It was left unchanged. To continue, remove the old app data or reinstall the development build — either action may permanently delete locally stored journal entries.',
    ],
    [
      DatabaseInitErrorCode.SqlcipherUnavailable,
      'This app build does not include database encryption support. Install a development build that includes encryption support.',
    ],
  ] as const)('hides Retry for non-retryable %s', async (code, message) => {
    setInitError(code, message);
    await render(<JournalDatabaseErrorScreen />);

    expect(screen.getByRole('header', { name: 'Unable to open journal' })).toBeTruthy();
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(mockRetry).not.toHaveBeenCalled();
  });

  it('shows Retry for unknown errors using the generic open message', async () => {
    mockError = new Error('unexpected');
    await render(<JournalDatabaseErrorScreen />);

    expect(
      screen.getByText('The journal database could not be opened. Please try again.'),
    ).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });
});
