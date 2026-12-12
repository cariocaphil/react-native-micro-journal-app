import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  APPEARANCE_PREFERENCE_STORAGE_KEY,
  DEFAULT_APPEARANCE_PREFERENCE,
  parseAppearancePreference,
  type AppearancePreference,
} from '@/theme/appearance-preference';

/**
 * Loads the persisted appearance preference.
 * Missing, invalid, or storage failures resolve to the system default — never throw.
 */
export async function loadAppearancePreference(): Promise<AppearancePreference> {
  try {
    const raw = await AsyncStorage.getItem(APPEARANCE_PREFERENCE_STORAGE_KEY);
    return parseAppearancePreference(raw);
  } catch {
    return DEFAULT_APPEARANCE_PREFERENCE;
  }
}

/**
 * Persists the appearance preference.
 * Returns whether the write succeeded; callers must not block UI on failure.
 */
export async function saveAppearancePreference(
  preference: AppearancePreference,
): Promise<boolean> {
  try {
    await AsyncStorage.setItem(APPEARANCE_PREFERENCE_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}
