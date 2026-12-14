import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChartTip } from './ChartTip';

describe('ChartTip', () => {
  it('shows the title, then one row per figure in the order given', () => {
    const { container } = render(
      <ChartTip
        title="Proposal"
        rows={[
          ['Open deals', 4],
          ['Value', '$182,000'],
          ['Expected revenue', '$72,800'],
        ]}
      />,
    );
    expect(screen.getByText('Proposal')).toBeInTheDocument();
    const rows = [...container.querySelectorAll('.chart-tip-row')].map((row) =>
      [...row.children].map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ['Open deals', '4'],
      ['Value', '$182,000'],
      ['Expected revenue', '$72,800'],
    ]);
  });
});
