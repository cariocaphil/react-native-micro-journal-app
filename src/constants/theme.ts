/**
 * Semantic colors and spacing used across the app (light and dark).
 * Add tokens only when a concrete UI consumer needs them.
 */

const lightBase = {
  text: '#000000',
  background: '#ffffff',
  textSecondary: '#60646C',
  primary: '#1B6BC7',
  onPrimary: '#ffffff',
  border: '#C8CCD2',
  inputBackground: '#F4F5F7',
  destructive: '#B42318',
} as const;

const darkBase = {
  text: '#ffffff',
  background: '#000000',
  textSecondary: '#B0B4BA',
  primary: '#4B9BFF',
  onPrimary: '#000000',
  border: '#3A3F47',
  inputBackground: '#1A1C20',
  destructive: '#F97066',
} as const;

export const Colors = {
  light: {
    ...lightBase,
    surface: lightBase.inputBackground,
    placeholder: lightBase.textSecondary,
    error: lightBase.destructive,
    selected: lightBase.primary,
    onSelected: lightBase.onPrimary,
  },
  dark: {
    ...darkBase,
    surface: darkBase.inputBackground,
    placeholder: darkBase.textSecondary,
    error: darkBase.destructive,
    selected: darkBase.primary,
    onSelected: darkBase.onPrimary,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export type ResolvedColorScheme = keyof typeof Colors;

export const RESOLVED_COLOR_SCHEMES = {
  light: 'light',
  dark: 'dark',
} as const satisfies { [K in ResolvedColorScheme]: K };

/** Maps RN useColorScheme() (nullable) to a Colors palette key. */
export function resolveColorScheme(
  scheme: string | null | undefined,
): ResolvedColorScheme {
  return scheme === RESOLVED_COLOR_SCHEMES.dark
    ? RESOLVED_COLOR_SCHEMES.dark
    : RESOLVED_COLOR_SCHEMES.light;
}

export function isDarkColorScheme(scheme: ResolvedColorScheme): boolean {
  return scheme === RESOLVED_COLOR_SCHEMES.dark;
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
