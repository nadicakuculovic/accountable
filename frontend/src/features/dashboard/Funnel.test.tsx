import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { DASHBOARD } from './fixtures';
import { Funnel, shareOfNew } from './Funnel';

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
});
