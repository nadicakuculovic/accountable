import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { organization } from '../organizations/fixtures';
import { ContactForm } from './ContactForm';
import { contact } from './fixtures';

const MAYA = contact();

/** Opens the form on Maya Chen, with a PATCH handler that answers as given. */
function editMaya(answer: HttpResponseResolver) {
  server.use(http.patch('/api/contacts/5', answer));
  const onClose = vi.fn();
  const view = renderWithProviders(<ContactForm opened onClose={onClose} contact={MAYA} />);
  return { ...view, onClose, dialog: within(screen.getByRole('dialog')) };
}

// Longer text is pasted, not typed: every key re-renders the whole form, so typing it
// one key at a time takes much of a test's one-second limit.
describe('ContactForm', () => {
  it('needs a name', async () => {
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} />);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
  });

  it('shows an error for a bad email', async () => {
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste('Maya Chen');
    await user.click(dialog.getByRole('textbox', { name: 'Email' }));
    await user.paste('maya@');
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
    const { user } = renderWithProviders(
      <ContactForm opened onClose={() => {}} organization={{ id: 4, name: 'Northwind' }} />,
    );
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northwind');
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste('Maya Chen');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(body).toEqual({
        name: 'Maya Chen',
        email: null,
        phone: null,
        job_title: null,
        organization_id: 4,
        status: 'lead',
      }),
    );
  });

  it('chooses an organization from the matches the server finds', async () => {
    let body: unknown;
    server.use(
      http.get('/api/organizations', () =>
        HttpResponse.json({
          items: [organization(), organization({ id: 3, name: 'Harrow & Pike' })],
          total: 2,
          page: 1,
          page_size: 25,
        }),
      ),
      http.post('/api/contacts', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(contact({ organization_id: 3 }), { status: 201 });
      }),
    );
    const { user } = renderWithProviders(<ContactForm opened onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste('Maya Chen');
    await user.click(dialog.getByRole('combobox', { name: 'Organization' }));
    await user.click(await screen.findByRole('option', { name: 'Harrow & Pike' }));
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(body).toMatchObject({ organization_id: 3 }));
  });

  it('changes the status, sends only that, then closes', async () => {
    let body: unknown;
    const { user, dialog, onClose } = editMaya(async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...MAYA, status: 'customer' });
    });
    expect(dialog.getByRole('radio', { name: 'Lead' })).toBeChecked();
    await user.click(dialog.getByRole('radio', { name: 'Customer' }));
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact saved')).toBeInTheDocument();
    expect(body).toEqual({ status: 'customer' });
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the server's message under its field", async () => {
    const { user, dialog, onClose } = editMaya(() =>
      HttpResponse.json(
        {
          detail: [
            { loc: ['body', 'phone'], msg: 'Use 50 characters or fewer', type: 'value_error' },
          ],
        },
        { status: 422 },
      ),
    );
    await user.click(dialog.getByRole('textbox', { name: 'Phone' }));
    await user.paste(' ext 4');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByText('Use 50 characters or fewer')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Phone' })).toHaveAttribute('aria-invalid', 'true');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says when the save fails, and stays open', async () => {
    const { user, dialog, onClose } = editMaya(() =>
      HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
    );
    await user.click(dialog.getByRole('textbox', { name: 'Phone' }));
    await user.paste(' ext 4');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('That didn’t save. Try again.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
