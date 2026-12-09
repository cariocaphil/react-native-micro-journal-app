import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import { useAppearancePreference } from '@/theme/appearance-preference-provider';

const mockSetPreference = jest.fn();

jest.mock('@/theme/appearance-preference-provider', () => ({
  useAppearancePreference: jest.fn(),
}));

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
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
  }),
}));

const mockUseAppearancePreference = jest.mocked(useAppearancePreference);

describe('SettingsScreen', () => {
  beforeEach(() => {
    mockSetPreference.mockReset();
    mockUseAppearancePreference.mockReturnValue({
      preference: 'system',
      isHydrated: true,
      setPreference: mockSetPreference,
    });
  });

  it('shows appearance options and applies a selection', async () => {
    await render(<SettingsScreen />);

    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.getByText('Appearance')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Light appearance'));

    expect(mockSetPreference).toHaveBeenCalledWith('light');
  });
});
