import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import type { Pipeline } from './boardState';
import { EMPTY_PIPELINE, PIPELINE, SKI_RACKS } from './fixtures';
import { PipelinePage } from './PipelinePage';

const LOADING = 'Loading the pipeline…';

let pipelineRequests = 0;

function serve(board: Pipeline) {
  server.use(
    http.get('/api/pipeline', () => {
      pipelineRequests += 1;
      return HttpResponse.json(board);
    }),
  );
}

beforeEach(() => {
  pipelineRequests = 0;
});

async function openPage() {
  const rendered = renderWithProviders(<PipelinePage />, { route: '/pipeline' });
  await waitFor(() => expect(screen.queryByText(LOADING)).not.toBeInTheDocument());
  return rendered;
}

const header = () => within(screen.getByRole('banner'));
const strip = () => within(screen.getByRole('region', { name: 'Open pipeline by stage' }));
const dialog = () => within(screen.getByRole('dialog'));

describe('PipelinePage', () => {
  it('says so while the pipeline loads', async () => {
    serve(PIPELINE);
    renderWithProviders(<PipelinePage />);
    expect(screen.getByText(LOADING)).toBeInTheDocument();
    expect(await screen.findByText(SKI_RACKS.name)).toBeInTheDocument();
  });

  it('shows the open deals’ count, value and expected revenue in the header', async () => {
    serve(PIPELINE);
    await openPage();
    expect(screen.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent(
      'Open deals4Total value$120,000Expected revenue$47,500',
    );
  });

  it('splits the open value across the open stages that have any', async () => {
    serve(PIPELINE);
    await openPage();
    for (const [stage, value] of [
      ['New', '$10,000'],
      ['Qualified', '$60,000'],
      ['Negotiation', '$50,000'],
    ]) {
      expect(strip().getByText(stage)).toBeInTheDocument();
      expect(strip().getByText(value)).toBeInTheDocument();
    }
    // Proposal is empty, and Won and Lost are closed.
    for (const stage of ['Proposal', 'Won', 'Lost']) {
      expect(strip().queryByText(stage)).not.toBeInTheDocument();
    }
  });

  it('shows an empty board with no open deals', async () => {
    serve(EMPTY_PIPELINE);
    await openPage();
    expect(strip().getByText('No open deals')).toBeInTheDocument();
    expect(screen.getAllByText('No deals')).toHaveLength(EMPTY_PIPELINE.columns.length);
  });

  it('offers Retry when the server can’t be reached, and loads the board on Retry', async () => {
    server.use(
      http.get('/api/pipeline', () => {
        pipelineRequests += 1;
        return pipelineRequests === 1 ? HttpResponse.error() : HttpResponse.json(PIPELINE);
      }),
    );
    const { user } = renderWithProviders(<PipelinePage />);
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(SKI_RACKS.name)).toBeInTheDocument();
    expect(screen.queryByText(UNREACHABLE_MESSAGE)).not.toBeInTheDocument();
  });
});

describe('Adding a deal from the pipeline', () => {
  beforeEach(() => serve(PIPELINE));

  it('opens the deal form at New from the header', async () => {
    const { user } = await openPage();
    await user.click(header().getByRole('button', { name: 'Add deal' }));
    expect(dialog().getByRole('combobox', { name: 'Stage' })).toHaveValue('New');
    expect(dialog().getByRole('textbox', { name: /Probability of close/ })).toHaveValue('5%');
  });

  it('opens the deal form at a column’s stage, with its usual probability', async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole('button', { name: 'Add deal to Negotiation' }));
    expect(dialog().getByRole('combobox', { name: 'Stage' })).toHaveValue('Negotiation');
    expect(dialog().getByRole('textbox', { name: /Probability of close/ })).toHaveValue('70%');
  });

  it('closes the form on Cancel', async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole('button', { name: 'Add deal to Proposal' }));
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
