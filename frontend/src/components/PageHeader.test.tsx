import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it("shows the page's title, a line under it and its main action", () => {
    render(
      <PageHeader
        title="Deals"
        sub="312 deals"
        actions={<button type="button">Add deal</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument();
    expect(screen.getByText('312 deals')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument();
  });

  it('shows only the title when there is nothing else to show', () => {
    const { container } = render(<PageHeader title="Page not found" />);
    expect(screen.getByRole('banner')).toHaveTextContent('Page not found');
    expect(container.querySelector('.page-sub')).toBeNull();
    expect(container.querySelector('.page-head-actions')).toBeNull();
  });
});
