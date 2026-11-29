import type { SQLiteDatabase } from 'expo-sqlite';

import {
  closeDatabaseQuietly,
  DEFAULT_DATABASE_NAME,
  openJournalDatabase,
} from './database';
import {
  getExistingDatabaseKey,
  getOrCreateDatabaseKey,
  type DatabaseEncryptionKeyHex,
} from './database-encryption-key';
import { journalDatabaseFileExists } from './database-files';
import { logDatabaseInit, sanitizeErrorForLog } from './database-init-diagnostics';
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';

export type InitializeJournalDatabaseOptions = {
  directory?: string;
  /** Jest / non-SQLCipher mock only. */
  skipSqlCipherAvailabilityCheck?: boolean;
};

/** Reads catalog pages; a constant expression is not enough to prove readability. */
const UNKEYED_READABILITY_PROBE_SQL = 'SELECT count(*) AS n FROM sqlite_master';

const RECOGNIZED_DATABASE_REJECTION =
  /file is encrypted or is not a database|file is not a database/i;

type UnkeyedProbeResult =
  | { kind: 'readable' }
  | { kind: 'unreadable' }
  | { kind: 'inconclusive'; cause: unknown };

function isRecognizedDatabaseRejection(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return RECOGNIZED_DATABASE_REJECTION.test(error.message);
}

function throwInconclusiveProbeFailure(cause: unknown): never {
  if (cause instanceof DatabaseInitError) {
    throw cause;
  }
  throw new DatabaseInitError(
    DatabaseInitErrorCode.OpenFailed,
    'Could not determine whether the journal database is encrypted',
    { cause },
  );
}

async function openEncryptedDatabase(
  keyHex: DatabaseEncryptionKeyHex,
  options: InitializeJournalDatabaseOptions,
): Promise<SQLiteDatabase> {
  try {
    const db = await openJournalDatabase(
      DEFAULT_DATABASE_NAME,
      {
        encryptionKeyHex: keyHex,
        useNewConnection: true,
        skipSqlCipherAvailabilityCheck: options.skipSqlCipherAvailabilityCheck,
      },
      options.directory,
    );
    logDatabaseInit('keyed_open', { success: true });
    return db;
  } catch (error) {
    logDatabaseInit('keyed_open', {
      success: false,
      error: sanitizeErrorForLog(error),
    });
    if (error instanceof DatabaseInitError) {
      throw error;
    }
    throw new DatabaseInitError(
      DatabaseInitErrorCode.UnlockFailed,
      'Failed to unlock the encrypted journal database',
      { cause: error },
    );
  }
}

/**
 * Opens an independent unkeyed connection and attempts to read stored catalog pages.
 * Distinct from PRAGMA cipher_version (build availability only).
 */
async function probeUnkeyedReadable(
  options: InitializeJournalDatabaseOptions,
): Promise<UnkeyedProbeResult> {
  let probe: SQLiteDatabase | null = null;
  try {
    probe = await openJournalDatabase(
      DEFAULT_DATABASE_NAME,
      {
        useNewConnection: true,
        skipMigrations: true,
        skipWal: true,
        skipSqlCipherAvailabilityCheck: options.skipSqlCipherAvailabilityCheck,
      },
      options.directory,
    );

    try {
      await probe.getFirstAsync(UNKEYED_READABILITY_PROBE_SQL);
      logDatabaseInit('unkeyed_probe', { kind: 'readable' });
      return { kind: 'readable' };
    } catch (error) {
      if (isRecognizedDatabaseRejection(error)) {
        logDatabaseInit('unkeyed_probe', { kind: 'unreadable' });
        return { kind: 'unreadable' };
      }
      logDatabaseInit('unkeyed_probe', {
        kind: 'inconclusive',
        error: sanitizeErrorForLog(error),
      });
      return { kind: 'inconclusive', cause: error };
    }
  } catch (error) {
    if (isRecognizedDatabaseRejection(error)) {
      logDatabaseInit('unkeyed_probe', { kind: 'unreadable' });
      return { kind: 'unreadable' };
    }
    logDatabaseInit('unkeyed_probe', {
      kind: 'inconclusive',
      error: sanitizeErrorForLog(error),
    });
    return { kind: 'inconclusive', cause: error };
  } finally {
    await closeDatabaseQuietly(probe);
  }
}

/**
 * After a successful keyed open, proves an independent unkeyed connection cannot read pages.
 * Unkeyed unreadability alone does not prove encryption.
 */
async function assertIndependentUnkeyedAccessRejected(
  options: InitializeJournalDatabaseOptions,
): Promise<void> {
  const result = await probeUnkeyedReadable(options);
  switch (result.kind) {
    case 'unreadable':
      return;
    case 'readable':
      throw new DatabaseInitError(
        DatabaseInitErrorCode.OpenFailed,
        'Database is readable without an encryption key; encryption was not applied',
      );
    case 'inconclusive':
      throwInconclusiveProbeFailure(result.cause);
  }
}

async function createFreshEncryptedDatabase(
  options: InitializeJournalDatabaseOptions,
): Promise<SQLiteDatabase> {
  logDatabaseInit('fresh_create');
  const keyHex = await getOrCreateDatabaseKey();
  let db: SQLiteDatabase | null = await openEncryptedDatabase(keyHex, options);

  try {
    // Keyed success + independent unkeyed rejection together prove encryption.
    await assertIndependentUnkeyedAccessRejected(options);
    return db;
  } catch (error) {
    await closeDatabaseQuietly(db);
    db = null;
    throw error;
  }
}

/**
 * Opens and unlocks the journal database.
 * New installs create a fresh encrypted database. Unexpected plaintext databases fail closed.
 * Guarantees connections opened during failed attempts are closed before throwing.
 */
export async function initializeJournalDatabase(
  options: InitializeJournalDatabaseOptions = {},
): Promise<SQLiteDatabase> {
  logDatabaseInit('init_start');
  const fileExists = journalDatabaseFileExists(options.directory);
  logDatabaseInit('file_exists', { exists: fileExists });

  if (!fileExists) {
    return createFreshEncryptedDatabase(options);
  }

  logDatabaseInit('existing_file');
  const plaintextProbe = await probeUnkeyedReadable(options);
  switch (plaintextProbe.kind) {
    case 'readable':
      throw new DatabaseInitError(
        DatabaseInitErrorCode.PlaintextUnsupported,
        'An unencrypted journal database was found; refusing to open or overwrite it',
      );
    case 'inconclusive':
      throwInconclusiveProbeFailure(plaintextProbe.cause);
    case 'unreadable':
      break;
  }

  const keyHex = await getExistingDatabaseKey();
  if (keyHex == null) {
    throw new DatabaseInitError(
      DatabaseInitErrorCode.MissingKey,
      'Encrypted database exists but the encryption key is missing',
    );
  }

  return openEncryptedDatabase(keyHex, options);
}
