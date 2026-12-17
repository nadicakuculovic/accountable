import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { date, todayString } from '../../lib/format';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { Deal } from './api';
import { DealForm } from './DealForm';

const deal: Deal = {
  id: 7,
  name: 'Fleet telematics rollout',
  organization_id: 3,
  organization_name: 'Harrow & Pike Logistics',
  contact_id: null,
  contact_name: null,
  stage: 'proposal',
  value: 54000,
  probability: 40,
  expected_revenue: 21600,
  close_date: '2027-01-09',
  is_late: false,
  position: 0,
  furthest_stage: 'proposal',
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

let sent: { method: string; body: unknown }[] = [];

beforeEach(() => {
  sent = [];
  server.use(
    http.get('/api/organizations', () =>
      HttpResponse.json({
        items: [
          { id: 3, name: 'Harrow & Pike Logistics' },
          { id: 4, name: 'Northwind' },
        ],
        total: 2,
        page: 1,
        page_size: 25,
      }),
    ),
    http.get('/api/contacts', () =>
      HttpResponse.json({
        items: [{ id: 11, name: 'Maya Chen', organization_id: 4 }],
        total: 1,
        page: 1,
        page_size: 25,
      }),
    ),
    http.get('/api/contacts/11', () =>
      HttpResponse.json({
        id: 11,
        name: 'Maya Chen',
        organization_id: 4,
        organization_name: 'Northwind',
      }),
    ),
    http.post('/api/deals', async ({ request }) => {
      sent.push({ method: 'POST', body: await request.json() });
      return HttpResponse.json({ ...deal, id: 99, new_customer: null }, { status: 201 });
    }),
    http.patch('/api/deals/7', async ({ request }) => {
      sent.push({ method: 'PATCH', body: await request.json() });
      return HttpResponse.json({ ...deal, new_customer: null });
    }),
  );
});

function dialog() {
  return screen.getByRole('dialog');
}

async function chooseOption(
  user: ReturnType<typeof renderWithProviders>['user'],
  label: string,
  option: string,
) {
  await user.click(within(dialog()).getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

// Longer values are pasted, not typed: every key re-renders the whole form, so typing
// them one key at a time takes much of a test's one-second limit.
describe('DealForm', () => {
  it('shows plain errors for the required fields', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} />);
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Choose an organization')).toBeInTheDocument();
    expect(screen.getByText('Enter a value')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('sets the probability from the stage, and the close date for Won or Lost', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} />);
    const probability = within(dialog()).getByRole('textbox', { name: /Probability of close/ });
    expect(probability).toHaveValue('5%');
    await chooseOption(user, 'Stage', 'Proposal');
    expect(probability).toHaveValue('40%');
    expect(within(dialog()).getByRole('textbox', { name: 'Close date' })).toHaveValue('');
    await chooseOption(user, 'Stage', 'Won');
    expect(probability).toHaveValue('100%');
    expect(within(dialog()).getByRole('textbox', { name: 'Close date' })).toHaveValue(
      date(todayString()),
    );
  });

  it('fills an empty organization from the chosen contact', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} />);
    await chooseOption(user, 'Main contact', 'Maya Chen');
    await waitFor(() =>
      expect(within(dialog()).getByRole('combobox', { name: 'Organization' })).toHaveValue(
        'Northwind',
      ),
    );
  });

  it('adds a deal with the values entered', async () => {
    const { user } = renderWithProviders(
      <DealForm opened onClose={() => {}} defaults={{ stage: 'qualified' }} />,
    );
    await user.click(within(dialog()).getByRole('textbox', { name: 'Name' }));
    await user.paste('  Dock scheduling ');
    await chooseOption(user, 'Organization', 'Northwind');
    await user.click(within(dialog()).getByRole('textbox', { name: 'Value' }));
    await user.paste('31300');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      method: 'POST',
      body: {
        name: 'Dock scheduling',
        organization_id: 4,
        contact_id: null,
        stage: 'qualified',
        value: 31300,
        probability: 20,
        close_date: null,
      },
    });
  });

  it("doesn't let a set organization be cleared", async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    const organization = within(dialog()).getByRole('combobox', { name: 'Organization' });
    expect(organization).toHaveValue('Harrow & Pike Logistics');
    // Mantine's clear button is hidden from screen readers, so look for the element itself.
    expect(
      organization
        .closest('.mantine-Input-wrapper')
        ?.querySelector('.mantine-InputClearButton-root'),
    ).toBeNull();
    await user.clear(organization);
    await user.click(within(dialog()).getByRole('textbox', { name: 'Name' }));
    await user.type(within(dialog()).getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    // Only the changed field is sent; the organization stays.
    expect(sent[0]).toEqual({ method: 'PATCH', body: { name: 'Fleet telematics rollout 2' } });
  });

  it('disables Save while saving', async () => {
    server.use(
      http.patch('/api/deals/7', async () => {
        await delay(300);
        return HttpResponse.json({ ...deal, new_customer: null });
      }),
    );
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    await user.type(within(dialog()).getByRole('textbox', { name: 'Name' }), ' 2');
    const save = within(dialog()).getByRole('button', { name: 'Save' });
    await user.click(save);
    await waitFor(() => expect(save).toBeDisabled());
  });

  it('shows a server error under its field', async () => {
    server.use(
      http.patch('/api/deals/7', () =>
        HttpResponse.json(
          {
            detail: [
              {
                loc: ['body', 'value'],
                msg: 'Enter a value from $0 to $1,000,000,000',
                type: 'value_error',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    await user.type(within(dialog()).getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    const message = await screen.findByText('Enter a value from $0 to $1,000,000,000');
    const valueInput = within(dialog()).getByRole('textbox', { name: 'Value' });
    expect(valueInput).toHaveAttribute('aria-invalid', 'true');
    expect(valueInput.getAttribute('aria-describedby')).toContain(message.id);
  });

  it('rejects a value or probability out of range', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    const value = within(dialog()).getByRole('textbox', { name: 'Value' });
    const probability = within(dialog()).getByRole('textbox', { name: /Probability of close/ });
    await user.clear(value);
    await user.click(value);
    await user.paste('1000000001');
    await user.clear(probability);
    await user.click(probability);
    await user.paste('150');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a value from $0 to $1,000,000,000')).toBeInTheDocument();
    expect(screen.getByText('Enter a probability from 0% to 100%')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('keeps a chosen organization when the contact picked is from another one', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    await chooseOption(user, 'Main contact', 'Maya Chen');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ method: 'PATCH', body: { contact_id: 11 } });
    expect(within(dialog()).getByRole('combobox', { name: 'Organization' })).toHaveValue(
      'Harrow & Pike Logistics',
    );
  });

  it('leaves the organization empty when the contact picked has none', async () => {
    let lookedUp = false;
    server.use(
      http.get('/api/contacts/11', () => {
        lookedUp = true;
        return HttpResponse.json({
          id: 11,
          name: 'Maya Chen',
          organization_id: null,
          organization_name: null,
        });
      }),
    );
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} />);
    await chooseOption(user, 'Main contact', 'Maya Chen');
    await waitFor(() => expect(lookedUp).toBe(true));
    expect(within(dialog()).getByRole('combobox', { name: 'Organization' })).toHaveValue('');
  });

  it('says when the save fails for another reason, and stays open', async () => {
    server.use(
      http.patch('/api/deals/7', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const onClose = vi.fn();
    const { user } = renderWithProviders(<DealForm opened onClose={onClose} deal={deal} />);
    await user.type(within(dialog()).getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('That didn’t save. Try again.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("lists the chosen organization's contacts first", async () => {
    const samPike = { id: 12, name: 'Sam Pike', organization_id: 3 };
    const mayaChen = { id: 11, name: 'Maya Chen', organization_id: 4 };
    server.use(
      http.get('/api/contacts', ({ request }) => {
        const theirs = new URL(request.url).searchParams.get('organization_id') === '3';
        const items = theirs ? [samPike] : [mayaChen, samPike];
        return HttpResponse.json({ items, total: items.length, page: 1, page_size: 25 });
      }),
    );
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    await user.click(within(dialog()).getByRole('combobox', { name: 'Main contact' }));
    await screen.findByRole('option', { name: 'Sam Pike' });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Sam Pike',
      'Maya Chen',
    ]);
    const matches = within(screen.getByRole('listbox'));
    expect(matches.getByText('Harrow & Pike Logistics')).toBeInTheDocument();
    expect(matches.getByText('Other contacts')).toBeInTheDocument();
  });

  it('lets a deal whose organization was deleted be saved without one', async () => {
    const orphan = { ...deal, organization_id: null, organization_name: null };
    server.use(
      http.patch('/api/deals/7', async ({ request }) => {
        sent.push({ method: 'PATCH', body: await request.json() });
        return HttpResponse.json({ ...orphan, new_customer: null });
      }),
    );
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={orphan} />);
    await user.type(within(dialog()).getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ method: 'PATCH', body: { name: 'Fleet telematics rollout 2' } });
    expect(screen.queryByText('Choose an organization')).not.toBeInTheDocument();
  });

  it('sends a cleared close date as null', async () => {
    const { user } = renderWithProviders(<DealForm opened onClose={() => {}} deal={deal} />);
    const closeDate = within(dialog()).getByRole('textbox', { name: 'Close date' });
    expect(closeDate).toHaveValue(date(deal.close_date));
    await user.click(within(dialog()).getByRole('button', { name: 'Clear close date' }));
    expect(closeDate).toHaveValue('');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ method: 'PATCH', body: { close_date: null } });
  });

  it('says when a deal added at Won makes its main contact a customer', async () => {
    server.use(
      http.post('/api/deals', () =>
        HttpResponse.json(
          { ...deal, stage: 'won', new_customer: { id: 11, name: 'Maya Chen' } },
          { status: 201 },
        ),
      ),
    );
    const onSaved = vi.fn();
    const { user } = renderWithProviders(
      <DealForm
        opened
        onClose={() => {}}
        onSaved={onSaved}
        defaults={{
          stage: 'won',
          organization: { id: 4, name: 'Northwind' },
          contact: { id: 11, name: 'Maya Chen' },
        }}
      />,
    );
    await user.click(within(dialog()).getByRole('textbox', { name: 'Name' }));
    await user.paste('Dock scheduling');
    await user.click(within(dialog()).getByRole('textbox', { name: 'Value' }));
    await user.paste('31300');
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Maya Chen is now a customer.')).toBeInTheDocument();
    expect(screen.getByText('Deal added')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ stage: 'won' }));
  });
});
