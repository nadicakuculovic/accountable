import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/render';
import { COLOR_SCHEME_KEY } from '../theme/tokens';
import { Sidebar } from './Sidebar';

const mode = () => document.documentElement.getAttribute('data-mantine-color-scheme');
const saved = () => localStorage.getItem(COLOR_SCHEME_KEY);

describe('Sidebar', () => {
  it('lists the five sections', () => {
    renderWithProviders(<Sidebar />);
    const links = screen.getAllByRole('link').map((link) => link.textContent);
    expect(links).toEqual(['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']);
  });
});

describe('the Dark mode switch', () => {
  it('is shown and off at first, in light mode', () => {
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
    expect(mode()).toBe('light');
  });

  it('turns dark mode on and saves the choice', async () => {
    const { user } = renderWithProviders(<Sidebar />);
    await user.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
    expect(mode()).toBe('dark');
    expect(saved()).toBe('dark');
  });

  it('turns dark mode off and saves that too', async () => {
    localStorage.setItem(COLOR_SCHEME_KEY, 'dark');
    const { user } = renderWithProviders(<Sidebar />);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(mode()).toBe('light');
    expect(saved()).toBe('light');
  });
});
