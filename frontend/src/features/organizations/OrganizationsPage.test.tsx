import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { organization } from './fixtures';
import { OrganizationsPage } from './OrganizationsPage';

const PAGE_SIZE = 25;
const NORTHWIND = organization({ contact_count: 4, deal_count: 3 });
const HARROW = organization({
  id: 3,
  name: 'Harrow & Pike',
  website: null,
  industry: 'Retail',
});
const INDUSTRIES = ['Logistics', 'Retail', 'Software'];

type Sent = { method: string; path: string; body?: unknown };

let sent: Sent[] = [];

beforeEach(() => {
  sent = [];
  server.use(
    http.get('/api/organizations', () => {
      const items = [HARROW, NORTHWIND];
      return HttpResponse.json({ items, total: items.length, page: 1, page_size: PAGE_SIZE });
    }),
    http.get('/api/organizations/industries', () => HttpResponse.json(INDUSTRIES)),
    http.get('/api/organizations/7', () => HttpResponse.json(NORTHWIND)),
    http.post('/api/organizations', async ({ request }) => {
      const body = await request.json();
      sent.push({ method: 'POST', path: '/api/organizations', body });
      return HttpResponse.json(organization({ id: 9, name: 'Brightline Freight' }), {
        status: 201,
      });
    }),
    http.patch('/api/organizations/:id', async ({ request }) => {
      const body = await request.json();
      sent.push({ method: 'PATCH', path: new URL(request.url).pathname, body });
      return HttpResponse.json(NORTHWIND);
    }),
    http.delete('/api/organizations/:id', ({ request }) => {
      sent.push({ method: 'DELETE', path: new URL(request.url).pathname });
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

const open = (route = '/organizations') => renderWithProviders(<OrganizationsPage />, { route });
const northwindRow = () => screen.findByRole('row', { name: /Northwind Logistics/ });

// Text is pasted into the form, not typed: every key re-renders the whole form, so typing
// it one key at a time takes much of a test's one-second limit.
describe('OrganizationsPage', () => {
  it('lists organizations with their industry, website link and counts', async () => {
    open();
    const row = within(await northwindRow());
    expect(row.getByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute(
      'href',
      '/organizations/7',
    );
    const website = row.getByRole('link', { name: 'northwind.test' });
    expect(website).toHaveAttribute('href', 'https://northwind.test');
    expect(website).toHaveAttribute('target', '_blank');
    expect(row.getByText('Logistics')).toBeInTheDocument();
    expect(row.getByText('4')).toBeInTheDocument();
    expect(row.getByText('3')).toBeInTheDocument();
    const harrow = within(screen.getByRole('row', { name: /Harrow & Pike/ }));
    expect(harrow.getAllByRole('link')).toHaveLength(1);
  });

  it('opens an organization when its row is clicked', async () => {
    const { user, location } = open();
    await user.click(within(await northwindRow()).getByText('Logistics'));
    expect(location().pathname).toBe('/organizations/7');
  });

  it('adds an organization from the header, suggesting industries already in use', async () => {
    const { user } = open();
    await northwindRow();
    await user.click(screen.getByRole('button', { name: 'Add organization' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add organization' }));
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste('Brightline Freight');
    await user.click(dialog.getByRole('combobox', { name: 'Industry' }));
    await user.click(await screen.findByRole('option', { name: 'Logistics' }));
    await user.click(dialog.getByRole('textbox', { name: 'Website' }));
    await user.paste('brightline.test');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Organization added')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/api/organizations',
        body: {
          name: 'Brightline Freight',
          website: 'brightline.test',
          industry: 'Logistics',
          notes: null,
        },
      },
    ]);
  });

  it('with no organizations yet, offers to add one', async () => {
    server.use(
      http.get('/api/organizations', () =>
        HttpResponse.json({ items: [], total: 0, page: 1, page_size: PAGE_SIZE }),
      ),
    );
    const { user } = open();
    const emptyState = within((await screen.findByText('No organizations yet')).parentElement!);
    await user.click(emptyState.getByRole('button', { name: 'Add organization' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add organization' }));
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edits an organization from its row, sending only what changed', async () => {
    const { user } = open();
    await user.click(
      within(await northwindRow()).getByRole('button', { name: 'Edit Northwind Logistics' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit organization' }));
    const website = dialog.getByRole('textbox', { name: 'Website' });
    expect(website).toHaveValue('northwind.test');
    await user.clear(website);
    await user.click(website);
    await user.paste('https://northwind.example');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Organization saved')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: 'PATCH',
        path: '/api/organizations/7',
        body: { website: 'https://northwind.example' },
      },
    ]);
  });

  it('deletes an organization after saying its contacts and deals will stay', async () => {
    const { user } = open();
    await user.click(
      within(await northwindRow()).getByRole('button', { name: 'Delete Northwind Logistics' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete organization' }));
    expect(
      await dialog.findByText(
        'Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization.',
      ),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/organizations/7' }]);
  });

  it("offers Retry when the server can't be reached", async () => {
    server.use(http.get('/api/organizations', () => HttpResponse.error(), { once: true }));
    const { user } = open();
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await northwindRow()).toBeInTheDocument();
  });
});
