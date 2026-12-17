import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { Activity } from './api';
import { activity } from './fixtures';
import { Timeline } from './Timeline';

const PAGE_SIZE = 50;
const JORDAN = { id: 'jordan', name: 'Jordan Lee' };
const PRIYA = { id: 'priya', name: 'Priya Natarajan' };

const ENTRIES = [
  activity({
    id: 3,
    type: 'stage_change',
    description: 'Moved from Proposal to Negotiation',
    from_stage: 'proposal',
    to_stage: 'negotiation',
    created_by: JORDAN,
    updated_by: JORDAN,
  }),
  activity({
    id: 2,
    type: 'note',
    description: 'Send the revised quote',
    follow_up_date: '2026-12-20',
    updated_by: PRIYA,
  }),
  activity({
    id: 1,
    type: 'call',
    description: 'Agreed the scope',
    follow_up_date: '2026-12-01',
    done: true,
  }),
];

// One more than a page, so there's a second page to show.
const TOTAL = PAGE_SIZE + 1;

let patches: { id: string; body: unknown }[] = [];
let deletes: string[] = [];
let pages: string[] = [];
let lastParams = new URLSearchParams();

beforeEach(() => {
  patches = [];
  deletes = [];
  pages = [];
  server.use(
    http.get('/api/activities', ({ request }) => {
      lastParams = new URL(request.url).searchParams;
      const page = Number(lastParams.get('page') ?? 1);
      pages.push(String(page));
      return HttpResponse.json({
        items: page === 1 ? ENTRIES : [activity({ id: 99, description: 'An older note' })],
        total: TOTAL,
        page,
        page_size: PAGE_SIZE,
      });
    }),
    http.patch('/api/activities/:id', async ({ params, request }) => {
      patches.push({ id: String(params.id), body: await request.json() });
      return HttpResponse.json(ENTRIES.find((entry) => String(entry.id) === params.id));
    }),
    http.delete('/api/activities/:id', ({ params }) => {
      deletes.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

/** Answers the timeline with these entries alone. */
function answerWith(items: Activity[]) {
  server.use(
    http.get('/api/activities', ({ request }) => {
      lastParams = new URL(request.url).searchParams;
      return HttpResponse.json({ items, total: items.length, page: 1, page_size: PAGE_SIZE });
    }),
  );
}

const scope = { kind: 'deal' as const, dealId: 31, mainContact: { id: 5, name: 'Maya Chen' } };

function entry(text: string) {
  return screen.getAllByRole('listitem').find((item) => item.textContent?.includes(text))!;
}

describe('Timeline', () => {
  it('shows a menu on logged activity, but not on stage-change entries', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Moved from Proposal to Negotiation');
    expect(within(entry('Moved from Proposal')).queryByRole('button')).not.toBeInTheDocument();
    expect(
      within(entry('Send the revised quote')).getByRole('button', { name: 'Note options' }),
    ).toBeInTheDocument();
    expect(
      within(entry('Agreed the scope')).getByRole('button', { name: 'Call options' }),
    ).toBeInTheDocument();
  });

  it('says who added and last changed each entry, and who moved the deal', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    expect(
      within(entry('Send the revised quote')).getByText(
        'Added by Alex Rivera · Last changed by Priya Natarajan',
      ),
    ).toBeInTheDocument();
    expect(
      within(entry('Moved from Proposal')).getByText(
        'Added by Jordan Lee · Last changed by Jordan Lee',
      ),
    ).toBeInTheDocument();
  });

  it('links each entry to the other record', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    expect(
      within(entry('Send the revised quote')).getByRole('link', { name: 'Maya Chen' }),
    ).toHaveAttribute('href', '/contacts/5');
  });

  it("on a deal's timeline, links nothing for an entry logged while it had no main contact", async () => {
    answerWith([activity({ description: 'Logged before a contact', contact_id: null })]);
    renderWithProviders(<Timeline scope={{ ...scope, mainContact: null }} />);
    await screen.findByText('Logged before a contact');
    expect(lastParams.get('deal_id')).toBe('31');
    expect(within(entry('Logged before a contact')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('marks a follow-up done, and not done again', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    await user.click(
      within(entry('Send the revised quote')).getByRole('checkbox', { name: 'Done' }),
    );
    await user.click(within(entry('Agreed the scope')).getByRole('checkbox', { name: 'Done' }));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches).toEqual([
      { id: '2', body: { done: true } },
      { id: '1', body: { done: false } },
    ]);
  });

  it('shows more after 50 entries', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await user.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('An older note')).toBeInTheDocument();
    expect(pages).toEqual(['1', '2']);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('counts its entries, newest first', async () => {
    renderWithProviders(<Timeline scope={scope} />);
    expect(screen.getByText('Loading the timeline…')).toBeInTheDocument();
    expect(await screen.findByText('51 entries, newest first')).toBeInTheDocument();
  });

  it('uses the singular for one entry', async () => {
    answerWith([ENTRIES[1]]);
    renderWithProviders(<Timeline scope={scope} />);
    expect(await screen.findByText('1 entry, newest first')).toBeInTheDocument();
  });

  it('says when there is no activity yet', async () => {
    answerWith([]);
    renderWithProviders(<Timeline scope={scope} />);
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
    expect(screen.queryByText(/newest first/)).not.toBeInTheDocument();
  });

  it("offers Retry when the server can't be reached, and shows the entries once it can", async () => {
    let reachable = false;
    // Unanswered here, a request falls through to the usual handler.
    server.use(http.get('/api/activities', () => (reachable ? undefined : HttpResponse.error())));
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);

    reachable = true;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Send the revised quote')).toBeInTheDocument();
  });

  it("says when the timeline couldn't be loaded for another reason", async () => {
    server.use(
      http.get('/api/activities', () =>
        HttpResponse.json({ detail: 'Internal Server Error' }, { status: 500 }),
      ),
    );
    renderWithProviders(<Timeline scope={scope} />);
    expect(await screen.findByText("The timeline couldn't be loaded.")).toBeInTheDocument();
  });

  it('opens the log form above the timeline, and closes it on Cancel', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    const logButton = screen.getByRole('button', { name: 'Log activity' });
    await user.click(logButton);
    const form = screen.getByRole('form', { name: 'Log activity' });
    expect(logButton).toBeDisabled();

    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('form', { name: 'Log activity' })).not.toBeInTheDocument();
    expect(logButton).toBeEnabled();
  });

  it('edits an entry from its menu, starting afresh after a cancelled edit', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    const openEdit = async () => {
      await user.click(
        within(entry('Send the revised quote')).getByRole('button', { name: 'Note options' }),
      );
      await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
      return within(await screen.findByRole('dialog', { name: 'Edit note' }));
    };
    await screen.findByText('Send the revised quote');

    const firstEdit = await openEdit();
    // A paste, not typing, so the test doesn't pay for a render per key.
    await user.click(firstEdit.getByRole('textbox', { name: 'Description' }));
    await user.paste(' by Friday');
    expect(firstEdit.getByRole('textbox', { name: 'Description' })).toHaveValue(
      'Send the revised quote by Friday',
    );
    await user.click(firstEdit.getByRole('button', { name: 'Cancel' }));

    const secondEdit = await openEdit();
    expect(secondEdit.getByRole('textbox', { name: 'Description' })).toHaveValue(
      'Send the revised quote',
    );
    expect(patches).toEqual([]);
  });

  it('deletes an entry from its menu, after asking', async () => {
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Agreed the scope');
    await user.click(
      within(entry('Agreed the scope')).getByRole('button', { name: 'Call options' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete activity' }));
    expect(await dialog.findByText('Delete this call?')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument();
    expect(deletes).toEqual(['1']);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Delete activity' })).not.toBeInTheDocument(),
    );
  });

  it('puts the follow-up back and says why when marking it done fails', async () => {
    server.use(
      http.patch('/api/activities/:id', () =>
        HttpResponse.json({ detail: 'This activity no longer exists' }, { status: 404 }),
      ),
    );
    const { user } = renderWithProviders(<Timeline scope={scope} />);
    await screen.findByText('Send the revised quote');
    const done = within(entry('Send the revised quote')).getByRole('checkbox', { name: 'Done' });
    await user.click(done);
    expect(await screen.findByText('This activity no longer exists')).toBeInTheDocument();
    await waitFor(() => expect(done).not.toBeChecked());
  });

  it("on a contact's timeline, links each entry to its deal, if it has one", async () => {
    answerWith([
      activity({ id: 4, logged_on: 'contact', description: 'Asked about fleet size' }),
      activity({ id: 5, logged_on: 'contact', description: 'Intro call', deal_id: null }),
    ]);
    renderWithProviders(<Timeline scope={{ kind: 'contact', contactId: 5 }} />);
    await screen.findByText('Asked about fleet size');
    expect(lastParams.get('contact_id')).toBe('5');
    expect(
      within(entry('Asked about fleet size')).getByRole('link', {
        name: 'Fleet telematics rollout',
      }),
    ).toHaveAttribute('href', '/deals/31');
    expect(within(entry('Intro call')).queryByRole('link')).not.toBeInTheDocument();
  });
});
