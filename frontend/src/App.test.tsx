import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { App } from './App';
import { DASHBOARD } from './features/dashboard/fixtures';
import { renderWithProviders } from './test/render';
import { server } from './test/server';

const SECTIONS = [
  { name: 'Dashboard', href: '/' },
  { name: 'Organizations', href: '/organizations' },
  { name: 'Contacts', href: '/contacts' },
  { name: 'Deals', href: '/deals' },
  { name: 'Pipeline', href: '/pipeline' },
];
const UNKNOWN_ADDRESS = '/no/such/page';

const sidebar = () => within(screen.getByRole('navigation', { name: 'Sections' }));

describe('App', () => {
  it('shows the name Accountable and the five sections in the sidebar', () => {
    renderWithProviders(<App />, { route: UNKNOWN_ADDRESS });
    expect(screen.getByText('Accountable')).toBeInTheDocument();
    const links = sidebar().getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(
      SECTIONS.map(({ name, href }) => [name, href]),
    );
  });

  it('shows "Page not found" at an unknown address, with a link to the dashboard', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    const { user, location } = renderWithProviders(<App />, { route: UNKNOWN_ADDRESS });
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(sidebar().queryByRole('link', { current: 'page' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }));
    expect(location().pathname).toBe('/');
    expect(await screen.findByText('Friday, Dec 11, 2026')).toBeInTheDocument();
    expect(sidebar().getByRole('link', { current: 'page' })).toHaveTextContent('Dashboard');
  });

  it('highlights the current section, also on one of its records', () => {
    renderWithProviders(<App />, { route: '/contacts/not-a-number' });
    expect(sidebar().getByRole('link', { current: 'page' })).toHaveTextContent('Contacts');
    expect(screen.getByRole('alert')).toHaveTextContent(
      "This contact doesn't exist. It may have been deleted.",
    );
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute(
      'href',
      '/contacts',
    );
  });
});
