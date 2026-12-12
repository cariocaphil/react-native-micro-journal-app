/** Shared pressed/disabled opacity for themed option rows. */
export function pressableOpacity(pressed: boolean, disabled = false): number {
  if (disabled) {
    return 0.5;
  }
  return pressed ? 0.85 : 1;
}
