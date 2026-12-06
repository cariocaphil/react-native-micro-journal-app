import { Appearance } from 'react-native';

import {
  colorSchemeOverrideForPreference,
  type AppearancePreference,
} from '@/theme/appearance-preference';

/**
 * Applies the user preference through React Native Appearance — the single
 * authority for the resolved color scheme consumed by useColorScheme / useTheme.
 */
export function applyAppearancePreference(preference: AppearancePreference): void {
  Appearance.setColorScheme(colorSchemeOverrideForPreference(preference));
}
