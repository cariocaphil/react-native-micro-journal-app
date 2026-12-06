/**
 * Semantic colors and spacing used across the app (light and dark).
 * Add tokens only when a concrete UI consumer needs them.
 */

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    textSecondary: '#60646C',
    primary: '#1B6BC7',
    onPrimary: '#ffffff',
    border: '#C8CCD2',
    inputBackground: '#F4F5F7',
    error: '#B42318',
    surface: '#F4F5F7',
    placeholder: '#60646C',
    destructive: '#B42318',
    selected: '#1B6BC7',
    onSelected: '#ffffff',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    textSecondary: '#B0B4BA',
    primary: '#4B9BFF',
    onPrimary: '#000000',
    border: '#3A3F47',
    inputBackground: '#1A1C20',
    error: '#F97066',
    surface: '#1A1C20',
    placeholder: '#B0B4BA',
    destructive: '#F97066',
    selected: '#4B9BFF',
    onSelected: '#000000',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
