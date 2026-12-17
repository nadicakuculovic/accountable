import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/render';
import { Sidebar } from './Sidebar';

describe('Sidebar', () => {
  it('lists the five sections', () => {
    renderWithProviders(<Sidebar />);
    const links = screen.getAllByRole('link').map((link) => link.textContent);
    expect(links).toEqual(['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']);
  });

  it('has no Dark mode switch: the theme is in the user menu', () => {
    renderWithProviders(<Sidebar />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByText('Dark mode')).not.toBeInTheDocument();
  });
});
