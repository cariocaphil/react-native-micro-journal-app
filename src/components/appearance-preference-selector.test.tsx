import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppearancePreferenceSelector } from '@/components/appearance-preference-selector';
import { mockLightTheme } from '@/theme/test-theme';

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => mockLightTheme,
}));

describe('AppearancePreferenceSelector', () => {
  it('renders system, light, and dark options with the current selection', async () => {
    const onChange = jest.fn();

    await render(<AppearancePreferenceSelector value="system" onChange={onChange} />);

    const system = screen.getByLabelText('System appearance');
    const light = screen.getByLabelText('Light appearance');
    const dark = screen.getByLabelText('Dark appearance');

    expect(system.props.accessibilityState).toEqual({ selected: true });
    expect(light.props.accessibilityState).toEqual({ selected: false });
    expect(dark.props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByText('Selected')).toBeTruthy();
  });

  it('notifies when the user selects another preference', async () => {
    const onChange = jest.fn();

    await render(<AppearancePreferenceSelector value="light" onChange={onChange} />);

    await fireEvent.press(screen.getByLabelText('Dark appearance'));

    expect(onChange).toHaveBeenCalledWith('dark');
  });

});
