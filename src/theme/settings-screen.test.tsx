import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import { useAppearancePreference } from '@/theme/appearance-preference-provider';
import { mockLightTheme } from '@/theme/test-theme';

const mockSetPreference = jest.fn();

jest.mock('@/theme/appearance-preference-provider', () => ({
  useAppearancePreference: jest.fn(),
}));

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => mockLightTheme,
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
