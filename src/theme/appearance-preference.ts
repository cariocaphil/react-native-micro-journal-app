/**
 * Appearance preference is the user's choice (system / light / dark).
 * The resolved color scheme comes only from React Native's Appearance /
 * useColorScheme after Appearance.setColorScheme is applied.
 */

export const APPEARANCE_PREFERENCES = ['system', 'light', 'dark'] as const;

export type AppearancePreference = (typeof APPEARANCE_PREFERENCES)[number];

export type ColorSchemeOverride = 'light' | 'dark' | 'auto';

export const DEFAULT_APPEARANCE_PREFERENCE: AppearancePreference = 'system';

export const APPEARANCE_PREFERENCE_STORAGE_KEY = '@microjournal/appearance-preference';

export function isAppearancePreference(value: unknown): value is AppearancePreference {
  return (
    typeof value === 'string' &&
    (APPEARANCE_PREFERENCES as readonly string[]).includes(value)
  );
}

export function parseAppearancePreference(value: string | null): AppearancePreference {
  if (value === null) {
    return DEFAULT_APPEARANCE_PREFERENCE;
  }

  return isAppearancePreference(value) ? value : DEFAULT_APPEARANCE_PREFERENCE;
}

/**
 * Maps a stored preference to the Appearance.setColorScheme override.
 * `'auto'` clears the app override and restores system-controlled appearance (RN 0.88).
 */
export function colorSchemeOverrideForPreference(
  preference: AppearancePreference,
): ColorSchemeOverride {
  if (preference === 'system') {
    return 'auto';
  }

  return preference;
}
