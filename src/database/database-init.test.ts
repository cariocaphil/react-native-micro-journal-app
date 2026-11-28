import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGetExistingDatabaseKey = jest.fn<() => Promise<string | null>>();
const mockGetOrCreateDatabaseKey = jest.fn<() => Promise<string>>();
const mockJournalDatabaseFileExists = jest.fn<() => boolean>();
const mockOpenJournalDatabase = jest.fn<
  (...args: unknown[]) => Promise<{ getFirstAsync: jest.Mock; closeAsync: jest.Mock }>
>();
const mockCloseDatabaseQuietly = jest.fn<(db: unknown) => Promise<void>>();

jest.mock('./database-encryption-key', () => ({
  getExistingDatabaseKey: () => mockGetExistingDatabaseKey(),
  getOrCreateDatabaseKey: () => mockGetOrCreateDatabaseKey(),
}));

jest.mock('./database-files', () => ({
  journalDatabaseFileExists: () => mockJournalDatabaseFileExists(),
}));

jest.mock('./database', () => ({
  DEFAULT_DATABASE_NAME: 'micro-journal.db',
  openJournalDatabase: (...args: unknown[]) => mockOpenJournalDatabase(...args),
  closeDatabaseQuietly: (db: unknown) => mockCloseDatabaseQuietly(db),
}));

import { initializeJournalDatabase } from './database-init';
import { DatabaseInitErrorCode } from './database-init-error';

function mockDb(readable = true) {
  return {
    getFirstAsync: jest.fn(async () => {
      if (!readable) {
        throw new Error('file is encrypted or is not a database');
      }
      return { ok: 1 };
    }),
    closeAsync: jest.fn(async () => undefined),
  };
}

describe('initializeJournalDatabase', () => {
  beforeEach(() => {
    mockGetExistingDatabaseKey.mockReset();
    mockGetOrCreateDatabaseKey.mockReset();
    mockJournalDatabaseFileExists.mockReset();
    mockOpenJournalDatabase.mockReset();
    mockCloseDatabaseQuietly.mockReset();
    mockCloseDatabaseQuietly.mockResolvedValue(undefined);
  });

  it('creates a fresh encrypted database when no file exists', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(false);
    mockGetOrCreateDatabaseKey.mockResolvedValue('a'.repeat(64));

    const created = mockDb(true);
    const probeFails = mockDb(false);
    const reopened = mockDb(true);

    mockOpenJournalDatabase
      .mockResolvedValueOnce(created)
      .mockResolvedValueOnce(probeFails)
      .mockResolvedValueOnce(reopened);

    await expect(initializeJournalDatabase()).resolves.toBe(reopened);
    expect(mockGetOrCreateDatabaseKey).toHaveBeenCalled();
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
  });

  it('fails closed when an existing database is plaintext-readable', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase.mockResolvedValue(mockDb(true));

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.PlaintextUnsupported,
    });
    expect(mockGetOrCreateDatabaseKey).not.toHaveBeenCalled();
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
  });

  it('does not mint a key when an encrypted database exists without a stored key', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase.mockRejectedValue(new Error('file is encrypted or is not a database'));
    mockGetExistingDatabaseKey.mockResolvedValue(null);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.MissingKey,
    });
    expect(mockGetOrCreateDatabaseKey).not.toHaveBeenCalled();
  });

  it('unlocks an existing encrypted database with the stored key', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase
      .mockRejectedValueOnce(new Error('file is encrypted or is not a database'))
      .mockResolvedValueOnce(mockDb(true));
    mockGetExistingDatabaseKey.mockResolvedValue('b'.repeat(64));

    const db = await initializeJournalDatabase();
    expect(db).toBeTruthy();
    expect(mockOpenJournalDatabase).toHaveBeenLastCalledWith(
      'micro-journal.db',
      expect.objectContaining({ encryptionKeyHex: 'b'.repeat(64) }),
      undefined,
    );
  });
});
