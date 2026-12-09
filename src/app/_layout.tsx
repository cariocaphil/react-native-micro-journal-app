import '@/i18n';

import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { BiometricAuthProvider } from '@/auth/biometric-auth-provider';
import { RootNavigator } from '@/components/root-navigator';
import { Colors } from '@/constants/theme';
import { JournalRepositoryProvider } from '@/database/journal-repository-context';
import { createAppQueryClient } from '@/database/query-client';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { JournalQueryCacheGuard } from '@/journal/journal-query-cache-guard';
import { AppearancePreferenceProvider } from '@/theme/appearance-preference-provider';

// Keep the native splash visible until the journal database is ready (or fails).
SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const scheme = colorScheme === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const [queryClient] = useState(() => createAppQueryClient());

  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <JournalRepositoryProvider>
        <QueryClientProvider client={queryClient}>
          <BiometricAuthProvider>
            <JournalQueryCacheGuard />
            <RootNavigator />
          </BiometricAuthProvider>
        </QueryClientProvider>
      </JournalRepositoryProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppearancePreferenceProvider>
      <RootLayoutNav />
    </AppearancePreferenceProvider>
  );
}
