import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGetItemAsync = jest.fn<(key: string) => Promise<string | null>>();
const mockSetItemAsync = jest.fn<(key: string, value: string) => Promise<void>>();
const mockGetRandomBytesAsync = jest.fn<(size: number) => Promise<Uint8Array>>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: (key: string) => mockGetItemAsync(key),
  setItemAsync: (key: string, value: string) => mockSetItemAsync(key, value),
}));

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: (size: number) => mockGetRandomBytesAsync(size),
}));

import {
  assertValidDatabaseEncryptionKeyHex,
  DATABASE_ENCRYPTION_KEY_SECURE_STORE_KEY,
  getExistingDatabaseKey,
  getOrCreateDatabaseKey,
  isValidDatabaseEncryptionKeyHex,
  toSqlCipherKeyLiteral,
} from './database-encryption-key';
import { DatabaseInitErrorCode } from './database-init-error';

const VALID_KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);

describe('database-encryption-key', () => {
  beforeEach(() => {
    mockGetItemAsync.mockReset();
    mockSetItemAsync.mockReset();
    mockGetRandomBytesAsync.mockReset();
  });

  it('validates 64-character lowercase hex keys', () => {
    expect(isValidDatabaseEncryptionKeyHex(VALID_KEY)).toBe(true);
    expect(isValidDatabaseEncryptionKeyHex('A'.repeat(64))).toBe(false);
    expect(isValidDatabaseEncryptionKeyHex('short')).toBe(false);
    expect(() => assertValidDatabaseEncryptionKeyHex('not-hex')).toThrow(
      expect.objectContaining({ code: DatabaseInitErrorCode.MissingKey }),
    );
  });

  it('builds a SQLCipher raw-key literal without exposing helper side effects', () => {
    const key = assertValidDatabaseEncryptionKeyHex(VALID_KEY);
    expect(toSqlCipherKeyLiteral(key)).toBe(`"x'${VALID_KEY}'"`);
  });

  it('returns null when SecureStore has no key', async () => {
    mockGetItemAsync.mockResolvedValue(null);
    await expect(getExistingDatabaseKey()).resolves.toBeNull();
    expect(mockSetItemAsync).not.toHaveBeenCalled();
  });

  it('retrieves an existing valid key without regenerating', async () => {
    mockGetItemAsync.mockResolvedValue(VALID_KEY);
    await expect(getExistingDatabaseKey()).resolves.toBe(VALID_KEY);
    expect(mockGetRandomBytesAsync).not.toHaveBeenCalled();
    expect(mockSetItemAsync).not.toHaveBeenCalled();
  });

  it('rejects an invalid stored key without regenerating', async () => {
    mockGetItemAsync.mockResolvedValue('invalid');
    await expect(getExistingDatabaseKey()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.MissingKey,
    });
    expect(mockGetRandomBytesAsync).not.toHaveBeenCalled();
    expect(mockSetItemAsync).not.toHaveBeenCalled();
  });

  it('maps SecureStore read failures to key_store_failed', async () => {
    mockGetItemAsync.mockRejectedValue(new Error('keystore locked'));
    await expect(getExistingDatabaseKey()).rejects.toMatchObject({
      code: DatabaseInitErrorCode.KeyStoreFailed,
    });
  });

  it('generates and stores a key only on first-time getOrCreate', async () => {
    mockGetItemAsync.mockResolvedValue(null);
    mockGetRandomBytesAsync.mockResolvedValue(Uint8Array.from({ length: 32 }, () => 0xab));
    mockSetItemAsync.mockResolvedValue(undefined);

    const key = await getOrCreateDatabaseKey();
    expect(key).toBe('ab'.repeat(32));
    expect(mockSetItemAsync).toHaveBeenCalledWith(
      DATABASE_ENCRYPTION_KEY_SECURE_STORE_KEY,
      'ab'.repeat(32),
    );
  });

  it('does not regenerate when getOrCreate finds an existing key', async () => {
    mockGetItemAsync.mockResolvedValue(OTHER_KEY);
    await expect(getOrCreateDatabaseKey()).resolves.toBe(OTHER_KEY);
    expect(mockGetRandomBytesAsync).not.toHaveBeenCalled();
    expect(mockSetItemAsync).not.toHaveBeenCalled();
  });
});
