import { describe, expect, it } from '@jest/globals';

import {
  colorSchemeOverrideForPreference,
  DEFAULT_APPEARANCE_PREFERENCE,
  isAppearancePreference,
  parseAppearancePreference,
} from '@/theme/appearance-preference';

describe('appearance preference helpers', () => {
  it('defaults to system when preference is missing or invalid', () => {
    expect(parseAppearancePreference(null)).toBe(DEFAULT_APPEARANCE_PREFERENCE);
    expect(parseAppearancePreference('')).toBe('system');
    expect(parseAppearancePreference('auto')).toBe('system');
    expect(parseAppearancePreference('SYSTEM')).toBe('system');
  });

  it('accepts explicit light and dark preferences', () => {
    expect(parseAppearancePreference('light')).toBe('light');
    expect(parseAppearancePreference('dark')).toBe('dark');
    expect(parseAppearancePreference('system')).toBe('system');
  });

  it('narrows appearance preference values', () => {
    expect(isAppearancePreference('system')).toBe(true);
    expect(isAppearancePreference('light')).toBe(true);
    expect(isAppearancePreference('dark')).toBe(true);
    expect(isAppearancePreference('auto')).toBe(false);
    expect(isAppearancePreference(null)).toBe(false);
  });

  it('maps preference to Appearance.setColorScheme overrides', () => {
    expect(colorSchemeOverrideForPreference('system')).toBe('auto');
    expect(colorSchemeOverrideForPreference('light')).toBe('light');
    expect(colorSchemeOverrideForPreference('dark')).toBe('dark');
  });
});
