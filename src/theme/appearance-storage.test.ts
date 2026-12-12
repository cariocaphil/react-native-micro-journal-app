import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  APPEARANCE_PREFERENCE_STORAGE_KEY,
} from '@/theme/appearance-preference';
import {
  loadAppearancePreference,
  saveAppearancePreference,
} from '@/theme/appearance-storage';

const mockGetItem = jest.fn<(key: string) => Promise<string | null>>();
const mockSetItem = jest.fn<(key: string, value: string) => Promise<void>>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (key: string) => mockGetItem(key),
    setItem: (key: string, value: string) => mockSetItem(key, value),
  },
}));

describe('appearance storage', () => {
  beforeEach(() => {
    mockGetItem.mockReset();
    mockSetItem.mockReset();
  });

  it('loads a persisted preference', async () => {
    mockGetItem.mockResolvedValue('dark');

    await expect(loadAppearancePreference()).resolves.toBe('dark');
    expect(mockGetItem).toHaveBeenCalledWith(APPEARANCE_PREFERENCE_STORAGE_KEY);
  });

  it('falls back to system when storage is empty or invalid', async () => {
    mockGetItem.mockResolvedValueOnce(null);
    await expect(loadAppearancePreference()).resolves.toBe('system');

    mockGetItem.mockResolvedValueOnce('nope');
    await expect(loadAppearancePreference()).resolves.toBe('system');
  });

  it('falls back to system when storage read rejects', async () => {
    mockGetItem.mockRejectedValue(new Error('read failed'));

    await expect(loadAppearancePreference()).resolves.toBe('system');
  });

  it('saves a preference and reports success', async () => {
    mockSetItem.mockResolvedValue(undefined);

    await expect(saveAppearancePreference('light')).resolves.toBe(true);
    expect(mockSetItem).toHaveBeenCalledWith(APPEARANCE_PREFERENCE_STORAGE_KEY, 'light');
  });

  it('reports failure when storage write rejects', async () => {
    mockSetItem.mockRejectedValue(new Error('write failed'));

    await expect(saveAppearancePreference('dark')).resolves.toBe(false);
  });
});
