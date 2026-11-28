import { File } from 'expo-file-system';
import { defaultDatabaseDirectory } from 'expo-sqlite';

import { DEFAULT_DATABASE_NAME } from './database';

function resolveDatabaseDirectory(directory?: string): string {
  const resolved = directory ?? defaultDatabaseDirectory;
  if (typeof resolved !== 'string' || resolved.length === 0) {
    throw new Error('SQLite default database directory is unavailable');
  }
  return resolved.endsWith('/') ? resolved.slice(0, -1) : resolved;
}

function toFileUri(absolutePath: string): string {
  if (absolutePath.startsWith('file://')) {
    return absolutePath;
  }
  return `file://${absolutePath}`;
}

export function getJournalDatabaseAbsolutePath(directory?: string): string {
  return `${resolveDatabaseDirectory(directory)}/${DEFAULT_DATABASE_NAME}`;
}

/** True when the canonical journal database file already exists on disk. */
export function journalDatabaseFileExists(directory?: string): boolean {
  return new File(toFileUri(getJournalDatabaseAbsolutePath(directory))).exists;
}
