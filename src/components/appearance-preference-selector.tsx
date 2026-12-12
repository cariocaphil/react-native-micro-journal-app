import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { pressableOpacity } from '@/components/pressable-opacity';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  APPEARANCE_PREFERENCES,
  type AppearancePreference,
} from '@/theme/appearance-preference';

type AppearancePreferenceSelectorProps = {
  value: AppearancePreference;
  onChange: (preference: AppearancePreference) => void;
};

const PREFERENCE_LABEL_KEYS = {
  system: 'settings.appearance.system',
  light: 'settings.appearance.light',
  dark: 'settings.appearance.dark',
} as const;

const PREFERENCE_A11Y_KEYS = {
  system: 'a11y.appearanceSystem',
  light: 'a11y.appearanceLight',
  dark: 'a11y.appearanceDark',
} as const;

export function AppearancePreferenceSelector({
  value,
  onChange,
}: AppearancePreferenceSelectorProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('a11y.appearanceOptions')}
      style={styles.list}>
      {APPEARANCE_PREFERENCES.map((option) => {
        const selected = option === value;

        const optionStyle = ({ pressed }: { pressed: boolean }) => [
          styles.option,
          {
            borderColor: selected ? theme.selected : theme.border,
            backgroundColor: selected ? theme.surface : theme.background,
            opacity: pressableOpacity(pressed),
          },
        ];

        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(PREFERENCE_A11Y_KEYS[option])}
            onPress={() => onChange(option)}
            style={optionStyle}>
            <ThemedText type="smallBold" style={styles.optionLabel}>
              {t(PREFERENCE_LABEL_KEYS[option])}
            </ThemedText>
            {selected ? (
              <ThemedText
                themeColor="selected"
                type="smallBold"
                importantForAccessibility="no">
                {t('settings.appearance.selected')}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
  option: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  optionLabel: {
    flexShrink: 1,
  },
});
