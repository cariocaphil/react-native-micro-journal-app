import { describe, expect, it } from '@jest/globals';

import {
  DatabaseInitError,
  DatabaseInitErrorCode,
  isRetryableDatabaseInitError,
  isRetryableDatabaseInitErrorCode,
} from './database-init-error';

describe('isRetryableDatabaseInitErrorCode', () => {
  it.each([
    [DatabaseInitErrorCode.KeyStoreFailed, true],
    [DatabaseInitErrorCode.OpenFailed, true],
    [DatabaseInitErrorCode.UnlockFailed, true],
    [DatabaseInitErrorCode.MissingKey, false],
    [DatabaseInitErrorCode.PlaintextUnsupported, false],
    [DatabaseInitErrorCode.SqlcipherUnavailable, false],
  ] as const)('classifies %s as retryable=%s', (code, expected) => {
    expect(isRetryableDatabaseInitErrorCode(code)).toBe(expected);
  });

  it('classifies every defined DatabaseInitErrorCode', () => {
    const codes = Object.values(DatabaseInitErrorCode);
    expect(codes.length).toBe(6);

    for (const code of codes) {
      expect(typeof isRetryableDatabaseInitErrorCode(code)).toBe('boolean');
    }
  });
});

describe('isRetryableDatabaseInitError', () => {
  it('treats unknown errors as retryable', () => {
    expect(isRetryableDatabaseInitError(new Error('boom'))).toBe(true);
    expect(isRetryableDatabaseInitError(null)).toBe(true);
    expect(isRetryableDatabaseInitError(undefined)).toBe(true);
  });

  it('delegates DatabaseInitError classification to the code helper', () => {
    expect(
      isRetryableDatabaseInitError(
        new DatabaseInitError(DatabaseInitErrorCode.UnlockFailed, 'unlock failed'),
      ),
    ).toBe(true);
    expect(
      isRetryableDatabaseInitError(
        new DatabaseInitError(DatabaseInitErrorCode.MissingKey, 'missing key'),
      ),
    ).toBe(false);
  });
});
