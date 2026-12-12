import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FormFieldError } from '@/components/form-field-error';
import { pressableOpacity } from '@/components/pressable-opacity';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { MOODS, type Mood } from '@/domain/journal/journal-entry';
import { useTheme } from '@/hooks/use-theme';
import { translateMoodLabel } from '@/i18n/mood-label';

type MoodSelectorProps = {
  value: Mood;
  onChange: (mood: Mood) => void;
  errorMessage?: string;
  disabled?: boolean;
};

export function MoodSelector({
  value,
  onChange,
  errorMessage,
  disabled = false,
}: MoodSelectorProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <>
      <ThemedText type="smallBold" style={styles.label}>
        {t('journal.form.moodLabel')}
      </ThemedText>
      <View style={styles.moodRow}>
        {MOODS.map((option) => {
          const selected = option === value;
          const moodLabel = translateMoodLabel(t, option);
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              accessibilityLabel={t('a11y.moodOption', { mood: moodLabel })}
              disabled={disabled}
              onPress={() => onChange(option)}
              style={({ pressed }) => [
                styles.moodOption,
                {
                  borderColor: selected ? theme.selected : theme.border,
                  backgroundColor: selected ? theme.selected : theme.inputBackground,
                  opacity: pressableOpacity(pressed, disabled),
                },
              ]}>
              <ThemedText
                style={[styles.moodLabel, { color: selected ? theme.onSelected : theme.text }]}>
                {moodLabel}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      <FormFieldError message={errorMessage} />
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: Spacing.two,
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  moodOption: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moodLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 600,
  },
});
