import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { dateTime } from '../../lib/format';
import { renderWithProviders } from '../../test/render';
import { activity } from './fixtures';
import { RecentActivity } from './RecentActivity';

const DEAL = { deal_id: 31, deal_name: 'Telehealth pilot' };
const CALLED_AT = '2026-12-10T15:30:00Z';

const STAGE_CHANGE = activity(1, 'Moved from Proposal to Negotiation', {
  ...DEAL,
  type: 'stage_change',
  logged_on: 'deal',
  from_stage: 'proposal',
  to_stage: 'negotiation',
});
const CALL_ON_DEAL = activity(2, 'Walked through the pilot scope', {
  ...DEAL,
  type: 'call',
  logged_on: 'deal',
  occurred_at: CALLED_AT,
});
const NOTE_ON_CONTACT_ABOUT_DEAL = activity(3, 'Prefers email to calls', DEAL);
const EMAIL_ON_CONTACT = activity(4, 'Sent the case study', { type: 'email' });

/** The list entry that holds this description. */
const entry = (description: string) =>
  within(screen.getAllByRole('listitem').find((item) => item.textContent?.includes(description))!);

describe('RecentActivity', () => {
  it('says so when there is no activity yet', () => {
    renderWithProviders(<RecentActivity items={[]} />);
    expect(screen.getByText('No activity yet')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('lists each entry with its type, description and time', () => {
    renderWithProviders(
      <RecentActivity items={[STAGE_CHANGE, CALL_ON_DEAL, NOTE_ON_CONTACT_ABOUT_DEAL]} />,
    );
    const list = within(screen.getByRole('list', { name: 'Recent activity' }));
    expect(list.getAllByRole('listitem')).toHaveLength(3);
    expect(entry(STAGE_CHANGE.description).getByText('Stage change')).toBeInTheDocument();
    expect(entry(CALL_ON_DEAL.description).getByText('Call')).toBeInTheDocument();
    expect(entry(CALL_ON_DEAL.description).getByText(dateTime(CALLED_AT))).toHaveAttribute(
      'datetime',
      CALLED_AT,
    );
  });

  it('links stage changes and activity logged on a deal to the deal', () => {
    renderWithProviders(<RecentActivity items={[STAGE_CHANGE, CALL_ON_DEAL]} />);
    for (const { description } of [STAGE_CHANGE, CALL_ON_DEAL]) {
      expect(entry(description).getByRole('link', { name: 'Telehealth pilot' })).toHaveAttribute(
        'href',
        '/deals/31',
      );
    }
  });

  it('links activity logged on a contact to the contact, even when it is tied to a deal', () => {
    renderWithProviders(<RecentActivity items={[NOTE_ON_CONTACT_ABOUT_DEAL, EMAIL_ON_CONTACT]} />);
    for (const { description } of [NOTE_ON_CONTACT_ABOUT_DEAL, EMAIL_ON_CONTACT]) {
      expect(entry(description).getByRole('link', { name: 'Maya Chen' })).toHaveAttribute(
        'href',
        '/contacts/5',
      );
    }
    expect(entry(EMAIL_ON_CONTACT.description).getByText('Email')).toBeInTheDocument();
  });
});
