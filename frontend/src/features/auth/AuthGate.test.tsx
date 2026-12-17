import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { api, UNREACHABLE_MESSAGE } from '../../api/client';
import { keys } from '../../api/keys';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { AuthGate } from './AuthGate';
import { ALEX, standInTokenFor } from './fixtures';
import { STAND_IN_SESSION_KEY } from './standInSession';

const DEAL_NAME = 'Library checkout kiosks';
const DEAL_ADDRESS = '/deals/7';

function DealPage() {
  const deal = useQuery({
    queryKey: keys.deals.detail(7),
    queryFn: () => api<{ name: string }>('/api/deals/7'),
  });
  return <p>{deal.data?.name ?? 'Loading the deal'}</p>;
}

const gatedApp = (
  <AuthGate>
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="*" element={<p>Another page</p>} />
    </Routes>
  </AuthGate>
);

/** The deal, for Alex Rivera's token only. */
function dealForAlex() {
  server.use(
    http.get('/api/deals/7', ({ request }) =>
      request.headers.get('Authorization') === `Bearer ${standInTokenFor(ALEX.id)}`
        ? HttpResponse.json({ name: DEAL_NAME })
        : HttpResponse.json({ detail: 'Sign in to continue.' }, { status: 401 }),
    ),
  );
}

const signInHeading = () => screen.findByRole('heading', { level: 1, name: 'Sign in' });

describe('AuthGate', () => {
  it('shows the sign-in screen at any address while signed out, and keeps the address', async () => {
    dealForAlex();
    const { location } = renderWithProviders(gatedApp, { route: DEAL_ADDRESS });
    expect(await signInHeading()).toBeInTheDocument();
    expect(screen.queryByText('Loading the deal')).not.toBeInTheDocument();
    expect(location().pathname).toBe(DEAL_ADDRESS);
  });

  it('opens the page that was asked for once signed in, with the token on its requests', async () => {
    dealForAlex();
    const { user, location } = renderWithProviders(gatedApp, { route: DEAL_ADDRESS });
    await user.click(await screen.findByRole('button', { name: ALEX.name }));
    expect(await screen.findByText(DEAL_NAME)).toBeInTheDocument();
    expect(location().pathname).toBe(DEAL_ADDRESS);
  });

  it('starts on the page from a saved session', async () => {
    dealForAlex();
    renderWithProviders(gatedApp, { route: DEAL_ADDRESS, signedIn: true });
    expect(await screen.findByText(DEAL_NAME)).toBeInTheDocument();
  });

  it('shows the sign-in screen again when the server turns the session down', async () => {
    localStorage.setItem(STAND_IN_SESSION_KEY, 'a-token-from-before-a-restart');
    dealForAlex();
    renderWithProviders(gatedApp, { route: DEAL_ADDRESS });
    expect(await signInHeading()).toBeInTheDocument();
    expect(localStorage.getItem(STAND_IN_SESSION_KEY)).toBeNull();
  });

  it('drops every record it was holding when another tab signs out', async () => {
    dealForAlex();
    const { queryClient } = renderWithProviders(gatedApp, {
      route: DEAL_ADDRESS,
      signedIn: true,
    });
    expect(await screen.findByText(DEAL_NAME)).toBeInTheDocument();

    localStorage.removeItem(STAND_IN_SESSION_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: STAND_IN_SESSION_KEY }));
    expect(await signInHeading()).toBeInTheDocument();
    // Only the mode and its session stay.
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    ).toEqual([keys.authConfig]);
  });

  it('says when the server is out of reach, and Retry tries again', async () => {
    server.use(http.get('/api/auth/config', () => HttpResponse.error(), { once: true }));
    const { user } = renderWithProviders(gatedApp, { route: DEAL_ADDRESS });
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await signInHeading()).toBeInTheDocument();
  });
});
