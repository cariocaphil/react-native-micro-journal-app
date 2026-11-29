import { isDatabaseInitError } from './database-init-error';

const LOG_PREFIX = '[JournalDB]';

/** SQLCipher raw-key pragma form: x'…64 hex…' (optional surrounding quotes). */
const RAW_KEY_LITERAL = /x'[0-9a-fA-F]{64}'/gi;

/**
 * Full PRAGMA key assignment that may embed a key literal.
 * Bounded so trailing native error text after the SQL is preserved.
 */
const PRAGMA_KEY_ASSIGNMENT = /PRAGMA\s+key\s*=\s*(?:"[^"]*"|'[^']*'|x'[0-9a-fA-F]*'|[^\s;:]+)/gi;

/** Standalone 64-char hex that may be a database encryption key. */
const HEX_KEY_CANDIDATE = /\b[0-9a-fA-F]{64}\b/g;

const REDACTED = '[REDACTED]';

export type SanitizedInitError = {
  name?: string;
  message?: string;
  code?: string;
  cause?: SanitizedInitError | { valueType: string };
};

/**
 * Redacts key-bearing substrings from an error message.
 * Returns null when the message cannot be made safe to log.
 */
export function redactSensitiveMessage(message: string): string | null {
  if (message.length === 0) {
    return message;
  }

  const redacted = message
    .replace(PRAGMA_KEY_ASSIGNMENT, `PRAGMA key = ${REDACTED}`)
    .replace(RAW_KEY_LITERAL, REDACTED)
    .replace(HEX_KEY_CANDIDATE, REDACTED);

  // If anything that still looks like a full raw-key or pragma key remains, omit.
  if (/PRAGMA\s+key\s*=/i.test(redacted) && !redacted.includes(`PRAGMA key = ${REDACTED}`)) {
    return null;
  }
  if (/x'[0-9a-fA-F]{64}'/i.test(redacted)) {
    return null;
  }
  if (/\b[0-9a-fA-F]{64}\b/.test(redacted)) {
    return null;
  }

  return redacted;
}

/** Indirection so tests can stub redaction without remocking the module graph. */
export const sensitiveMessageRedactor = {
  redact: redactSensitiveMessage,
};

/**
 * Builds a log-safe representation of an init failure.
 * Omits `message` when it cannot be sanitized. Never includes key material.
 */
export function sanitizeErrorForLog(
  error: unknown,
  depth = 0,
): SanitizedInitError | { valueType: string } {
  if (depth > 3) {
    return { valueType: 'max_depth' };
  }

  if (error == null) {
    return { valueType: error === null ? 'null' : 'undefined' };
  }

  if (!(error instanceof Error)) {
    return { valueType: typeof error };
  }

  const sanitized: SanitizedInitError = {
    name: error.name,
  };

  if (typeof error.message === 'string') {
    const safeMessage = sensitiveMessageRedactor.redact(error.message);
    if (safeMessage != null) {
      sanitized.message = safeMessage;
    }
  }

  if (isDatabaseInitError(error)) {
    sanitized.code = error.code;
  }

  if ('cause' in error && error.cause !== undefined) {
    sanitized.cause = sanitizeErrorForLog(error.cause, depth + 1);
  }

  return sanitized;
}

/** Development-only init stage breadcrumb. No-op outside `__DEV__`. */
export function logDatabaseInit(stage: string, details?: Record<string, unknown>): void {
  if (!__DEV__) {
    return;
  }

  if (details === undefined) {
    console.info(LOG_PREFIX, stage);
    return;
  }

  console.info(LOG_PREFIX, stage, details);
}
