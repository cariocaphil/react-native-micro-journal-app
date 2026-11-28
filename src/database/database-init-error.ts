export const DatabaseInitErrorCode = {
  SqlcipherUnavailable: 'sqlcipher_unavailable',
  KeyStoreFailed: 'key_store_failed',
  MissingKey: 'missing_key',
  UnlockFailed: 'unlock_failed',
  PlaintextUnsupported: 'plaintext_unsupported',
  OpenFailed: 'open_failed',
} as const;

export type DatabaseInitErrorCode =
  (typeof DatabaseInitErrorCode)[keyof typeof DatabaseInitErrorCode];

/**
 * Typed initialization failure. Message is safe for logs (never includes key material
 * or journal contents). UI should map {@link code} via i18n.
 */
export class DatabaseInitError extends Error {
  readonly code: DatabaseInitErrorCode;

  constructor(code: DatabaseInitErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'DatabaseInitError';
    this.code = code;
  }
}

export function isDatabaseInitError(error: unknown): error is DatabaseInitError {
  return error instanceof DatabaseInitError;
}

export function toDatabaseInitError(error: unknown): DatabaseInitError {
  if (isDatabaseInitError(error)) {
    return error;
  }

  return new DatabaseInitError(
    DatabaseInitErrorCode.OpenFailed,
    'Failed to open the journal database',
    { cause: error },
  );
}
