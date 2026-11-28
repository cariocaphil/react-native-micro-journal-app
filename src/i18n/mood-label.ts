import type { TFunction } from 'i18next';

import type { Mood } from '@/domain/journal/journal-entry';

const MOOD_KEYS = {
  great: 'moods.great',
  good: 'moods.good',
  okay: 'moods.okay',
  bad: 'moods.bad',
  awful: 'moods.awful',
} as const satisfies Record<Mood, `moods.${Mood}`>;

export function translateMoodLabel(t: TFunction, mood: Mood): string {
  return t(MOOD_KEYS[mood]);
}
