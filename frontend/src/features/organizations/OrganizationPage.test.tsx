import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/server';
import { renderWithProviders } from '../../test/render';
import { OrganizationPage } from './OrganizationPage';

const TIME = '2026-01-05T09:00:00Z';

const organization = {
  id: 7,
  name: 'Northwind Logistics',
  website: null,
  industry: 'Logistics',
  notes: null,
  contact_count: 0,
  deal_count: 0,
  created_at: TIME,
  updated_at: TIME,
};

function contact(id: number) {
  return {
    id,
    name: `Person ${id}`,
    email: null,
    phone: null,
    job_title: null,
    organization_id: 7,
    organization_name: 'Northwind Logistics',
    status: 'lead',
    created_at: TIME,
    updated_at: TIME,
  };
}

/** An organization with this many contacts, and no deals. */
function serve(contactTotal: number) {
  server.use(
    http.get('/api/organizations/7', () => HttpResponse.json({ ...organization, contact_count: contactTotal })),
    http.get('/api/contacts', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const size = Number(params.get('page_size') ?? 25);
      const count = params.get('organization_id') === '7' ? contactTotal : 0;
      const items = Array.from({ length: Math.min(size, count) }, (_, index) => contact(index + 1));
      return HttpResponse.json({ items, total: count, page: 1, page_size: size });
    }),
    http.get('/api/deals', () => HttpResponse.json({ items: [], total: 0, page: 1, page_size: 100 })),
  );
}

const open = () => renderWithProviders(<OrganizationPage />, { route: '/organizations/7', path: '/organizations/:id' });

describe('OrganizationPage', () => {
  it('says when its contacts list shows only some of them', async () => {
    serve(140);
    open();
    expect(await screen.findByText('Person 100')).toBeInTheDocument();
    expect(screen.getByText('Showing 100 of 140')).toBeInTheDocument();
  });

  it('adds nothing when every contact is listed', async () => {
    serve(3);
    open();
    expect(await screen.findByText('Person 3')).toBeInTheDocument();
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
  });
});
