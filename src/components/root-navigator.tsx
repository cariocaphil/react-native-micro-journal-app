import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useBiometricAuth } from '@/auth/biometric-auth-provider';
import { BiometricLockScreen } from '@/components/biometric-lock-screen';
import { JournalDatabaseErrorScreen } from '@/components/journal-database-error-screen';
import { ThemedText } from '@/components/themed-text';
import { useJournalRepositoryStatus } from '@/database/journal-repository-context';
import { JournalRepositoryStatus } from '@/database/journal-repository-status';
import { useAppearancePreference } from '@/theme/appearance-preference-provider';

export function RootNavigator() {
  const { t } = useTranslation();
  const { status } = useJournalRepositoryStatus();
  const { status: authStatus } = useBiometricAuth();
  const { isHydrated } = useAppearancePreference();

  const databaseSettled =
    status === JournalRepositoryStatus.Ready || status === JournalRepositoryStatus.Error;

  useEffect(() => {
    if (isHydrated && databaseSettled) {
      void SplashScreen.hideAsync();
    }
  }, [isHydrated, databaseSettled]);

  // Keep splash visible while initializing — do not mount routes yet.
  if (!isHydrated || status === JournalRepositoryStatus.Loading) {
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
      <Stack.Screen
        name="index"
        options={{
          title: t('nav.home'),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('a11y.openSettings')}
              onPress={() => router.push('/settings')}
              hitSlop={8}>
              <ThemedText themeColor="primary" type="smallBold">
                {t('nav.settings')}
              </ThemedText>
            </Pressable>
          ),
        }}
      />
      <Stack.Screen name="new-entry" options={{ title: t('nav.newEntry') }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: t('nav.entry') }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: t('nav.editEntry') }} />
      <Stack.Screen name="settings" options={{ title: t('nav.settings') }} />
    </Stack>
  );
}
