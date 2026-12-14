import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { ApiError } from '../api/client';
import { renderWithProviders } from '../test/render';
import { notifyFailure, notifySaved } from './notify';

const DEFAULT_FALLBACK = 'That didn’t save. Try again.';

function show(notify: () => void) {
  renderWithProviders(<></>);
  act(notify);
}

describe('notify', () => {
  it('confirms a save with a short message', async () => {
    show(() => notifySaved('Deal added'));
    expect(await screen.findByText('Deal added')).toBeInTheDocument();
  });

  it("shows the server's own message for a failed change", async () => {
    show(() =>
      notifyFailure(new ApiError('conflict', 409, "Stage-change entries can't be edited")),
    );
    expect(await screen.findByText("Stage-change entries can't be edited")).toBeInTheDocument();
  });

  it('falls back to a plain message for a server error or an unknown failure', async () => {
    show(() => {
      notifyFailure(new ApiError('server', 500, 'Internal Server Error'));
      notifyFailure(new TypeError('x is undefined'), "Couldn't move the deal. Try again.");
    });
    expect(await screen.findByText(DEFAULT_FALLBACK)).toBeInTheDocument();
    expect(screen.getByText("Couldn't move the deal. Try again.")).toBeInTheDocument();
    expect(screen.queryByText('Internal Server Error')).not.toBeInTheDocument();
  });
});
