import type { z } from 'zod';

import type { JournalRepository } from '@/database/journal-repository';
import {
  CreateJournalEntrySchema,
  type CreateJournalEntryInput,
  type JournalEntry,
  type Mood,
} from '@/domain/journal/journal-entry';
import i18n from '@/i18n';

export type NewEntryFieldErrors = {
  content?: string;
  mood?: string;
};

export type SubmitNewJournalEntryResult =
  | { status: 'success'; entry: JournalEntry }
  | { status: 'validation'; fieldErrors: NewEntryFieldErrors }
  | { status: 'persistence'; message: string };

export const CONTENT_MAX_LENGTH = 500;

export const PERSISTENCE_ERROR_MESSAGE = i18n.t('journal.errors.saveEntry');

type NewEntryFormInput = {
  content: string;
  mood: Mood;
};

function messageForIssue(issue: z.core.$ZodIssue, field: keyof NewEntryFieldErrors): string {
  switch (issue.code) {
    case 'too_small':
      return field === 'content'
        ? i18n.t('validation.contentRequired')
        : i18n.t('validation.moodRequired');
    case 'too_big':
      return field === 'content'
        ? i18n.t('validation.contentTooLong', { max: CONTENT_MAX_LENGTH })
        : issue.message;
    case 'invalid_value':
    case 'invalid_type':
      return field === 'mood' ? i18n.t('validation.moodRequired') : issue.message;
    default:
      return issue.message;
  }
}

export function mapCreateEntryFieldErrors(
  error: z.ZodError<CreateJournalEntryInput>,
): NewEntryFieldErrors {
  const fieldErrors: NewEntryFieldErrors = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field !== 'content' && field !== 'mood') {
      continue;
    }
    if (fieldErrors[field]) {
      continue;
    }
    fieldErrors[field] = messageForIssue(issue, field);
  }

  return fieldErrors;
}

export async function submitNewJournalEntry(
  repository: JournalRepository,
  input: NewEntryFormInput,
): Promise<SubmitNewJournalEntryResult> {
  const parsed = CreateJournalEntrySchema.safeParse(input);

  if (!parsed.success) {
    return {
      status: 'validation',
      fieldErrors: mapCreateEntryFieldErrors(parsed.error),
    };
  }

  try {
    const entry = await repository.create(parsed.data);
    return { status: 'success', entry };
  } catch {
    return {
      status: 'persistence',
      message: PERSISTENCE_ERROR_MESSAGE,
    };
  }
}
