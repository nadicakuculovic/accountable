import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { COLOR_SCHEME_KEY } from '../../theme/tokens';
import { ThemeChoice } from './ThemeChoice';

const mode = () => document.documentElement.getAttribute('data-mantine-color-scheme');

/** A device whose setting the test can change, as `prefers-color-scheme` reports it. */
function fakeDevice(startsDark: boolean) {
  let dark = startsDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        media: query,
        get matches() {
          return dark;
        },
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
          listeners.add(listener),
        removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
  );
  return {
    turn(toDark: boolean) {
      dark = toDark;
      act(() => {
        for (const listener of listeners) listener({ matches: toDark } as MediaQueryListEvent);
      });
    },
  };
}

describe('ThemeChoice', () => {
  it('offers Light, Dark and System, with Light chosen in a new browser', () => {
    renderWithProviders(<ThemeChoice />);
    const choice = screen.getByRole('radiogroup', { name: 'Theme' });
    expect(choice).toBeInTheDocument();
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      'light',
      'dark',
      'auto',
    ]);
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(mode()).toBe('light');
  });

  it('has no lines between its segments (look.md)', () => {
    renderWithProviders(<ThemeChoice />);
    // Mantine draws a line between segments only on a control marked with-items-borders.
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).not.toHaveAttribute(
      'data-with-items-borders',
    );
  });

  it.each([
    ['Dark', 'dark', 'dark'],
    ['System', 'auto', 'light'],
  ])('picking %s saves "%s" and marks it chosen', async (label, saved, shown) => {
    const { user } = renderWithProviders(<ThemeChoice />);
    await user.click(screen.getByRole('radio', { name: label }));
    expect(screen.getByRole('radio', { name: label })).toBeChecked();
    expect(localStorage.getItem(COLOR_SCHEME_KEY)).toBe(saved);
    expect(mode()).toBe(shown);
  });

  it('picking Light after Dark makes the page light again', async () => {
    const { user } = renderWithProviders(<ThemeChoice />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(localStorage.getItem(COLOR_SCHEME_KEY)).toBe('light');
    expect(mode()).toBe('light');
  });

  it('shows the saved theme as chosen', () => {
    localStorage.setItem(COLOR_SCHEME_KEY, 'dark');
    renderWithProviders(<ThemeChoice />);
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(mode()).toBe('dark');
  });

  it('with System chosen, follows the device as it changes, both ways', async () => {
    const device = fakeDevice(true);
    const { user } = renderWithProviders(<ThemeChoice />);
    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(mode()).toBe('dark');

    device.turn(false);
    expect(mode()).toBe('light');
    device.turn(true);
    expect(mode()).toBe('dark');
  });

  it('with Dark or Light chosen, ignores the device', async () => {
    const device = fakeDevice(false);
    const { user } = renderWithProviders(<ThemeChoice />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    device.turn(false);
    expect(mode()).toBe('dark');

    await user.click(screen.getByRole('radio', { name: 'Light' }));
    device.turn(true);
    expect(mode()).toBe('light');
  });
});
