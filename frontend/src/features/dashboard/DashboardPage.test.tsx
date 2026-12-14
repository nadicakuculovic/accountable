import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { DashboardPage } from './DashboardPage';
import { DASHBOARD } from './fixtures';

const LOADING = 'Loading the dashboard…';
const TODAY_LINE = 'Friday, Dec 11, 2026';

describe('DashboardPage', () => {
  it('lays out every part of a dashboard response, with the server’s today', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText(TODAY_LINE)).toBeInTheDocument();
    for (const name of [
      'Open pipeline by stage',
      'Revenue won by month',
      'Funnel',
      'Deals won by month',
      'Follow-ups',
      'Recent activity',
    ]) {
      expect(screen.getByRole('heading', { name, level: 2 })).toBeInTheDocument();
    }
    expect(screen.getByText('Where the value of the 45 open deals sits today')).toBeInTheDocument();
    expect(
      screen.getByText('Last 12 months, by close date. December is month to date.'),
    ).toBeInTheDocument();
    // The 12 months add up to $780,000.
    expect(screen.getByText('$780,000')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Revenue won by month' })).toBeInTheDocument();
  });

  it('says so while the dashboard loads', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    renderWithProviders(<DashboardPage />);
    expect(screen.getByText(LOADING)).toBeInTheDocument();
    expect(await screen.findByText(TODAY_LINE)).toBeInTheDocument();
    expect(screen.queryByText(LOADING)).not.toBeInTheDocument();
  });

  it('offers Retry when the server can’t be reached, and loads the dashboard on Retry', async () => {
    let requests = 0;
    server.use(
      http.get('/api/dashboard', () => {
        requests += 1;
        return requests === 1 ? HttpResponse.error() : HttpResponse.json(DASHBOARD);
      }),
    );
    const { user } = renderWithProviders(<DashboardPage />);
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(TODAY_LINE)).toBeInTheDocument();
    expect(screen.queryByText(UNREACHABLE_MESSAGE)).not.toBeInTheDocument();
  });

  it('opens the deal form from "Add deal", and closes it on Cancel', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    const { user } = renderWithProviders(<DashboardPage />);
    await screen.findByText(TODAY_LINE);
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveValue('New');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
