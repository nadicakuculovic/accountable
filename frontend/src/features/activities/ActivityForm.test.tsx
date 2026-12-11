import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { ActivityForm } from './ActivityForm';

let posted: unknown[] = [];

beforeEach(() => {
  posted = [];
  server.use(
    http.get('/api/deals', () =>
      HttpResponse.json({ items: [{ id: 31, name: 'Fleet telematics rollout' }], total: 1, page: 1, page_size: 100 }),
    ),
    http.post('/api/activities', async ({ request }) => {
      posted.push(await request.json());
      return HttpResponse.json({ id: 1 }, { status: 201 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const form = () => within(screen.getByRole('form', { name: 'Log activity' }));

describe('ActivityForm', () => {
  it("offers the contact's deals on a contact's page, without the main-contact note", async () => {
    renderWithProviders(<ActivityForm scope={{ kind: 'contact', contactId: 5 }} onClose={() => {}} />);
    expect(form().getByRole('combobox', { name: 'Deal' })).toBeInTheDocument();
    expect(form().queryByText(/main contact/)).not.toBeInTheDocument();
  });

  it("notes the main contact on a deal's page, without a deal choice", () => {
    renderWithProviders(
      <ActivityForm scope={{ kind: 'deal', dealId: 31, mainContact: { id: 5, name: 'Maya Chen' } }} onClose={() => {}} />,
    );
    expect(form().getByText("This will also show on Maya Chen's timeline, as the deal's main contact.")).toBeInTheDocument();
    expect(form().queryByRole('combobox', { name: 'Deal' })).not.toBeInTheDocument();
  });

  it('defaults "When it happened" to now, and leaves it to the server when unchanged', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 11, 14, 30) });
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ActivityForm scope={{ kind: 'contact', contactId: 5 }} onClose={onClose} />);
    expect(form().getByRole('button', { name: 'When it happened' })).toHaveTextContent('Dec 11, 2026, 2:30 PM');

    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await form().findByText('Enter a description')).toBeInTheDocument();

    await user.click(form().getByText('Call'));
    await user.type(form().getByRole('textbox', { name: 'Description' }), '  Talked through the quote ');
    await user.click(form().getByRole('combobox', { name: 'Deal' }));
    await user.click(await screen.findByRole('option', { name: 'Fleet telematics rollout' }));
    await user.click(form().getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(posted).toEqual([
      { logged_on: 'contact', contact_id: 5, deal_id: 31, type: 'call', description: 'Talked through the quote', follow_up_date: null },
    ]);
  });
});
