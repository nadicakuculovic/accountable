import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { monthPoints } from './charts';
import { DealsWonChart } from './DealsWonChart';
import { DASHBOARD } from './fixtures';
import { RevenueChart } from './RevenueChart';

// jsdom does no layout. Recharts reads the container's size, and draws nothing at zero.
const CHART_WIDTH = 600;
const CHART_HEIGHT = 250;
const MONTHS = 12;

const POINTS = monthPoints(DASHBOARD.monthly);

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(CHART_WIDTH);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(CHART_HEIGHT);
});

/** The chart's tooltip, which shares ChartTip with every chart in the app. */
const tooltip = () => document.querySelector('.chart-tip');

/** The rows of the screen-reader table, without its heading row. */
const tableRows = (name: string) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);

describe('monthPoints', () => {
  it('names months short for the axis, with the year for the tooltip, and the last one to date', () => {
    expect(POINTS[0]).toMatchObject({ label: 'Jan', title: 'Jan 2026' });
    expect(POINTS[MONTHS - 1]).toMatchObject({ label: 'Dec', title: 'Dec 2026, to date' });
  });
});

describe('RevenueChart', () => {
  it('has the figures in a table for screen readers', () => {
    renderWithProviders(<RevenueChart points={POINTS} />);
    const rows = tableRows('Revenue won by month');
    expect(rows).toHaveLength(MONTHS);
    expect(rows[0]).toBe('Jan 2026$10,0000');
    expect(rows[MONTHS - 1]).toBe('Dec 2026, to date$120,0002');
  });

  it('marks only the current month with a dot on the line', () => {
    const { container } = renderWithProviders(<RevenueChart points={POINTS} />);
    expect(container.querySelectorAll('circle')).toHaveLength(1);
  });

  it('shows a month’s revenue and deals won in a tooltip, moving with the arrow keys', async () => {
    const { user } = renderWithProviders(<RevenueChart points={POINTS} />);
    expect(tooltip()).toBeNull();
    await user.tab();
    await waitFor(() =>
      expect(tooltip()).toHaveTextContent('Jan 2026Revenue won$10,000Deals won0'),
    );
    await user.keyboard('{ArrowRight}');
    await waitFor(() =>
      expect(tooltip()).toHaveTextContent('Feb 2026Revenue won$20,000Deals won1'),
    );
  });
});

describe('DealsWonChart', () => {
  it('has the figures in a table for screen readers', () => {
    renderWithProviders(<DealsWonChart points={POINTS} />);
    const rows = tableRows('Deals won by month');
    expect(rows).toHaveLength(MONTHS);
    expect(rows[1]).toBe('Feb 2026$20,0001');
  });

  it('shows a month’s deals and revenue won in a tooltip', async () => {
    const { user } = renderWithProviders(<DealsWonChart points={POINTS} />);
    expect(tooltip()).toBeNull();
    await user.tab();
    await waitFor(() =>
      expect(tooltip()).toHaveTextContent('Jan 2026Deals won0Revenue won$10,000'),
    );
    await user.keyboard('{ArrowLeft}{ArrowRight}{ArrowRight}');
    await waitFor(() =>
      expect(tooltip()).toHaveTextContent('Mar 2026Deals won2Revenue won$30,000'),
    );
  });
});
