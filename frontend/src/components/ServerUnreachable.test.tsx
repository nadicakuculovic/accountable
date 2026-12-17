import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { ApiError, UNREACHABLE_MESSAGE } from '../api/client';
import { renderWithProviders } from '../test/render';
import { ServerUnreachable } from './ServerUnreachable';

const SIGN_IN_SERVICE_DOWN = "Can't reach the sign-in service. Try again.";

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

  it('says the sign-in service is out of reach when the token check says so', () => {
    const error = new ApiError('unreachable', 503, SIGN_IN_SERVICE_DOWN);
    renderWithProviders(<ServerUnreachable error={error} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent(SIGN_IN_SERVICE_DOWN);
  });

  it('keeps its own message for any other error', () => {
    renderWithProviders(<ServerUnreachable error={new Error('Other')} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);
  });
});
