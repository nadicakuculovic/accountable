import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { ApiError, api } from '../api/client';
import { contactDeleteMessage } from '../lib/deleteMessage';
import { renderWithProviders } from '../test/render';
import { server } from '../test/server';
import { ConfirmDelete } from './ConfirmDelete';

const ACTIVITY_MESSAGE = 'Delete this call?';
const LOCKED_MESSAGE = "Stage-change entries can't be edited or deleted";

function renderConfirm({
  message = ACTIVITY_MESSAGE,
  onConfirm = () => Promise.resolve(),
}: {
  message?: string | (() => Promise<string>);
  onConfirm?: () => Promise<unknown>;
}) {
  const onClose = vi.fn();
  const view = renderWithProviders(
    <ConfirmDelete
      opened
      onClose={onClose}
      title="Delete activity"
      message={message}
      onConfirm={onConfirm}
    />,
  );
  const dialog = () => within(screen.getByRole('dialog', { name: 'Delete activity' }));
  return { ...view, onClose, dialog };
}

function setup() {
  const deletes: string[] = [];
  server.use(
    http.get('/api/contacts/5', () =>
      HttpResponse.json({ id: 5, name: 'Maya Chen', deal_count: 2, logged_activity_count: 9 }),
    ),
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
        const contact = await api<{
          name: string;
          deal_count: number;
          logged_activity_count: number;
        }>('/api/contacts/5');
        return contactDeleteMessage(
          contact.name,
          contact.deal_count,
          contact.logged_activity_count,
        );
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

  it('shows a fixed message straight away', async () => {
    const { dialog } = renderConfirm({});
    expect(await dialog().findByText(ACTIVITY_MESSAGE)).toBeInTheDocument();
    expect(dialog().getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it("says when it can't load what the delete affects, and won't delete", async () => {
    const { dialog } = renderConfirm({
      message: () => Promise.reject(new ApiError('server', 500, 'Server error')),
    });
    expect(
      await dialog().findByText('Couldn’t load what this delete affects. Try again.'),
    ).toBeInTheDocument();
    expect(dialog().getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it("stays open with the server's reason when the delete is refused", async () => {
    const { user, dialog, onClose } = renderConfirm({
      onConfirm: () => Promise.reject(new ApiError('conflict', 409, LOCKED_MESSAGE)),
    });
    await user.click(dialog().getByRole('button', { name: 'Delete' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent(LOCKED_MESSAGE);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('gives a plain reason when the delete fails unexpectedly, and clears it on Cancel', async () => {
    const { user, dialog, onClose } = renderConfirm({
      onConfirm: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    await user.click(dialog().getByRole('button', { name: 'Delete' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('The delete failed. Try again.');
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog().queryByRole('alert')).not.toBeInTheDocument();
  });

  it("can't be closed while the delete is under way", async () => {
    let finish = () => {};
    const deleting = new Promise<void>((resolve) => (finish = resolve));
    const { user, dialog, onClose } = renderConfirm({ onConfirm: () => deleting });
    await user.click(dialog().getByRole('button', { name: 'Delete' }));
    expect(dialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
