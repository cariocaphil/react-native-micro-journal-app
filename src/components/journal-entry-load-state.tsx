import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { JournalEntryDetailStatus } from '@/hooks/journal-entry-detail-status';
import { LOAD_ENTRY_ERROR_MESSAGE } from '@/hooks/use-journal-entry-detail';
import { useTheme } from '@/hooks/use-theme';

type JournalEntryLoadStateProps = {
  status:
    | typeof JournalEntryDetailStatus.Loading
    | typeof JournalEntryDetailStatus.NotFound
    | typeof JournalEntryDetailStatus.Error;
  reload: () => void;
};

export function JournalEntryLoadState({ status, reload }: JournalEntryLoadStateProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (status === JournalEntryDetailStatus.Loading) {
    return (
      <View style={styles.centeredState} accessibilityLabel={t('a11y.loadingEntry')}>
        <ActivityIndicator color={theme.primary} />
        <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
      </View>
    );
  }

  if (status === JournalEntryDetailStatus.NotFound) {
    return (
      <View style={styles.centeredState}>
        <ThemedText themeColor="textSecondary">{t('journal.detail.notFound')}</ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.centeredState}>
      <ThemedText themeColor="error">{LOAD_ENTRY_ERROR_MESSAGE}</ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('a11y.retry')}
        onPress={reload}
        style={({ pressed }) => [
          styles.secondaryButton,
          { borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
        ]}>
        <ThemedText type="smallBold">{t('common.retry')}</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centeredState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  secondaryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Spacing.two,
  },
});
