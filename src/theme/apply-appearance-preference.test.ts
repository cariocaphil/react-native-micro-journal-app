import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Appearance } from 'react-native';

import { applyAppearancePreference } from '@/theme/apply-appearance-preference';

describe('applyAppearancePreference', () => {
  let mockSetColorScheme: jest.SpiedFunction<typeof Appearance.setColorScheme>;

  beforeEach(() => {
    mockSetColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  });

  afterEach(() => {
    mockSetColorScheme.mockRestore();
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

  it('no-ops when setColorScheme is unavailable', () => {
    mockSetColorScheme.mockRestore();
    const originalDescriptor = Object.getOwnPropertyDescriptor(Appearance, 'setColorScheme');
    Object.defineProperty(Appearance, 'setColorScheme', {
      configurable: true,
      value: undefined,
    });

    try {
      expect(() => applyAppearancePreference('dark')).not.toThrow();
    } finally {
      Object.defineProperty(
        Appearance,
        'setColorScheme',
        originalDescriptor ?? {
          configurable: true,
          writable: true,
          value: () => {},
        },
      );
    }
  });
});
