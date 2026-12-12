import { describe, expect, it } from '@jest/globals';

import { pressableOpacity } from '@/components/pressable-opacity';

describe('pressableOpacity', () => {
  it('returns full opacity when idle', () => {
    expect(pressableOpacity(false)).toBe(1);
  });

  it('dims while pressed', () => {
    expect(pressableOpacity(true)).toBe(0.85);
  });

  it('dims further when disabled regardless of pressed', () => {
    expect(pressableOpacity(false, true)).toBe(0.5);
    expect(pressableOpacity(true, true)).toBe(0.5);
  });
});
