import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { UNREACHABLE_MESSAGE } from '../api/client';
import { renderWithProviders } from '../test/render';
import { ServerUnreachable } from './ServerUnreachable';

describe('ServerUnreachable', () => {
  it('says the server can’t be reached, and tries again on Retry', async () => {
    const onRetry = vi.fn();
    const { user } = renderWithProviders(<ServerUnreachable onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables Retry while retrying', () => {
    renderWithProviders(<ServerUnreachable onRetry={() => {}} retrying />);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
  });
});
