import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { DASHBOARD } from './fixtures';
import { FollowUps } from './FollowUps';

const { overdue, due_soon: dueSoon } = DASHBOARD.follow_ups;
const SAVE_FAILED = 'That didn’t save. Try again.';

describe('FollowUps', () => {
  it('groups follow-ups as Overdue and Due soon, with their links and dates', () => {
    renderWithProviders(<FollowUps overdue={overdue} dueSoon={dueSoon} today="2026-12-11" />);
    const overdueGroup = within(screen.getByRole('region', { name: 'Overdue' }));
    const soonGroup = within(screen.getByRole('region', { name: 'Due soon' }));
    expect(
      overdueGroup
        .getAllByRole('listitem')
        .map((item) => item.querySelector('.fu-text')?.textContent),
    ).toEqual(['Check in after the site visit', 'Send the revised quote']);
    expect(overdueGroup.getByText('15 days overdue')).toBeInTheDocument();
    expect(overdueGroup.getByRole('link', { name: 'Telehealth pilot' })).toHaveAttribute(
      'href',
      '/deals/31',
    );
    expect(overdueGroup.getByRole('link', { name: 'Maya Chen' })).toHaveAttribute(
      'href',
      '/contacts/5',
    );
    expect(soonGroup.getByText('Today')).toBeInTheDocument();
    expect(soonGroup.getByText('Monday')).toBeInTheDocument();
    expect(soonGroup.getByText('Dec 14, 2026')).toBeInTheDocument();
  });

  it('sends done on "Mark done"', async () => {
    const patches: { id: string; body: unknown }[] = [];
    server.use(
      http.patch('/api/activities/:id', async ({ params, request }) => {
        patches.push({ id: String(params.id), body: await request.json() });
        return HttpResponse.json({ ...overdue[1], done: true });
      }),
      http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)),
    );
    const { user } = renderWithProviders(
      <FollowUps overdue={overdue} dueSoon={dueSoon} today="2026-12-11" />,
    );
    const box = screen.getByRole('checkbox', { name: 'Mark done: Send the revised quote' });
    await user.click(box);
    expect(box).toBeChecked();
    await waitFor(() => expect(patches).toEqual([{ id: '2', body: { done: true } }]));
  });

  it('says when nothing is overdue or due soon', () => {
    renderWithProviders(<FollowUps overdue={[]} dueSoon={[]} today="2026-12-11" />);
    expect(screen.getByRole('region', { name: 'Overdue' })).toHaveTextContent(
      'Overdue0Nothing overdue',
    );
    expect(screen.getByRole('region', { name: 'Due soon' })).toHaveTextContent(
      'Due soon0Nothing due soon',
    );
  });

  it('unticks "Mark done" and says so when saving fails', async () => {
    server.use(
      http.patch('/api/activities/:id', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const { user } = renderWithProviders(
      <FollowUps overdue={overdue} dueSoon={dueSoon} today="2026-12-11" />,
    );
    const box = screen.getByRole('checkbox', { name: 'Mark done: Send the revised quote' });
    await user.click(box);
    expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument();
    expect(box).not.toBeChecked();
    expect(box).toBeEnabled();
  });
});
