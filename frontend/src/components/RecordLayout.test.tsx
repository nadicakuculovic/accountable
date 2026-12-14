import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Fact, Section } from './RecordLayout';

describe('Fact', () => {
  it('shows a labeled value', () => {
    render(
      <dl>
        <Fact label="Industry">Logistics</Fact>
      </dl>,
    );
    expect(screen.getByRole('term')).toHaveTextContent('Industry');
    expect(screen.getByRole('definition')).toHaveTextContent('Logistics');
  });

  it('says "Not set" when there is no value', () => {
    render(
      <dl>
        <Fact label="Website">{null}</Fact>
      </dl>,
    );
    expect(screen.getByRole('definition')).toHaveTextContent('Not set');
  });
});

describe('Section', () => {
  it('is a panel named by its heading, with a line under it and its action', () => {
    render(
      <Section
        title="Deals"
        sub="Showing 100 of 140"
        action={<button type="button">Add deal</button>}
      >
        <p>Fleet telematics rollout</p>
      </Section>,
    );
    const section = screen.getByRole('region', { name: 'Deals' });
    expect(section).toHaveTextContent('Showing 100 of 140');
    expect(section).toHaveTextContent('Fleet telematics rollout');
    expect(screen.getByRole('heading', { level: 2, name: 'Deals' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument();
  });

  it('leaves out the line under the heading when there is none', () => {
    const { container } = render(
      <Section title="Details">
        <p>Facts</p>
      </Section>,
    );
    expect(container.querySelector('.cap')).toBeNull();
  });
});
