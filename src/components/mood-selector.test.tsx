import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { MoodSelector } from '@/components/mood-selector';
import { MOODS } from '@/domain/journal/journal-entry';

describe('MoodSelector', () => {
  it('renders a button for every mood with the current selection marked', async () => {
    await render(<MoodSelector value="okay" onChange={jest.fn()} />);

    expect(screen.getByText('Mood')).toBeTruthy();
    expect(screen.getByLabelText('Mood Great')).toBeTruthy();
    expect(screen.getByLabelText('Mood Good')).toBeTruthy();
    expect(screen.getByLabelText('Mood Okay')).toBeTruthy();
    expect(screen.getByLabelText('Mood Bad')).toBeTruthy();
    expect(screen.getByLabelText('Mood Awful')).toBeTruthy();
    expect(MOODS).toHaveLength(5);
    expect(screen.getByLabelText('Mood Okay')).toBeSelected();
    expect(screen.getByLabelText('Mood Good')).not.toBeSelected();
  });

  it('calls onChange with the pressed mood', async () => {
    const onChange = jest.fn();
    await render(<MoodSelector value="okay" onChange={onChange} />);

    await fireEvent.press(screen.getByLabelText('Mood Great'));

    expect(onChange).toHaveBeenCalledWith('great');
  });

  it('shows a validation error when provided', async () => {
    await render(
      <MoodSelector value="okay" onChange={jest.fn()} errorMessage="Select a mood." />,
    );

    expect(screen.getByText('Select a mood.')).toBeTruthy();
  });

  it('disables mood buttons and ignores presses when disabled', async () => {
    const onChange = jest.fn();
    await render(<MoodSelector value="okay" onChange={onChange} disabled />);

    const moodButton = screen.getByLabelText('Mood Good');
    expect(moodButton).toBeDisabled();

    await fireEvent.press(moodButton);
    expect(onChange).not.toHaveBeenCalled();
  });

});
