import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  logDatabaseInit,
  redactSensitiveMessage,
  sanitizeErrorForLog,
  sensitiveMessageRedactor,
} from './database-init-diagnostics';
import { DatabaseInitError, DatabaseInitErrorCode } from './database-init-error';

const SAMPLE_KEY_HEX = 'a'.repeat(64);
const KEY_BEARING_SQL = `PRAGMA key = "x'${SAMPLE_KEY_HEX}'"`;
const NATIVE_SQLITE_MESSAGE = `Error code 26: while executing ${KEY_BEARING_SQL}: file is encrypted or is not a database`;

describe('redactSensitiveMessage', () => {
  it('redacts PRAGMA key assignments that embed a raw-key literal', () => {
    const result = redactSensitiveMessage(NATIVE_SQLITE_MESSAGE);

    expect(result).not.toBeNull();
    expect(result).not.toContain(SAMPLE_KEY_HEX);
    expect(result).not.toMatch(/x'[0-9a-fA-F]{64}'/i);
    expect(result).toContain('PRAGMA key = [REDACTED]');
    expect(result).toContain('file is encrypted or is not a database');
  });

  it('redacts standalone 64-character hex key material', () => {
    const result = redactSensitiveMessage(`lookup failed for ${SAMPLE_KEY_HEX}`);

    expect(result).toBe('lookup failed for [REDACTED]');
  });

  it('returns empty strings unchanged', () => {
    expect(redactSensitiveMessage('')).toBe('');
  });

  it('leaves non-sensitive messages intact', () => {
    expect(redactSensitiveMessage('SQLCipher is not available in this build')).toBe(
      'SQLCipher is not available in this build',
    );
  });
});

describe('sanitizeErrorForLog', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('includes DatabaseInitError code and a safe message', () => {
    const error = new DatabaseInitError(
      DatabaseInitErrorCode.UnlockFailed,
      'Failed to unlock the encrypted journal database',
    );

    expect(sanitizeErrorForLog(error)).toEqual({
      name: 'DatabaseInitError',
      message: 'Failed to unlock the encrypted journal database',
      code: DatabaseInitErrorCode.UnlockFailed,
    });
  });

  it('redacts key-bearing SQL from native SQLite exception messages', () => {
    const nativeError = new Error(NATIVE_SQLITE_MESSAGE);
    const sanitized = sanitizeErrorForLog(nativeError);

    expect(sanitized).toEqual(
      expect.objectContaining({
        name: 'Error',
        message: expect.stringContaining('PRAGMA key = [REDACTED]'),
      }),
    );
    expect(JSON.stringify(sanitized)).not.toContain(SAMPLE_KEY_HEX);
  });

  it('redacts key-bearing SQL in nested causes', () => {
    const wrapped = new DatabaseInitError(
      DatabaseInitErrorCode.UnlockFailed,
      'Failed to unlock the encrypted journal database',
      { cause: new Error(NATIVE_SQLITE_MESSAGE) },
    );

    const sanitized = sanitizeErrorForLog(wrapped);

    expect(sanitized).toEqual(
      expect.objectContaining({
        code: DatabaseInitErrorCode.UnlockFailed,
        cause: expect.objectContaining({
          name: 'Error',
          message: expect.stringContaining('[REDACTED]'),
        }),
      }),
    );
    expect(JSON.stringify(sanitized)).not.toContain(SAMPLE_KEY_HEX);
    expect(JSON.stringify(sanitized)).not.toMatch(/x'[0-9a-fA-F]{64}'/i);
  });

  it('omits message when it cannot be safely sanitized', () => {
    jest.spyOn(sensitiveMessageRedactor, 'redact').mockReturnValue(null);

    const sanitized = sanitizeErrorForLog(new Error(NATIVE_SQLITE_MESSAGE));

    expect(sanitized).toEqual({ name: 'Error' });
    expect(sanitized).not.toHaveProperty('message');
    expect(JSON.stringify(sanitized)).not.toContain(SAMPLE_KEY_HEX);
  });

  it('represents non-Error values by type only', () => {
    expect(sanitizeErrorForLog('boom')).toEqual({ valueType: 'string' });
    expect(sanitizeErrorForLog(null)).toEqual({ valueType: 'null' });
    expect(sanitizeErrorForLog(undefined)).toEqual({ valueType: 'undefined' });
  });
});

describe('logDatabaseInit', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('logs stage breadcrumbs with console.info in development', () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);

    logDatabaseInit('file_exists', { exists: false });

    expect(info).toHaveBeenCalledWith('[JournalDB]', 'file_exists', { exists: false });
  });
});
