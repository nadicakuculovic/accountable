import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { DashboardPage } from './DashboardPage';
import { DASHBOARD } from './fixtures';

describe('DashboardPage', () => {
  it('lays out every part of a dashboard response, with the server’s today', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('Friday, Dec 11, 2026')).toBeInTheDocument();
    for (const name of ['Open pipeline by stage', 'Revenue won by month', 'Funnel', 'Deals won by month', 'Follow-ups', 'Recent activity']) {
      expect(screen.getByRole('heading', { name, level: 2 })).toBeInTheDocument();
    }
    expect(screen.getByText('Where the value of the 45 open deals sits today')).toBeInTheDocument();
    expect(screen.getByText('Last 12 months, by close date. December is month to date.')).toBeInTheDocument();
    // The 12 months add up to $780,000.
    expect(screen.getByText('$780,000')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Revenue won by month' })).toBeInTheDocument();
  });
});
