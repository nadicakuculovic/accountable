import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { api } from '../api/client';
import { contactDeleteMessage } from '../lib/deleteMessage';
import { renderWithProviders } from '../test/render';
import { server } from '../test/server';
import { ConfirmDelete } from './ConfirmDelete';

function setup() {
  const deletes: string[] = [];
  server.use(
    http.get('/api/contacts/5', () => HttpResponse.json({ id: 5, name: 'Maya Chen', deal_count: 2, logged_activity_count: 9 })),
    http.delete('/api/contacts/5', ({ request }) => {
      deletes.push(request.url);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const onClose = vi.fn();
  const view = renderWithProviders(
    <ConfirmDelete
      opened
      onClose={onClose}
      title="Delete contact"
      messageKey={['contact', 5]}
      message={async () => {
        const contact = await api<{ name: string; deal_count: number; logged_activity_count: number }>('/api/contacts/5');
        return contactDeleteMessage(contact.name, contact.deal_count, contact.logged_activity_count);
      }}
      onConfirm={() => api('/api/contacts/5', { method: 'DELETE' })}
    />,
  );
  return { ...view, deletes, onClose };
}

describe('ConfirmDelete', () => {
  it('loads the counts and shows the right message', async () => {
    setup();
    expect(
      await screen.findByText(
        "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted.",
      ),
    ).toBeInTheDocument();
  });

  it('deletes nothing on Cancel', async () => {
    const { user, deletes, onClose } = setup();
    await screen.findByText(/Delete Maya Chen\?/);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(deletes).toEqual([]);
  });

  it('deletes on Delete', async () => {
    const { user, deletes, onClose } = setup();
    await screen.findByText(/Delete Maya Chen\?/);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deletes).toHaveLength(1));
    expect(onClose).toHaveBeenCalled();
  });
});
