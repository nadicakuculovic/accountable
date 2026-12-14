import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { DASHBOARD } from './fixtures';
import { Funnel, shareOfNew } from './Funnel';

const NO_DEALS = DASHBOARD.funnel.map((stage) => ({ ...stage, value: 0, count: 0 }));

/** The width of the bar drawn under a stage's labels. */
const barWidth = (row: HTMLElement) =>
  row.querySelector<HTMLElement>('.hrow-bar')?.style.width ?? '';

describe('Funnel', () => {
  it('labels each stage with its value, its deals and its share of New', () => {
    renderWithProviders(<Funnel stages={DASHBOARD.funnel} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'New$4,321,30075 deals, 100%',
      'Qualified$3,119,50057 deals, 72%',
      'Proposal$2,158,00040 deals, 50%',
      'Negotiation$1,484,30029 deals, 34%',
      'Won$988,20020 deals, 23%',
    ]);
  });

  it('rounds the share to a whole percent, and copes with no deals', () => {
    expect(shareOfNew(1, 3)).toBe('33%');
    expect(shareOfNew(2, 3)).toBe('67%');
    expect(shareOfNew(0, 0)).toBe('0%');
  });

  it('draws each stage’s bar in proportion to New', () => {
    renderWithProviders(<Funnel stages={DASHBOARD.funnel} />);
    const [newRow, , , , wonRow] = screen.getAllByRole('listitem');
    expect(barWidth(newRow)).toBe('100%');
    // $988,200 of $4,321,300.
    expect(parseFloat(barWidth(wonRow))).toBeCloseTo(22.87, 2);
  });

  it('shows every stage at $0 and 0%, with no bars, when no deals were created', () => {
    renderWithProviders(<Funnel stages={NO_DEALS} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'New$00 deals, 0%',
      'Qualified$00 deals, 0%',
      'Proposal$00 deals, 0%',
      'Negotiation$00 deals, 0%',
      'Won$00 deals, 0%',
    ]);
    expect(rows.map(barWidth)).toEqual(Array(rows.length).fill('0px'));
  });

  it('shows a stage’s value, deals and share of New on hover', async () => {
    const { user } = renderWithProviders(<Funnel stages={DASHBOARD.funnel} />);
    await user.hover(screen.getByText('Qualified'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'QualifiedValue$3,119,500Deals57Share of New72%',
    );
  });
});
