import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppearancePreferenceSelector } from '@/components/appearance-preference-selector';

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
