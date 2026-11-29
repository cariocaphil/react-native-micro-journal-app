import * as SQLite from 'expo-sqlite';

import {
  assertValidDatabaseEncryptionKeyHex,
  toSqlCipherKeyLiteral,
  type DatabaseEncryptionKeyHex,
} from './database-encryption-key';
import { logDatabaseInit, sanitizeErrorForLog } from './database-init-diagnostics';
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';
import { applyMigrations } from './migrations';

export const DEFAULT_DATABASE_NAME = 'micro-journal.db';

/** Proves the keyed connection can read catalog pages; never logs key material. */
const POST_KEY_SCHEMA_READ_SQL = 'SELECT count(*) AS n FROM sqlite_master';

export type OpenJournalDatabaseOptions = SQLite.SQLiteOpenOptions & {
  /**
   * When set, applies SQLCipher `PRAGMA key` after open (following `cipher_version` when checked)
   * and before WAL / migrations.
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
    logDatabaseInit('sqlcipher_check', { available: false });
    throw new DatabaseInitError(
      DatabaseInitErrorCode.SqlcipherUnavailable,
      'SQLCipher is not available in this build. Set useSQLCipher in the expo-sqlite config plugin and rebuild with a development build.',
    );
  }
  logDatabaseInit('sqlcipher_check', {
    available: true,
    cipherVersion: cipher.cipher_version,
  });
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

  const keyed = encryptionKeyHex != null;
  let stage = 'sqlite_open';
  let db: SQLite.SQLiteDatabase | null = null;

  try {
    db = await SQLite.openDatabaseAsync(databaseName, sqliteOptions, directory);
    logDatabaseInit('sqlite_open', { success: true, keyed });

    if (!skipSqlCipherAvailabilityCheck) {
      stage = 'sqlcipher_check';
      await requireSqlCipher(db);
    }

    if (encryptionKeyHex != null) {
      stage = 'apply_key';
      await applyDatabaseEncryptionKey(db, encryptionKeyHex);
      logDatabaseInit('apply_key', { success: true });

      // __DEV__ isolation: prove primary keyed access before WAL / migrations.
      if (__DEV__) {
        stage = 'post_key_schema_read';
        const catalog = await db.getFirstAsync<{ n: number }>(POST_KEY_SCHEMA_READ_SQL);
        logDatabaseInit('post_key_schema_read', {
          success: true,
          n: catalog?.n ?? null,
        });
      }
    }

    if (!skipWal) {
      stage = 'wal';
      await db.execAsync('PRAGMA journal_mode = WAL');
      logDatabaseInit('wal', { success: true });
    }

    if (!skipMigrations) {
      stage = 'migrations';
      logDatabaseInit('migrations', { status: 'start' });
      await applyMigrations(db);
      logDatabaseInit('migrations', { status: 'success' });
    }

    return db;
  } catch (error) {
    logDatabaseInit('open_pipeline_failed', {
      stage,
      keyed,
      error: sanitizeErrorForLog(error),
    });
    if (db != null) {
      try {
        await db.closeAsync();
      } catch {
        // Prefer the original open/unlock error.
      }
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
