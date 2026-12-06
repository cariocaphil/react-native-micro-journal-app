import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Appearance } from 'react-native';

import { applyAppearancePreference } from '@/theme/apply-appearance-preference';

const mockSetColorScheme = jest.spyOn(Appearance, 'setColorScheme');

describe('applyAppearancePreference', () => {
  beforeEach(() => {
    mockSetColorScheme.mockClear();
  });

  it('forces light and dark overrides', () => {
    applyAppearancePreference('light');
    expect(mockSetColorScheme).toHaveBeenCalledWith('light');

    applyAppearancePreference('dark');
    expect(mockSetColorScheme).toHaveBeenCalledWith('dark');
  });

  it('restores system-controlled appearance with auto', () => {
    applyAppearancePreference('system');
    expect(mockSetColorScheme).toHaveBeenCalledWith('auto');
  });
});
