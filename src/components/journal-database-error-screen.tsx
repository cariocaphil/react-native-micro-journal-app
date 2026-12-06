import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import {
  DatabaseInitErrorCode,
  isDatabaseInitError,
  isRetryableDatabaseInitError,
} from '@/database/database-init-error';
import { useJournalRepositoryStatus } from '@/database/journal-repository-context';
import { useTheme } from '@/hooks/use-theme';

type DatabaseErrorMessageKey =
  | 'database.openErrorMessage'
  | 'database.sqlcipherUnavailableMessage'
  | 'database.keyStoreFailedMessage'
  | 'database.missingKeyMessage'
  | 'database.unlockFailedMessage'
  | 'database.plaintextUnsupportedMessage';

function messageKeyForError(error: Error | null): DatabaseErrorMessageKey {
  if (!isDatabaseInitError(error)) {
    return 'database.openErrorMessage';
  }

  switch (error.code) {
    case DatabaseInitErrorCode.SqlcipherUnavailable:
      return 'database.sqlcipherUnavailableMessage';
    case DatabaseInitErrorCode.KeyStoreFailed:
      return 'database.keyStoreFailedMessage';
    case DatabaseInitErrorCode.MissingKey:
      return 'database.missingKeyMessage';
    case DatabaseInitErrorCode.UnlockFailed:
      return 'database.unlockFailedMessage';
    case DatabaseInitErrorCode.PlaintextUnsupported:
      return 'database.plaintextUnsupportedMessage';
    case DatabaseInitErrorCode.OpenFailed:
    default:
      return 'database.openErrorMessage';
  }
}

export function JournalDatabaseErrorScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { error, retry } = useJournalRepositoryStatus();
  const messageKey = messageKeyForError(error);
  const showRetry = isRetryableDatabaseInitError(error);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText accessibilityRole="header" type="subtitle">
          {t('database.openErrorTitle')}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.message}>
          {t(messageKey)}
        </ThemedText>
        {showRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('a11y.retry')}
            onPress={retry}
            style={({ pressed }) => [
              styles.retryButton,
              { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <ThemedText style={[styles.retryLabel, { color: theme.onPrimary }]}>
              {t('common.retry')}
            </ThemedText>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  message: {
    marginTop: Spacing.two,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: 8,
  },
  retryLabel: {
    fontWeight: '600',
  },
});
