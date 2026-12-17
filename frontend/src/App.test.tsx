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
const ADDRESSES = [
  '/',
  '/organizations',
  '/organizations/4',
  '/contacts',
  '/contacts/1',
  '/deals',
  '/deals/31',
  '/pipeline',
  UNKNOWN_ADDRESS,
];

const sidebar = () => within(screen.getByRole('navigation', { name: 'Sections' }));
const findSidebar = async () => within(await screen.findByRole('navigation', { name: 'Sections' }));

describe('App', () => {
  it.each(ADDRESSES)('shows the sign-in screen at %s while signed out', async (route) => {
    const { location } = renderWithProviders(<App />, { route });
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument();
    expect(location().pathname).toBe(route);
  });

  it('shows the name Accountable and the five sections in the sidebar', async () => {
    renderWithProviders(<App />, { route: UNKNOWN_ADDRESS, signedIn: true });
    const links = (await findSidebar()).getAllByRole('link');
    expect(screen.getByText('Accountable')).toBeInTheDocument();
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(
      SECTIONS.map(({ name, href }) => [name, href]),
    );
  });

  it('shows "Page not found" at an unknown address, with the top bar and a link to the dashboard', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    const { user, location } = renderWithProviders(<App />, {
      route: UNKNOWN_ADDRESS,
      signedIn: true,
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(sidebar().queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
    // The top bar is on every page, this one included.
    expect(
      within(screen.getByRole('search')).getByRole('combobox', { name: 'Search' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }));
    expect(location().pathname).toBe('/');
    expect(await screen.findByText('Friday, Dec 11, 2026')).toBeInTheDocument();
    expect(sidebar().getByRole('link', { current: 'page' })).toHaveTextContent('Dashboard');
  });

  it('highlights the current section, also on one of its records', async () => {
    renderWithProviders(<App />, { route: '/contacts/not-a-number', signedIn: true });
    expect((await findSidebar()).getByRole('link', { current: 'page' })).toHaveTextContent(
      'Contacts',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      "This contact doesn't exist. It may have been deleted.",
    );
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute(
      'href',
      '/contacts',
    );
  });
});
