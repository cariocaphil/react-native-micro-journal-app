import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  ThemePreferenceProvider,
  useAppearancePreference,
} from '@/theme/theme-preference-provider';

const mockLoad = jest.fn<() => Promise<'system' | 'light' | 'dark'>>();
const mockSave = jest.fn<(preference: 'system' | 'light' | 'dark') => Promise<boolean>>();
const mockApply = jest.fn<(preference: 'system' | 'light' | 'dark') => void>();

jest.mock('@/theme/appearance-storage', () => ({
  loadAppearancePreference: () => mockLoad(),
  saveAppearancePreference: (preference: 'system' | 'light' | 'dark') => mockSave(preference),
}));

jest.mock('@/theme/apply-appearance-preference', () => ({
  applyAppearancePreference: (preference: 'system' | 'light' | 'dark') => mockApply(preference),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <ThemePreferenceProvider>{children}</ThemePreferenceProvider>;
}

describe('ThemePreferenceProvider', () => {
  beforeEach(() => {
    mockLoad.mockReset();
    mockSave.mockReset();
    mockApply.mockReset();
    mockLoad.mockResolvedValue('system');
    mockSave.mockResolvedValue(true);
  });

  it('defaults to system until hydration completes', async () => {
    let resolveLoad: (value: 'system' | 'light' | 'dark') => void = () => undefined;
    mockLoad.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );

    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    expect(result.current.preference).toBe('system');
    expect(result.current.isHydrated).toBe(false);

    await act(async () => {
      resolveLoad('dark');
    });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });
    expect(result.current.preference).toBe('dark');
    expect(mockApply).toHaveBeenCalledWith('dark');
  });

  it('restores a persisted light preference on hydrate', async () => {
    mockLoad.mockResolvedValue('light');

    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });

    expect(result.current.preference).toBe('light');
    expect(mockApply).toHaveBeenCalledWith('light');
  });

  it('completes hydration with system when load rejects', async () => {
    mockLoad.mockRejectedValue(new Error('boom'));

    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });
    expect(result.current.preference).toBe('system');
    expect(mockApply).toHaveBeenCalledWith('system');
  });

  it('applies preference changes immediately and persists them', async () => {
    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });

    await act(async () => {
      result.current.setPreference('dark');
    });

    expect(result.current.preference).toBe('dark');
    expect(mockApply).toHaveBeenCalledWith('dark');
    await waitFor(() => {
      expect(mockSave).toHaveBeenCalledWith('dark');
    });
  });

  it('keeps the in-memory preference when persistence fails', async () => {
    mockSave.mockResolvedValue(false);

    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });

    await act(async () => {
      result.current.setPreference('light');
    });

    expect(result.current.preference).toBe('light');
    await waitFor(() => {
      expect(mockSave).toHaveBeenCalledWith('light');
    });
    expect(result.current.preference).toBe('light');
  });

  it('applies and enqueues the latest preference when changes happen rapidly', async () => {
    let releaseFirstSave: () => void = () => undefined;
    const firstSaveGate = new Promise<void>((resolve) => {
      releaseFirstSave = resolve;
    });

    mockSave.mockImplementation(async (preference) => {
      if (preference === 'light') {
        await firstSaveGate;
      }
      return true;
    });

    const { result } = await renderHook(() => useAppearancePreference(), { wrapper });

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true);
    });

    await act(async () => {
      result.current.setPreference('light');
      result.current.setPreference('dark');
    });

    expect(result.current.preference).toBe('dark');
    expect(mockApply).toHaveBeenLastCalledWith('dark');

    await act(async () => {
      releaseFirstSave();
    });

    await waitFor(() => {
      expect(mockSave.mock.calls.map((call) => call[0]).at(-1)).toBe('dark');
    });
  });
});
