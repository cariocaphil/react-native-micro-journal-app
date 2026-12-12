import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppearancePreferenceSelector } from '@/components/appearance-preference-selector';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAppearancePreference } from '@/theme/appearance-preference-provider';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { preference, setPreference } = useAppearancePreference();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {t('settings.title')}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.intro}>
          {t('settings.appearance.description')}
        </ThemedText>
        <ThemedText type="smallBold" style={styles.sectionLabel}>
          {t('settings.appearance.title')}
        </ThemedText>
        <AppearancePreferenceSelector value={preference} onChange={setPreference} />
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
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
  },
  intro: {
    marginTop: Spacing.two,
    marginBottom: Spacing.four,
  },
  sectionLabel: {
    marginBottom: Spacing.two,
  },
});
