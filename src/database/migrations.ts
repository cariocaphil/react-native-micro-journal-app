import type { SQLiteDatabase } from 'expo-sqlite';

import { logDatabaseInit } from './database-init-diagnostics';

export type Migration = {
  version: number;
  up: (db: SQLiteDatabase) => Promise<void>;
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: async (db) => {
      await db.execAsync(`
CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY NOT NULL,
  content TEXT NOT NULL,
  mood TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_journal_entries_created_at ON journal_entries (created_at DESC);
`);
    },
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

/**
 * Apply pending migrations inside a same-connection transaction.
 *
 * Uses `withTransactionAsync` (not `withExclusiveTransactionAsync`) because SQLCipher's
 * `PRAGMA key` is connection-specific. Exclusive transactions open a secondary native
 * connection that never receives the key, which fails with SQLITE_NOTADB on encrypted DBs.
 * Expo also runs `BEGIN` on that secondary connection before the task callback, so re-keying
 * inside the callback is too late.
 *
 * Safe here: migrations run during database init before the connection is exposed to
 * application consumers, so concurrent same-connection queries cannot join the transaction.
 *
 * `migrations` is injectable for tests that need to simulate a failing upgrade.
 */
export async function applyMigrations(
  db: SQLiteDatabase,
  migrations: Migration[] = MIGRATIONS,
): Promise<void> {
  const latestVersion = migrations[migrations.length - 1]?.version ?? 0;
  logDatabaseInit('migrations_user_version', { status: 'start' });
  const currentRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = currentRow?.user_version ?? 0;
  logDatabaseInit('migrations_user_version', {
    status: 'success',
    currentVersion,
    latestVersion,
  });

  if (currentVersion >= latestVersion) {
    return;
  }

  logDatabaseInit('migrations_txn_start');
  await db.withTransactionAsync(async () => {
    const txnRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    let version = txnRow?.user_version ?? 0;

    for (const migration of migrations) {
      if (migration.version <= version) {
        continue;
      }

      await migration.up(db);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
      version = migration.version;
    }
  });
}
