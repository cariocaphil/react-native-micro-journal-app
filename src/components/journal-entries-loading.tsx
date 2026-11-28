import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function JournalEntriesLoading() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.centeredState} accessibilityLabel={t('a11y.loadingEntries')}>
      <ActivityIndicator color={theme.primary} />
      <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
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
});
