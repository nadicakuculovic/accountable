import { SegmentedControl, useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { THEME_CHOICE_VARIANT } from '../../theme/theme';

const THEMES: { value: MantineColorScheme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  // Mantine's `auto` follows the device's setting, and changes with it.
  { value: 'auto', label: 'System' },
];

const isTheme = (value: string): value is MantineColorScheme =>
  THEMES.some((theme) => theme.value === value);

/**
 * Light, Dark or System, side by side, with no lines between them (look.md). Mantine applies the
 * choice at once and saves it.
 */
export function ThemeChoice() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <SegmentedControl
      aria-label="Theme"
      variant={THEME_CHOICE_VARIANT}
      withItemsBorders={false}
      fullWidth
      data={THEMES}
      value={colorScheme}
      onChange={(value) => {
        if (isTheme(value)) setColorScheme(value);
      }}
    />
  );
}
