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
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';

export type InitializeJournalDatabaseOptions = {
  directory?: string;
  /** Jest / non-SQLCipher mock only. */
  skipSqlCipherAvailabilityCheck?: boolean;
};

async function openEncryptedDatabase(
  keyHex: DatabaseEncryptionKeyHex,
  options: InitializeJournalDatabaseOptions,
): Promise<SQLiteDatabase> {
  try {
    return await openJournalDatabase(
      DEFAULT_DATABASE_NAME,
      {
        encryptionKeyHex: keyHex,
        useNewConnection: true,
        skipSqlCipherAvailabilityCheck: options.skipSqlCipherAvailabilityCheck,
      },
      options.directory,
    );
  } catch (error) {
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
 * Proves the file requires a key: an unkeyed open must not read journal data.
 * Distinct from PRAGMA cipher_version (build availability only).
 */
async function assertDatabaseRequiresEncryptionKey(
  options: InitializeJournalDatabaseOptions,
): Promise<void> {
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
      await probe.getFirstAsync('SELECT 1 AS ok');
    } catch {
      return;
    }

    throw new DatabaseInitError(
      DatabaseInitErrorCode.OpenFailed,
      'Database is readable without an encryption key; encryption was not applied',
    );
  } catch (error) {
    if (error instanceof DatabaseInitError) {
      throw error;
    }
    // Opening without a key failed — file is not plaintext-readable.
  } finally {
    await closeDatabaseQuietly(probe);
  }
}

async function isPlaintextReadable(
  options: InitializeJournalDatabaseOptions,
): Promise<boolean> {
  let db: SQLiteDatabase | null = null;
  try {
    db = await openJournalDatabase(
      DEFAULT_DATABASE_NAME,
      {
        useNewConnection: true,
        skipMigrations: true,
        skipWal: true,
        skipSqlCipherAvailabilityCheck: options.skipSqlCipherAvailabilityCheck,
      },
      options.directory,
    );
    await db.getFirstAsync('SELECT 1 AS ok');
    return true;
  } catch {
    return false;
  } finally {
    await closeDatabaseQuietly(db);
  }
}

async function createFreshEncryptedDatabase(
  options: InitializeJournalDatabaseOptions,
): Promise<SQLiteDatabase> {
  const keyHex = await getOrCreateDatabaseKey();
  let db: SQLiteDatabase | null = await openEncryptedDatabase(keyHex, options);

  try {
    await closeDatabaseQuietly(db);
    db = null;
    await assertDatabaseRequiresEncryptionKey(options);
    db = await openEncryptedDatabase(keyHex, options);
    return db;
  } catch (error) {
    await closeDatabaseQuietly(db);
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
  if (!journalDatabaseFileExists(options.directory)) {
    return createFreshEncryptedDatabase(options);
  }

  if (await isPlaintextReadable(options)) {
    throw new DatabaseInitError(
      DatabaseInitErrorCode.PlaintextUnsupported,
      'An unencrypted journal database was found; refusing to open or overwrite it',
    );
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
