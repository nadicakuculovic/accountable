import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { DASHBOARD } from './features/dashboard/fixtures';
import { server } from './test/server';

// The test itself loads every module of the app, which takes a few seconds with coverage on
// and other test files running beside it.
const FIRST_LOAD_TIMEOUT_MS = 30_000;

describe('main', () => {
  it(
    'starts the app in #root, on the page for the browser’s address',
    async () => {
      server.use(http.get('/api/dashboard', () => HttpResponse.json(DASHBOARD)));
      const root = document.createElement('div');
      root.id = 'root';
      document.body.append(root);

      await act(() => import('./main'));

      expect(await screen.findByText('Friday, Dec 11, 2026')).toBeInTheDocument();
      expect(root).toContainElement(screen.getByRole('navigation', { name: 'Sections' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    },
    FIRST_LOAD_TIMEOUT_MS,
  );
});
