import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { useBiometricAuth } from '@/auth/biometric-auth-provider';
import { RootNavigator } from '@/components/root-navigator';
import { useJournalRepositoryStatus } from '@/database/journal-repository-context';
import { JournalRepositoryStatus } from '@/database/journal-repository-status';
import { useAppearancePreference } from '@/theme/appearance-preference-provider';

const mockHideAsync = jest.fn(() => Promise.resolve());

jest.mock('expo-splash-screen', () => ({
  hideAsync: () => mockHideAsync(),
}));

jest.mock('expo-router', () => {
  const React = require('react') as typeof import('react');
  const { Text, View } = require('react-native') as typeof import('react-native');

  function Stack({ children }: { children?: React.ReactNode }) {
    return React.createElement(View, null, React.createElement(Text, null, 'App stack'), children);
  }
  Stack.Screen = function StackScreen({
    options,
  }: {
    options?: { headerRight?: () => React.ReactNode };
  }) {
    return options?.headerRight?.() ?? null;
  };
  return {
    Stack,
    router: {
      push: jest.fn(),
      back: jest.fn(),
      replace: jest.fn(),
    },
  };
});

jest.mock('@/database/journal-repository-context', () => ({
  useJournalRepositoryStatus: jest.fn(),
}));

jest.mock('@/auth/biometric-auth-provider', () => ({
  useBiometricAuth: jest.fn(),
}));

jest.mock('@/theme/appearance-preference-provider', () => ({
  useAppearancePreference: jest.fn(),
}));

jest.mock('@/components/biometric-lock-screen', () => {
  const React = require('react') as typeof import('react');
  const { Text } = require('react-native') as typeof import('react-native');

  return {
    BiometricLockScreen: function BiometricLockScreen() {
      return React.createElement(Text, null, 'Biometric lock screen');
    },
  };
});

const mockUseJournalRepositoryStatus = jest.mocked(useJournalRepositoryStatus);
const mockUseBiometricAuth = jest.mocked(useBiometricAuth);
const mockUseAppearancePreference = jest.mocked(useAppearancePreference);

function mockAuth(status: 'checking' | 'locked' | 'authenticating' | 'unlocked' | 'unavailable') {
  mockUseBiometricAuth.mockReturnValue({
    status,
    errorMessage: null,
    unlock: jest.fn(async () => undefined),
    clearError: jest.fn(),
  });
}

function mockAppearance(isHydrated = true) {
  mockUseAppearancePreference.mockReturnValue({
    preference: 'system',
    isHydrated,
    setPreference: jest.fn(),
  });
}

describe('RootNavigator', () => {
  beforeEach(() => {
    mockHideAsync.mockClear();
    mockUseJournalRepositoryStatus.mockReset();
    mockUseBiometricAuth.mockReset();
    mockUseAppearancePreference.mockReset();
    mockAuth('unlocked');
    mockAppearance(true);
  });

  it('renders nothing and keeps the splash while loading', async () => {
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Loading,
      repository: null,
      error: null,
      retry: jest.fn(),
    });

    const view = await render(<RootNavigator />);

    expect(view.toJSON()).toBeNull();
    expect(screen.queryByText('Unable to open journal')).toBeNull();
    expect(screen.queryByText('App stack')).toBeNull();
    expect(screen.queryByText('Biometric lock screen')).toBeNull();
    expect(mockHideAsync).not.toHaveBeenCalled();
  });

  it('keeps the splash while appearance preference is hydrating', async () => {
    mockAppearance(false);
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Ready,
      repository: {} as never,
      error: null,
      retry: jest.fn(),
    });

    const view = await render(<RootNavigator />);

    expect(view.toJSON()).toBeNull();
    expect(mockHideAsync).not.toHaveBeenCalled();
  });

  it('shows the database error screen and hides the splash on error', async () => {
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Error,
      repository: null,
      error: new Error('open failed'),
      retry: jest.fn(),
    });

    await render(<RootNavigator />);

    expect(screen.getByText('Unable to open journal')).toBeTruthy();
    expect(screen.queryByText('App stack')).toBeNull();
    expect(screen.queryByText('Biometric lock screen')).toBeNull();
    await waitFor(() => {
      expect(mockHideAsync).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the lock screen instead of the stack while locked', async () => {
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Ready,
      repository: {} as never,
      error: null,
      retry: jest.fn(),
    });
    mockAuth('locked');

    await render(<RootNavigator />);

    expect(screen.getByText('Biometric lock screen')).toBeTruthy();
    expect(screen.queryByText('App stack')).toBeNull();
    await waitFor(() => {
      expect(mockHideAsync).toHaveBeenCalledTimes(1);
    });
  });

  it('renders the app stack and hides the splash when ready and unlocked', async () => {
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Ready,
      repository: {} as never,
      error: null,
      retry: jest.fn(),
    });
    mockAuth('unlocked');

    await render(<RootNavigator />);

    expect(screen.getByText('App stack')).toBeTruthy();
    expect(screen.queryByText('Unable to open journal')).toBeNull();
    expect(screen.queryByText('Biometric lock screen')).toBeNull();
    await waitFor(() => {
      expect(mockHideAsync).toHaveBeenCalledTimes(1);
    });
  });

  it('navigates to settings from the home header button', async () => {
    mockUseJournalRepositoryStatus.mockReturnValue({
      status: JournalRepositoryStatus.Ready,
      repository: {} as never,
      error: null,
      retry: jest.fn(),
    });
    mockAuth('unlocked');

    await render(<RootNavigator />);

    await fireEvent.press(screen.getByLabelText('Open settings'));

    expect(router.push).toHaveBeenCalledWith('/settings');
  });
});
