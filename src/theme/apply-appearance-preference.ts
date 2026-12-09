import { Appearance } from 'react-native';

import {
  colorSchemeOverrideForPreference,
  type AppearancePreference,
} from '@/theme/appearance-preference';

/**
 * Applies the user preference through React Native Appearance — the single
 * authority for the resolved color scheme consumed by useColorScheme / useTheme.
 *
 * No-ops on platforms where setColorScheme is unavailable (e.g. react-native-web).
 */
export function applyAppearancePreference(preference: AppearancePreference): void {
  if (typeof Appearance.setColorScheme !== 'function') {
    return;
  }

  Appearance.setColorScheme(colorSchemeOverrideForPreference(preference));
}
