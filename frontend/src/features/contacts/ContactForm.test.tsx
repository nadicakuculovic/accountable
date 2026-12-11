import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { ContactForm } from './ContactForm';

describe('ContactForm', () => {
  it('needs a name', async () => {
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} />);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
  });

  it('shows an error for a bad email', async () => {
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), 'Maya Chen');
    await user.type(dialog.getByRole('textbox', { name: 'Email' }), 'maya@');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
  });

  it('adds a lead by default, with empty fields sent as null', async () => {
    let body: unknown;
    server.use(
      http.post('/api/contacts', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 1, name: 'Maya Chen', status: 'lead' }, { status: 201 });
      }),
    );
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} organization={{ id: 4, name: 'Northwind' }} />);
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northwind');
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), 'Maya Chen');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(body).toEqual({ name: 'Maya Chen', email: null, phone: null, job_title: null, organization_id: 4, status: 'lead' }),
    );
  });
});
