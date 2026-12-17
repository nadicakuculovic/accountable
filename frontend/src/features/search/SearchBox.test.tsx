import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { acmeResults, NO_MATCHES } from './fixtures';
import type { SearchResults } from './api';
import { SEARCH_DELAY_MS, SearchBox } from './SearchBox';

let asked: string[] = [];
let answers: Record<string, SearchResults> = {};

beforeEach(() => {
  asked = [];
  answers = { acme: acmeResults() };
  server.use(
    http.get('/api/search', ({ request }) => {
      const q = new URL(request.url).searchParams.get('q') ?? '';
      asked.push(q);
      return HttpResponse.json(answers[q] ?? NO_MATCHES);
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const box = () => screen.getByRole('combobox', { name: 'Search' });
const listbox = () => screen.queryByRole('listbox');
const option = (name: string | RegExp) => screen.getByRole('option', { name });

/** Types into the box and waits for the dropdown with the matches. */
async function searchFor(text: string) {
  const rendered = renderWithProviders(<SearchBox />, { route: '/pipeline' });
  await rendered.user.type(box(), text);
  await screen.findByRole('listbox');
  return rendered;
}

describe('SearchBox', () => {
  it('is a combobox with its placeholder, and asks nothing while empty', () => {
    renderWithProviders(<SearchBox />);
    expect(box()).toHaveAttribute('placeholder', 'Search organizations, contacts and deals');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(listbox()).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it('asks nothing until a quarter of a second after typing stops', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    renderWithProviders(<SearchBox />);
    fireEvent.change(box(), { target: { value: 'ac' } });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS - 50));
    fireEvent.change(box(), { target: { value: ' acme ' } });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS - 1));
    expect(asked).toEqual([]);

    await act(() => vi.advanceTimersByTimeAsync(1));
    await vi.waitFor(() => expect(asked).toEqual(['acme']));
  });

  it('shows the groups in order under their headings, each match with its details', async () => {
    answers.acme = acmeResults({ contacts: { items: [], total: 0 } });
    await searchFor('acme');
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    expect(box()).toHaveAttribute('aria-controls', listbox()!.id);
    // An empty group is left out.
    const groups = within(listbox()!).getAllByRole('group');
    expect(groups.map((group) => group.getAttribute('aria-labelledby'))).toHaveLength(2);
    expect(groups.map((group) => group.firstChild?.textContent)).toEqual([
      'Organizations',
      'Deals',
    ]);

    expect(
      within(groups[0])
        .getAllByRole('option')
        .map((item) => item.textContent),
    ).toEqual(['Acme LogisticsLogistics']);
    expect(
      within(groups[1])
        .getAllByRole('option')
        .map((item) => item.textContent),
    ).toEqual([
      'Acme renewalAcme Logistics · Proposal',
      // No organization, so only the stage.
      'Acme pilotWon',
    ]);
  });

  it('ends a group that has more matches with "See all", which opens its table searched for the text', async () => {
    const { user, location } = await searchFor('acme');
    const contacts = screen.getByRole('group', { name: 'Contacts' });
    const lines = within(contacts).getAllByRole('option');
    expect(lines).toHaveLength(6);
    expect(lines[1]).toHaveTextContent(/^Dana Acmeson$/);
    expect(lines[5]).toHaveTextContent('See all contacts matching "acme"');
    expect(within(screen.getByRole('group', { name: 'Deals' })).queryByText(/See all/)).toBeNull();

    await user.click(lines[5]);
    expect(location().pathname).toBe('/contacts');
    expect(location().search).toBe('?q=acme');
    expect(box()).toHaveValue('');
    expect(listbox()).not.toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    await searchFor('zzz');
    expect(screen.getByText('No matches for "zzz"')).toBeInTheDocument();
    expect(screen.queryAllByRole('option')).toEqual([]);
  });

  it('keeps the last matches while new ones load', async () => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.get('/api/search', async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? '';
        asked.push(q);
        if (q === 'acme z') await held;
        return HttpResponse.json(answers[q] ?? NO_MATCHES);
      }),
    );
    const { user } = await searchFor('acme');
    await user.type(box(), ' z');
    await waitFor(() => expect(asked).toContain('acme z'));
    expect(option(/^Acme Logistics/)).toBeInTheDocument();

    release();
    expect(await screen.findByText('No matches for "acme z"')).toBeInTheDocument();
  });

  it('opens a match picked with the arrow keys and Enter, across the groups, and clears the box', async () => {
    const { user, location } = await searchFor('acme');
    await user.keyboard('{ArrowDown}');
    expect(option(/^Acme Logistics/)).toHaveAttribute('data-combobox-selected');
    await user.keyboard('{ArrowDown}');
    expect(option(/^Acme Buyer/)).toHaveAttribute('data-combobox-selected');
    expect(box()).toHaveAttribute('aria-activedescendant', option(/^Acme Buyer/).id);
    await user.keyboard('{ArrowUp}');
    expect(option(/^Acme Logistics/)).toHaveAttribute('data-combobox-selected');

    await user.keyboard('{Enter}');
    expect(location().pathname).toBe('/organizations/4');
    expect(box()).toHaveValue('');
    expect(listbox()).not.toBeInTheDocument();
  });

  it('opens a match that is clicked', async () => {
    const { user, location } = await searchFor('acme');
    await user.click(option(/^Acme renewal/));
    expect(location().pathname).toBe('/deals/31');
    expect(box()).toHaveValue('');
  });

  it('closes on Esc and keeps the text, and typing opens it again', async () => {
    const { user } = await searchFor('acme');
    await user.keyboard('{Escape}');
    expect(listbox()).not.toBeInTheDocument();
    expect(box()).toHaveValue('acme');
    expect(box()).toHaveAttribute('aria-expanded', 'false');

    await user.type(box(), 'x');
    expect(await screen.findByText('No matches for "acmex"')).toBeInTheDocument();
  });

  it('closes on a click outside and keeps the text', async () => {
    const { user } = await searchFor('acme');
    await user.click(document.body);
    await waitFor(() => expect(listbox()).not.toBeInTheDocument());
    expect(box()).toHaveValue('acme');
  });

  it('empties the box and closes the dropdown with the clear button', async () => {
    const { user } = await searchFor('acme');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(box()).toHaveValue('');
    expect(listbox()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });
});
