import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useBiometricAuth } from '@/auth/biometric-auth-provider';
import { BiometricLockScreen } from '@/components/biometric-lock-screen';
import { JournalDatabaseErrorScreen } from '@/components/journal-database-error-screen';
import { useJournalRepositoryStatus } from '@/database/journal-repository-context';
import { JournalRepositoryStatus } from '@/database/journal-repository-status';

export function RootNavigator() {
  const { t } = useTranslation();
  const { status } = useJournalRepositoryStatus();
  const { status: authStatus } = useBiometricAuth();

  useEffect(() => {
    if (
      status === JournalRepositoryStatus.Ready ||
      status === JournalRepositoryStatus.Error
    ) {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  // Keep splash visible while initializing — do not mount routes yet.
  if (status === JournalRepositoryStatus.Loading) {
    return null;
  }

  if (status === JournalRepositoryStatus.Error) {
    return <JournalDatabaseErrorScreen />;
  }

  if (authStatus !== 'unlocked') {
    return <BiometricLockScreen />;
  }

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('nav.home') }} />
      <Stack.Screen name="new-entry" options={{ title: t('nav.newEntry') }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: t('nav.entry') }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: t('nav.editEntry') }} />
    </Stack>
  );
}
