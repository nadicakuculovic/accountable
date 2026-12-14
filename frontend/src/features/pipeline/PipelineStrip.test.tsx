import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/render';
import { PipelineStrip, type StripPart } from './PipelineStrip';

const PARTS: StripPart[] = [
  { stage: 'new', value: 976100, count: 15, expected_revenue: 48805 },
  { stage: 'qualified', value: 0, count: 0, expected_revenue: 0 },
  { stage: 'proposal', value: 545600, count: 1, expected_revenue: 218240 },
];

const NOTHING_OPEN: StripPart[] = PARTS.map((part) => ({
  ...part,
  value: 0,
  count: 0,
  expected_revenue: 0,
}));

describe('PipelineStrip', () => {
  it('labels each stage with its value, its deals and its expected revenue', () => {
    renderWithProviders(<PipelineStrip parts={PARTS} />);
    expect(screen.getByText('New').parentElement).toHaveTextContent(
      'New$976,10015 dealsExpected $48,805',
    );
    expect(screen.getByText('Proposal').parentElement).toHaveTextContent(
      'Proposal$545,6001 dealExpected $218,240',
    );
  });

  it('leaves out the stages with no value', () => {
    renderWithProviders(<PipelineStrip parts={PARTS} />);
    expect(screen.queryByText('Qualified')).not.toBeInTheDocument();
  });

  it('shows only the stage names and values when slim', () => {
    renderWithProviders(<PipelineStrip parts={PARTS} slim />);
    expect(screen.getByText('New').parentElement).toHaveTextContent(/^New\$976,100$/);
    expect(screen.queryByText(/deals?$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Expected/)).not.toBeInTheDocument();
  });

  it('says so when there are no open deals', () => {
    renderWithProviders(<PipelineStrip parts={NOTHING_OPEN} />);
    expect(screen.getByText('No open deals')).toBeInTheDocument();
    expect(screen.queryByText('New')).not.toBeInTheDocument();
  });

  it('shows the stage’s open deals, value and expected revenue on hover', async () => {
    const { user, container } = renderWithProviders(<PipelineStrip parts={PARTS} />);
    // The bar is hidden from screen readers, which get the same figures from the labels.
    await user.hover(container.querySelector('[data-stage="proposal"]')!);
    // Mantine's test mode leaves the tooltip inside the hidden bar, not in a portal.
    expect(await screen.findByRole('tooltip', { hidden: true })).toHaveTextContent(
      'ProposalOpen deals1Value$545,600Expected revenue$218,240',
    );
  });
});
