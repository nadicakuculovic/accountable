import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import type { StageKey } from '../../lib/stages';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { deal, dealChanged } from './fixtures';
import { StageControl } from './StageControl';

const SAVE_DELAY_MS = 200;

let patches: unknown[] = [];

beforeEach(() => {
  patches = [];
  server.use(
    http.patch('/api/deals/31', async ({ request }) => {
      const body = (await request.json()) as { stage: StageKey };
      patches.push(body);
      return HttpResponse.json(dealChanged({ stage: body.stage }));
    }),
  );
});

const open = () => renderWithProviders(<StageControl deal={deal({ stage: 'proposal' })} />);
const stageButtons = () =>
  within(screen.getByRole('group', { name: 'Stage' })).getAllByRole('button');

function expectAllStages(state: 'enabled' | 'disabled') {
  for (const button of stageButtons()) {
    if (state === 'enabled') expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
  }
}

describe('StageControl', () => {
  it('shows the six stages in order, with the current one pressed', () => {
    open();
    expect(stageButtons().map((button) => button.textContent)).toEqual([
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ]);
    expect(screen.getByRole('button', { name: 'Proposal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('moves the deal to the stage clicked, and says so', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Negotiation' }));
    expect(await screen.findByText('Moved to Negotiation')).toBeInTheDocument();
    expect(patches).toEqual([{ stage: 'negotiation' }]);
  });

  it('says when a win makes the main contact a customer', async () => {
    server.use(
      http.patch('/api/deals/31', () =>
        HttpResponse.json(dealChanged({ stage: 'won' }, { id: 5, name: 'Maya Chen' })),
      ),
    );
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Won' }));
    expect(await screen.findByText('Moved to Won')).toBeInTheDocument();
    expect(screen.getByText('Maya Chen is now a customer.')).toBeInTheDocument();
  });

  it('does nothing when the current stage is clicked', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Proposal' }));
    expectAllStages('enabled');
    expect(patches).toEqual([]);
  });

  it('disables the stages while the move saves', async () => {
    server.use(
      http.patch('/api/deals/31', async () => {
        await delay(SAVE_DELAY_MS);
        return HttpResponse.json(dealChanged({ stage: 'qualified' }));
      }),
    );
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Qualified' }));
    expectAllStages('disabled');
    await waitFor(() => expectAllStages('enabled'));
  });

  it('says when the move fails, and lets the person try again', async () => {
    server.use(
      http.patch('/api/deals/31', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Lost' }));
    expect(await screen.findByText('Couldn’t move the deal. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lost' })).toBeEnabled();
  });
});
