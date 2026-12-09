import { describe, expect, it } from '@jest/globals';

import {
  RESOLVED_COLOR_SCHEMES,
  isDarkColorScheme,
  resolveColorScheme,
} from '@/constants/theme';

describe('resolveColorScheme', () => {
  it('resolves dark only when the scheme is dark', () => {
    expect(resolveColorScheme(RESOLVED_COLOR_SCHEMES.dark)).toBe(RESOLVED_COLOR_SCHEMES.dark);
    expect(resolveColorScheme(RESOLVED_COLOR_SCHEMES.light)).toBe(RESOLVED_COLOR_SCHEMES.light);
    expect(resolveColorScheme(null)).toBe(RESOLVED_COLOR_SCHEMES.light);
    expect(resolveColorScheme(undefined)).toBe(RESOLVED_COLOR_SCHEMES.light);
  });
});

describe('isDarkColorScheme', () => {
  it('is true only for the dark palette key', () => {
    expect(isDarkColorScheme(RESOLVED_COLOR_SCHEMES.dark)).toBe(true);
    expect(isDarkColorScheme(RESOLVED_COLOR_SCHEMES.light)).toBe(false);
  });
});
