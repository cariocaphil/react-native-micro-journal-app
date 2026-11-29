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
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';

const ENCRYPTION_REJECTION = new Error('file is encrypted or is not a database');
const PROBE_SQL = 'SELECT count(*) AS n FROM sqlite_master';

type MockDb = {
  getFirstAsync: jest.Mock;
  closeAsync: jest.Mock;
};

function mockDb(options: {
  readable?: boolean;
  queryError?: Error;
} = {}): MockDb {
  const { readable = true, queryError } = options;
  return {
    getFirstAsync: jest.fn(async () => {
      if (queryError != null) {
        throw queryError;
      }
      if (!readable) {
        throw ENCRYPTION_REJECTION;
      }
      return { n: 1 };
    }),
    closeAsync: jest.fn(async () => undefined),
  };
}

function expectUnkeyedProbeOptions(callArgs: unknown[]) {
  expect(callArgs[0]).toBe('micro-journal.db');
  expect(callArgs[1]).toEqual(
    expect.objectContaining({
      useNewConnection: true,
      skipMigrations: true,
      skipWal: true,
    }),
  );
  expect(callArgs[1]).not.toEqual(expect.objectContaining({ encryptionKeyHex: expect.anything() }));
}

/**
 * Mocked unit tests only. They do not prove on-disk SQLCipher encryption;
 * that requires a SQLCipher-enabled native development build.
 */
describe('initializeJournalDatabase', () => {
  beforeEach(() => {
    mockGetExistingDatabaseKey.mockReset();
    mockGetOrCreateDatabaseKey.mockReset();
    mockJournalDatabaseFileExists.mockReset();
    mockOpenJournalDatabase.mockReset();
    mockCloseDatabaseQuietly.mockReset();
    mockCloseDatabaseQuietly.mockResolvedValue(undefined);
  });

  it('creates a fresh encrypted database with one keyed open and an independent unkeyed probe', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(false);
    mockGetOrCreateDatabaseKey.mockResolvedValue('a'.repeat(64));

    const created = mockDb({ readable: true });
    const probeFails = mockDb({ readable: false });

    mockOpenJournalDatabase.mockResolvedValueOnce(created).mockResolvedValueOnce(probeFails);

    await expect(initializeJournalDatabase()).resolves.toBe(created);

    expect(mockGetOrCreateDatabaseKey).toHaveBeenCalled();
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
    expect(mockOpenJournalDatabase).toHaveBeenCalledTimes(2);

    expect(mockOpenJournalDatabase.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        encryptionKeyHex: 'a'.repeat(64),
        useNewConnection: true,
      }),
    );
    expect(mockOpenJournalDatabase.mock.calls[0]?.[1]).not.toEqual(
      expect.objectContaining({ skipMigrations: true }),
    );

    expectUnkeyedProbeOptions(mockOpenJournalDatabase.mock.calls[1] ?? []);
    expect(probeFails.getFirstAsync).toHaveBeenCalledWith(PROBE_SQL);

    // Keyed connection kept on success; only the probe is closed.
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledTimes(1);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probeFails);
    expect(mockCloseDatabaseQuietly).not.toHaveBeenCalledWith(created);
  });

  it('fails closed when a fresh database remains readable without a key', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(false);
    mockGetOrCreateDatabaseKey.mockResolvedValue('a'.repeat(64));

    const created = mockDb({ readable: true });
    const probeReadable = mockDb({ readable: true });

    mockOpenJournalDatabase.mockResolvedValueOnce(created).mockResolvedValueOnce(probeReadable);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.OpenFailed,
      message: expect.stringContaining('encryption was not applied'),
    });

    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probeReadable);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(created);
  });

  it('fails closed when an existing database is plaintext-readable', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const plaintext = mockDb({ readable: true });
    mockOpenJournalDatabase.mockResolvedValue(plaintext);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.PlaintextUnsupported,
    });
    expect(mockGetOrCreateDatabaseKey).not.toHaveBeenCalled();
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
    expect(plaintext.getFirstAsync).toHaveBeenCalledWith(PROBE_SQL);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(plaintext);
  });

  it('does not mint a key when an encrypted database exists without a stored key', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase.mockRejectedValue(ENCRYPTION_REJECTION);
    mockGetExistingDatabaseKey.mockResolvedValue(null);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.MissingKey,
    });
    expect(mockGetOrCreateDatabaseKey).not.toHaveBeenCalled();
  });

  it('unlocks an existing encrypted database with the stored key', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const unlocked = mockDb({ readable: true });
    mockOpenJournalDatabase
      .mockRejectedValueOnce(ENCRYPTION_REJECTION)
      .mockResolvedValueOnce(unlocked);
    mockGetExistingDatabaseKey.mockResolvedValue('b'.repeat(64));

    const db = await initializeJournalDatabase();
    expect(db).toBe(unlocked);
    expect(mockOpenJournalDatabase).toHaveBeenLastCalledWith(
      'micro-journal.db',
      expect.objectContaining({ encryptionKeyHex: 'b'.repeat(64), useNewConnection: true }),
      undefined,
    );
    expect(mockOpenJournalDatabase.mock.calls[1]?.[1]).not.toEqual(
      expect.objectContaining({ skipMigrations: true }),
    );
  });

  it('maps an incorrect encryption key to UnlockFailed', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase
      .mockRejectedValueOnce(ENCRYPTION_REJECTION)
      .mockRejectedValueOnce(new Error('file is encrypted or is not a database'));
    mockGetExistingDatabaseKey.mockResolvedValue('c'.repeat(64));

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.UnlockFailed,
    });
  });

  it('preserves SqlcipherUnavailable from an inconclusive probe', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const sqlcipherUnavailable = new DatabaseInitError(
      DatabaseInitErrorCode.SqlcipherUnavailable,
      'SQLCipher is not available in this build',
    );
    mockOpenJournalDatabase.mockRejectedValue(sqlcipherUnavailable);

    await expect(initializeJournalDatabase()).rejects.toBe(sqlcipherUnavailable);
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
  });

  it('fails closed for unexpected open failures during the unkeyed probe', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    mockOpenJournalDatabase.mockRejectedValue(new Error('disk I/O error'));

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.OpenFailed,
      message: expect.stringContaining('Could not determine'),
    });
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
  });

  it('treats unexpected query failures after a successful unkeyed open as inconclusive', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const probe = mockDb({ queryError: new Error('database disk image is malformed') });
    mockOpenJournalDatabase.mockResolvedValue(probe);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.OpenFailed,
      message: expect.stringContaining('Could not determine'),
    });
    expect(probe.getFirstAsync).toHaveBeenCalledWith(PROBE_SQL);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probe);
    expect(mockGetExistingDatabaseKey).not.toHaveBeenCalled();
  });

  it('closes the keyed connection when a fresh-create probe is inconclusive', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(false);
    mockGetOrCreateDatabaseKey.mockResolvedValue('a'.repeat(64));

    const created = mockDb({ readable: true });
    const probe = mockDb({ queryError: new Error('temporary filesystem error') });
    mockOpenJournalDatabase.mockResolvedValueOnce(created).mockResolvedValueOnce(probe);

    await expect(initializeJournalDatabase()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.OpenFailed,
    });
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probe);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(created);
  });

  it('treats a recognized rejection from getFirstAsync as unreadable for existing files', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const probe = mockDb({ readable: false });
    const unlocked = mockDb({ readable: true });
    mockOpenJournalDatabase.mockResolvedValueOnce(probe).mockResolvedValueOnce(unlocked);
    mockGetExistingDatabaseKey.mockResolvedValue('d'.repeat(64));

    await expect(initializeJournalDatabase()).resolves.toBe(unlocked);
    expect(probe.getFirstAsync).toHaveBeenCalledWith(PROBE_SQL);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probe);
  });

  it('treats native Android SQLITE_NOTADB from getFirstAsync as unreadable', async () => {
    mockJournalDatabaseFileExists.mockReturnValue(true);
    const probe = mockDb({
      queryError: new Error('Error code 26: file is not a database'),
    });
    const unlocked = mockDb({ readable: true });
    mockOpenJournalDatabase.mockResolvedValueOnce(probe).mockResolvedValueOnce(unlocked);
    mockGetExistingDatabaseKey.mockResolvedValue('e'.repeat(64));

    await expect(initializeJournalDatabase()).resolves.toBe(unlocked);
    expect(probe.getFirstAsync).toHaveBeenCalledWith(PROBE_SQL);
    expect(mockCloseDatabaseQuietly).toHaveBeenCalledWith(probe);
    expect(mockOpenJournalDatabase).toHaveBeenLastCalledWith(
      'micro-journal.db',
      expect.objectContaining({ encryptionKeyHex: 'e'.repeat(64), useNewConnection: true }),
      undefined,
    );
  });
});
