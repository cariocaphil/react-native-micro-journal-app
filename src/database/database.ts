import * as SQLite from 'expo-sqlite';

import {
  assertValidDatabaseEncryptionKeyHex,
  toSqlCipherKeyLiteral,
  type DatabaseEncryptionKeyHex,
} from './database-encryption-key';
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';
import { applyMigrations } from './migrations';

export const DEFAULT_DATABASE_NAME = 'micro-journal.db';

export type OpenJournalDatabaseOptions = SQLite.SQLiteOpenOptions & {
  /**
   * When set, applies SQLCipher `PRAGMA key` immediately after open and before any other work.
   * Hex must already be validated.
   */
  encryptionKeyHex?: DatabaseEncryptionKeyHex;
  /** Skip schema migrations (used by unkeyed encryption/readability probes). */
  skipMigrations?: boolean;
  /** Skip enabling WAL (used by unkeyed encryption/readability probes). */
  skipWal?: boolean;
  /** Skip SQLCipher availability check (tests only). */
  skipSqlCipherAvailabilityCheck?: boolean;
};

async function requireSqlCipher(db: SQLite.SQLiteDatabase): Promise<void> {
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (cipher == null || cipher.cipher_version == null || cipher.cipher_version.length === 0) {
    throw new DatabaseInitError(
      DatabaseInitErrorCode.SqlcipherUnavailable,
      'SQLCipher is not available in this build. Set useSQLCipher in the expo-sqlite config plugin and rebuild with a development build.',
    );
  }
}

/**
 * Applies a validated encryption key. Does not log the key-bearing SQL.
 */
export async function applyDatabaseEncryptionKey(
  db: SQLite.SQLiteDatabase,
  keyHex: DatabaseEncryptionKeyHex,
): Promise<void> {
  const validated = assertValidDatabaseEncryptionKeyHex(keyHex);
  // Key material must never be logged.
  await db.execAsync(`PRAGMA key = ${toSqlCipherKeyLiteral(validated)}`);
}

/**
 * Opens a journal SQLite database. When {@link OpenJournalDatabaseOptions.encryptionKeyHex}
 * is provided, unlocks with SQLCipher immediately after open.
 */
export async function openJournalDatabase(
  databaseName: string = DEFAULT_DATABASE_NAME,
  options?: OpenJournalDatabaseOptions,
  directory?: string,
): Promise<SQLite.SQLiteDatabase> {
  const {
    encryptionKeyHex,
    skipMigrations = false,
    skipWal = false,
    skipSqlCipherAvailabilityCheck = false,
    ...sqliteOptions
  } = options ?? {};

  const db = await SQLite.openDatabaseAsync(databaseName, sqliteOptions, directory);

  try {
    if (!skipSqlCipherAvailabilityCheck) {
      await requireSqlCipher(db);
    }

    if (encryptionKeyHex != null) {
      await applyDatabaseEncryptionKey(db, encryptionKeyHex);
    }

    if (!skipWal) {
      await db.execAsync('PRAGMA journal_mode = WAL');
    }

    if (!skipMigrations) {
      await applyMigrations(db);
    }

    return db;
  } catch (error) {
    try {
      await db.closeAsync();
    } catch {
      // Prefer the original open/unlock error.
    }
    throw error;
  }
}

export async function closeDatabaseQuietly(db: SQLite.SQLiteDatabase | null | undefined): Promise<void> {
  if (db == null) {
    return;
  }
  try {
    await db.closeAsync();
  } catch {
    // Ignore close errors during cleanup.
  }
}
