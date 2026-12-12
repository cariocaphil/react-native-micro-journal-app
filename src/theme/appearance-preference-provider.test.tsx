import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text } from 'react-native';

import {
  AppearancePreferenceProvider,
  useAppearancePreference,
} from '@/theme/appearance-preference-provider';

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
  return <AppearancePreferenceProvider>{children}</AppearancePreferenceProvider>;
}

describe('AppearancePreferenceProvider', () => {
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

  it('ignores a late load result after unmount', async () => {
    let resolveLoad: (value: 'system' | 'light' | 'dark') => void = () => undefined;
    mockLoad.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }),
    );

    function Consumer() {
      useAppearancePreference();
      return null;
    }

    const view = await render(
      <AppearancePreferenceProvider>
        <Consumer />
      </AppearancePreferenceProvider>,
    );

    await act(async () => {
      view.unmount();
    });

    await act(async () => {
      resolveLoad('dark');
      await Promise.resolve();
    });

    expect(mockApply).not.toHaveBeenCalled();
  });

  it('throws when used outside AppearancePreferenceProvider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    class ErrorBoundary extends Component<
      { children: ReactNode },
      { message: string | null }
    > {
      state: { message: string | null } = { message: null };

      static getDerivedStateFromError(error: Error) {
        return { message: error.message };
      }

      componentDidCatch(_error: Error, _info: ErrorInfo) {}

      render() {
        if (this.state.message) {
          return <Text>{this.state.message}</Text>;
        }
        return this.props.children;
      }
    }

    function Consumer() {
      useAppearancePreference();
      return <Text>inside</Text>;
    }

    await render(
      <ErrorBoundary>
        <Consumer />
      </ErrorBoundary>,
    );

    expect(
      screen.getByText('useAppearancePreference must be used within AppearancePreferenceProvider'),
    ).toBeTruthy();
    expect(screen.queryByText('inside')).toBeNull();

    consoleError.mockRestore();
  });
});
