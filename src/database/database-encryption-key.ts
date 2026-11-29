import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { logDatabaseInit, sanitizeErrorForLog } from './database-init-diagnostics';
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';

export const DATABASE_ENCRYPTION_KEY_SECURE_STORE_KEY = 'micro_journal.db_encryption_key.v1';

/** 32-byte key encoded as 64 lowercase hex characters. */
export const DATABASE_ENCRYPTION_KEY_HEX_PATTERN = /^[0-9a-f]{64}$/;

export type DatabaseEncryptionKeyHex = string & {
  readonly __brand: 'DatabaseEncryptionKeyHex';
};

export function isValidDatabaseEncryptionKeyHex(
  value: string,
): value is DatabaseEncryptionKeyHex {
  return DATABASE_ENCRYPTION_KEY_HEX_PATTERN.test(value);
}

export function assertValidDatabaseEncryptionKeyHex(value: string): DatabaseEncryptionKeyHex {
  if (!isValidDatabaseEncryptionKeyHex(value)) {
    throw new DatabaseInitError(
      DatabaseInitErrorCode.MissingKey,
      'Stored database encryption key is missing or has an invalid format',
    );
  }
  return value;
}

/**
 * SQLCipher raw-key pragma fragment for a validated hex key.
 * Callers must not log the returned string.
 */
export function toSqlCipherKeyLiteral(keyHex: DatabaseEncryptionKeyHex): string {
  return `"x'${keyHex}'"`;
}

function bytesToHex(bytes: Uint8Array): DatabaseEncryptionKeyHex {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return assertValidDatabaseEncryptionKeyHex(hex);
}

async function generateDatabaseEncryptionKeyHex(): Promise<DatabaseEncryptionKeyHex> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  return bytesToHex(bytes);
}

/**
 * Returns the existing SecureStore key, or null when absent.
 * Throws {@link DatabaseInitError} for SecureStore failures or invalid stored values.
 * Does not generate a replacement key.
 */
export async function getExistingDatabaseKey(): Promise<DatabaseEncryptionKeyHex | null> {
  let raw: string | null;
  try {
    raw = await SecureStore.getItemAsync(DATABASE_ENCRYPTION_KEY_SECURE_STORE_KEY);
  } catch (cause) {
    logDatabaseInit('key_get', {
      success: false,
      error: sanitizeErrorForLog(cause),
    });
    throw new DatabaseInitError(
      DatabaseInitErrorCode.KeyStoreFailed,
      'Failed to read the database encryption key from secure storage',
      { cause },
    );
  }

  if (raw == null || raw.length === 0) {
    logDatabaseInit('key_get', { status: 'absent' });
    return null;
  }

  try {
    const keyHex = assertValidDatabaseEncryptionKeyHex(raw);
    logDatabaseInit('key_get', { status: 'found' });
    return keyHex;
  } catch (error) {
    logDatabaseInit('key_get', {
      status: 'invalid',
      error: sanitizeErrorForLog(error),
    });
    throw error;
  }
}

/**
 * Returns the existing key, or generates and stores a new one.
 * Only call for first-time database creation.
 */
export async function getOrCreateDatabaseKey(): Promise<DatabaseEncryptionKeyHex> {
  const existing = await getExistingDatabaseKey();
  if (existing != null) {
    return existing;
  }

  const keyHex = await generateDatabaseEncryptionKeyHex();

  try {
    await SecureStore.setItemAsync(DATABASE_ENCRYPTION_KEY_SECURE_STORE_KEY, keyHex);
  } catch (cause) {
    logDatabaseInit('key_create', {
      success: false,
      error: sanitizeErrorForLog(cause),
    });
    throw new DatabaseInitError(
      DatabaseInitErrorCode.KeyStoreFailed,
      'Failed to store the database encryption key in secure storage',
      { cause },
    );
  }

  logDatabaseInit('key_create', { success: true });
  return keyHex;
}
