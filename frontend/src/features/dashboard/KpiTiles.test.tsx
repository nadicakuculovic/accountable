import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { DASHBOARD } from './fixtures';
import { KpiTiles } from './KpiTiles';

describe('KpiTiles', () => {
  it('shows the four figures from the dashboard, with last month beside this month', () => {
    renderWithProviders(<KpiTiles kpis={DASHBOARD.kpis} today={DASHBOARD.today} />);
    const tile = (name: string) => within(screen.getByRole('region', { name }));
    expect(tile('Revenue won this month').getByText('$125,700')).toBeInTheDocument();
    expect(tile('Revenue won this month').getByText(/November/)).toHaveTextContent(
      'November $116,300',
    );
    expect(tile('Deals won this month').getByText('3')).toBeInTheDocument();
    expect(tile('Deals won this month').getByText('November 2')).toBeInTheDocument();
    expect(tile('Open pipeline').getByText('$2,760,200')).toBeInTheDocument();
    expect(tile('Open pipeline').getByText('45 open deals')).toBeInTheDocument();
    expect(tile('Expected revenue').getByText('$811,405')).toBeInTheDocument();
  });

  it('names last month from the server’s today, across a year boundary', () => {
    renderWithProviders(<KpiTiles kpis={DASHBOARD.kpis} today="2027-01-03" />);
    expect(
      within(screen.getByRole('region', { name: 'Deals won this month' })).getByText('December 2'),
    ).toBeInTheDocument();
  });
});
