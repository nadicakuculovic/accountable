import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import dayjs from 'dayjs';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { ActivityForm, EditActivityDialog } from './ActivityForm';
import type { Activity } from './api';
import { activity } from './fixtures';

const FLEET = { id: 31, name: 'Fleet telematics rollout' };
const KIOSKS = { id: 32, name: 'Kiosk refresh' };
const DEAL_PAGE_SIZE = 100;
const SAVE_FAILED = 'That didn’t save. Try again.';
// The day picker names each day like this.
const DAY_LABEL = 'D MMMM YYYY';

const onDeal = { kind: 'deal' as const, dealId: FLEET.id, mainContact: null };
const onContact = { kind: 'contact' as const, contactId: 5 };

let posted: unknown[] = [];
let patched: unknown[] = [];

function dealsAnswer(items: { id: number; name: string }[]) {
  return HttpResponse.json({ items, total: items.length, page: 1, page_size: DEAL_PAGE_SIZE });
}

beforeEach(() => {
  posted = [];
  patched = [];
  server.use(
    http.get('/api/deals', () => dealsAnswer([FLEET, KIOSKS])),
    http.post('/api/activities', async ({ request }) => {
      posted.push(await request.json());
      return HttpResponse.json({ id: 1 }, { status: 201 });
    }),
    http.patch('/api/activities/:id', async ({ request }) => {
      patched.push(await request.json());
      return HttpResponse.json(activity({}));
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const form = () => within(screen.getByRole('form', { name: 'Log activity' }));

// Longer text is pasted, not typed: every key re-renders the whole form, so typing it
// one key at a time takes much of a test's one-second limit.
describe('ActivityForm', () => {
  it("offers the contact's deals on a contact's page, without the main-contact note", async () => {
    renderWithProviders(
      <ActivityForm scope={{ kind: 'contact', contactId: 5 }} onClose={() => {}} />,
    );
    expect(form().getByRole('combobox', { name: 'Deal' })).toBeInTheDocument();
    expect(form().queryByText(/main contact/)).not.toBeInTheDocument();
  });

  it("notes the main contact on a deal's page, without a deal choice", () => {
    renderWithProviders(
      <ActivityForm
        scope={{ kind: 'deal', dealId: 31, mainContact: { id: 5, name: 'Maya Chen' } }}
        onClose={() => {}}
      />,
    );
    expect(
      form().getByText("This will also show on Maya Chen's timeline, as the deal's main contact."),
    ).toBeInTheDocument();
    expect(form().queryByRole('combobox', { name: 'Deal' })).not.toBeInTheDocument();
  });

  it('defaults "When it happened" to now, and leaves it to the server when unchanged', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 11, 14, 30) });
    const onClose = vi.fn();
    const { user } = renderWithProviders(
      <ActivityForm scope={{ kind: 'contact', contactId: 5 }} onClose={onClose} />,
    );
    expect(form().getByRole('button', { name: 'When it happened' })).toHaveTextContent(
      'Dec 11, 2026, 2:30 PM',
    );

    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await form().findByText('Enter a description')).toBeInTheDocument();

    await user.click(form().getByText('Call'));
    await user.click(form().getByRole('textbox', { name: 'Description' }));
    await user.paste('  Talked through the quote ');
    await user.click(form().getByRole('combobox', { name: 'Deal' }));
    await user.click(await screen.findByRole('option', { name: 'Fleet telematics rollout' }));
    await user.click(form().getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(posted).toEqual([
      {
        logged_on: 'contact',
        contact_id: 5,
        deal_id: 31,
        type: 'call',
        description: 'Talked through the quote',
        follow_up_date: null,
      },
    ]);
  });

  it('says when the contact has no deals to tie it to', async () => {
    server.use(http.get('/api/deals', () => dealsAnswer([])));
    renderWithProviders(<ActivityForm scope={onContact} onClose={() => {}} />);
    const deal = form().getByRole('combobox', { name: 'Deal' });
    await waitFor(() => expect(deal).toHaveAttribute('placeholder', 'They have no deals'));
    expect(deal).toBeDisabled();
  });

  it("says it shows only on the deal's timeline when the deal has no main contact", () => {
    renderWithProviders(<ActivityForm scope={onDeal} onClose={() => {}} />);
    expect(
      form().getByText("This deal has no main contact, so this shows only on the deal's timeline."),
    ).toBeInTheDocument();
  });

  it('sends a changed time as the moment it happened, in UTC', async () => {
    const now = new Date(2026, 11, 11, 14, 30);
    vi.useFakeTimers({ toFake: ['Date'], now });
    const yesterday = dayjs(now).subtract(1, 'day');
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ActivityForm scope={onDeal} onClose={onClose} />);
    await user.click(form().getByRole('textbox', { name: 'Description' }));
    await user.paste('Sent the quote');
    await user.click(form().getByRole('button', { name: 'When it happened' }));
    await user.click(await screen.findByRole('button', { name: yesterday.format(DAY_LABEL) }));
    await user.click(form().getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(posted).toEqual([
      {
        logged_on: 'deal',
        deal_id: FLEET.id,
        type: 'note',
        description: 'Sent the quote',
        follow_up_date: null,
        occurred_at: yesterday.toISOString(),
      },
    ]);
  });

  it("shows the server's field errors under the fields", async () => {
    server.use(
      http.post('/api/activities', () =>
        HttpResponse.json(
          { detail: [{ loc: ['body', 'follow_up_date'], msg: 'Enter a valid date' }] },
          { status: 422 },
        ),
      ),
    );
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ActivityForm scope={onContact} onClose={onClose} />);
    await user.click(form().getByRole('textbox', { name: 'Description' }));
    await user.paste('Call back');
    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await form().findByText('Enter a valid date')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says when the save fails, and keeps what was typed', async () => {
    server.use(
      http.post('/api/activities', () =>
        HttpResponse.json({ detail: 'Internal Server Error' }, { status: 500 }),
      ),
    );
    const onClose = vi.fn();
    const { user } = renderWithProviders(<ActivityForm scope={onContact} onClose={onClose} />);
    await user.click(form().getByRole('textbox', { name: 'Description' }));
    await user.paste('Call back');
    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument();
    expect(form().getByRole('textbox', { name: 'Description' })).toHaveValue('Call back');
    expect(onClose).not.toHaveBeenCalled();
  });
});

const FOLLOW_UP = activity({
  id: 2,
  description: 'Send the revised quote',
  follow_up_date: '2026-12-20',
});

function renderEdit(edited: Activity) {
  const onClose = vi.fn();
  const view = renderWithProviders(<EditActivityDialog activity={edited} onClose={onClose} />);
  const dialog = () => within(screen.getByRole('dialog', { name: /^Edit / }));
  const save = () => view.user.click(dialog().getByRole('button', { name: 'Save' }));
  const saved = () => waitFor(() => expect(onClose).toHaveBeenCalled());
  return { ...view, onClose, dialog, save, saved };
}

describe('EditActivityDialog', () => {
  it("is titled by the activity's type, and sends only what changed", async () => {
    const { user, dialog, save, saved } = renderEdit(FOLLOW_UP);
    expect(screen.getByRole('dialog', { name: 'Edit note' })).toBeInTheDocument();
    // Logged on a deal, so its deal can't change.
    expect(dialog().queryByRole('combobox', { name: 'Deal' })).not.toBeInTheDocument();

    await user.click(dialog().getByText('Email'));
    // The caret lands at the end, so the text is added after the description.
    await user.click(dialog().getByRole('textbox', { name: 'Description' }));
    await user.paste(' by Friday ');
    await save();
    await saved();
    expect(patched).toEqual([{ type: 'email', description: 'Send the revised quote by Friday' }]);
    expect(await screen.findByText('Activity saved')).toBeInTheDocument();
  });

  it('closes without a request when nothing changed', async () => {
    const { save, saved } = renderEdit(FOLLOW_UP);
    await save();
    await saved();
    expect(patched).toEqual([]);
  });

  it('marks its follow-up done', async () => {
    const { user, dialog, save, saved } = renderEdit(FOLLOW_UP);
    await user.click(dialog().getByRole('checkbox', { name: 'Done' }));
    await save();
    await saved();
    expect(patched).toEqual([{ done: true }]);
  });

  it('clears its follow-up, and with it the Done box', async () => {
    const { user, dialog, save, saved } = renderEdit(FOLLOW_UP);
    await user.click(dialog().getByRole('button', { name: 'Clear follow-up date' }));
    expect(dialog().queryByRole('checkbox', { name: 'Done' })).not.toBeInTheDocument();
    await save();
    await saved();
    expect(patched).toEqual([{ follow_up_date: null }]);
  });

  it('moves when it happened, sent in UTC', async () => {
    const dayBefore = dayjs(FOLLOW_UP.occurred_at).subtract(1, 'day');
    const { user, dialog, save, saved } = renderEdit(FOLLOW_UP);
    await user.click(dialog().getByRole('button', { name: 'When it happened' }));
    await user.click(await screen.findByRole('button', { name: dayBefore.format(DAY_LABEL) }));
    await save();
    await saved();
    expect(patched).toEqual([{ occurred_at: dayBefore.toISOString() }]);
  });

  it('changes which deal an activity logged on a contact is tied to', async () => {
    const { user, dialog, save, saved } = renderEdit(
      activity({ id: 4, logged_on: 'contact', type: 'call', deal_id: FLEET.id }),
    );
    const deal = dialog().getByRole('combobox', { name: 'Deal' });
    await waitFor(() => expect(deal).toHaveValue(FLEET.name));
    await user.click(deal);
    await user.click(await screen.findByRole('option', { name: KIOSKS.name }));
    await save();
    await saved();
    expect(patched).toEqual([{ deal_id: KIOSKS.id }]);
  });

  it('ties an activity logged on a contact to one of their deals', async () => {
    const { user, dialog, save, saved } = renderEdit(
      activity({ id: 4, logged_on: 'contact', deal_id: null }),
    );
    const deal = dialog().getByRole('combobox', { name: 'Deal' });
    await waitFor(() => expect(deal).toHaveAttribute('placeholder', 'Not tied to a deal'));
    await user.click(deal);
    await user.click(await screen.findByRole('option', { name: FLEET.name }));
    await save();
    await saved();
    expect(patched).toEqual([{ deal_id: FLEET.id }]);
  });

  it('unties an activity from its deal when the deal is picked again', async () => {
    const { user, dialog, save, saved } = renderEdit(
      activity({ id: 4, logged_on: 'contact', deal_id: FLEET.id }),
    );
    const deal = dialog().getByRole('combobox', { name: 'Deal' });
    await waitFor(() => expect(deal).toHaveValue(FLEET.name));
    await user.click(deal);
    await user.click(await screen.findByRole('option', { name: FLEET.name }));
    await save();
    await saved();
    expect(patched).toEqual([{ deal_id: null }]);
  });

  it("shows the server's field errors under the fields, and stays open", async () => {
    server.use(
      http.patch('/api/activities/:id', () =>
        HttpResponse.json(
          { detail: [{ loc: ['body', 'description'], msg: 'Enter a description' }] },
          { status: 422 },
        ),
      ),
    );
    const { user, dialog, save, onClose } = renderEdit(FOLLOW_UP);
    await user.type(dialog().getByRole('textbox', { name: 'Description' }), '!');
    await save();
    expect(await dialog().findByText('Enter a description')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the change is refused, and stays open", async () => {
    const refusal = "Stage-change entries can't be edited or deleted";
    server.use(
      http.patch('/api/activities/:id', () =>
        HttpResponse.json({ detail: refusal }, { status: 409 }),
      ),
    );
    const { user, dialog, save, onClose } = renderEdit(FOLLOW_UP);
    await user.type(dialog().getByRole('textbox', { name: 'Description' }), '!');
    await save();
    expect(await screen.findByText(refusal)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
