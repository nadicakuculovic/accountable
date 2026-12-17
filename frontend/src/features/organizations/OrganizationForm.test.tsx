import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { organization } from './fixtures';
import { OrganizationForm } from './OrganizationForm';

const NORTHWIND = organization();

beforeEach(() => {
  server.use(
    http.get('/api/organizations/industries', () => HttpResponse.json(['Retail', 'Software'])),
  );
});

/** Opens the form on Northwind, with a PATCH handler that answers as given. */
function editNorthwind(answer: HttpResponseResolver) {
  server.use(http.patch('/api/organizations/7', answer));
  const onClose = vi.fn();
  const view = renderWithProviders(
    <OrganizationForm opened onClose={onClose} organization={NORTHWIND} />,
  );
  return { ...view, onClose, dialog: within(screen.getByRole('dialog')) };
}

// Longer text is pasted, not typed: every key re-renders the whole form, so typing it
// one key at a time takes much of a test's one-second limit.
describe('OrganizationForm', () => {
  it('needs a name', async () => {
    const { user } = renderWithProviders(<OrganizationForm opened onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), '   ');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
  });

  it('adds an organization from a suggested industry, with empty fields sent as null', async () => {
    let body: unknown;
    server.use(
      http.post('/api/organizations', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(organization({ id: 9 }), { status: 201 });
      }),
    );
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const { user } = renderWithProviders(
      <OrganizationForm opened onClose={onClose} onSaved={onSaved} />,
    );
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('textbox', { name: 'Name' }));
    await user.paste(' Brightline Freight ');
    await user.click(dialog.getByRole('combobox', { name: 'Industry' }));
    await user.click(await screen.findByRole('option', { name: 'Software' }));
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Organization added')).toBeInTheDocument();
    expect(body).toEqual({
      name: 'Brightline Freight',
      website: null,
      industry: 'Software',
      notes: null,
    });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }));
    expect(onClose).toHaveBeenCalled();
  });

  it('sends only the fields that changed', async () => {
    let body: unknown;
    const { user, dialog, onClose } = editNorthwind(async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(NORTHWIND);
    });
    await user.click(dialog.getByRole('textbox', { name: 'Notes' }));
    await user.paste('Ships from two depots');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(body).toEqual({ notes: 'Ships from two depots' });
    expect(screen.getByText('Organization saved')).toBeInTheDocument();
  });

  it("shows the server's message under its field", async () => {
    const { user, dialog, onClose } = editNorthwind(() =>
      HttpResponse.json(
        {
          detail: [
            { loc: ['body', 'website'], msg: 'Use 500 characters or fewer', type: 'value_error' },
          ],
        },
        { status: 422 },
      ),
    );
    await user.click(dialog.getByRole('textbox', { name: 'Website' }));
    await user.paste('/about');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByText('Use 500 characters or fewer')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Website' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says when the save fails, and stays open', async () => {
    const { user, dialog, onClose } = editNorthwind(() =>
      HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
    );
    await user.click(dialog.getByRole('textbox', { name: 'Website' }));
    await user.paste('/about');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('That didn’t save. Try again.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
